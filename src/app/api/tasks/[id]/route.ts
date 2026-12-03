import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import {
  adGroups,
  ads,
  adTasks,
  campaigns,
  platformDeployments,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new AppError(404, "TASK_NOT_FOUND", "任务不存在或无权访问");
    }
    const db = await getDbAsync();

    const [task] = await db
      .select()
      .from(adTasks)
      .where(and(eq(adTasks.id, id), eq(adTasks.userId, user.id)))
      .limit(1);

    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "任务不存在或无权访问");
    }

    // 关键：严格按 task_id 查询本任务创建的广告组、广告与分发记录（Append 模式绝不混入既有系列的历史广告组）
    const [taskAdGroups, taskAds, taskDeployments] = await Promise.all([
      db
        .select()
        .from(adGroups)
        .where(and(eq(adGroups.taskId, task.id), eq(adGroups.userId, user.id))),
      db
        .select()
        .from(ads)
        .where(and(eq(ads.taskId, task.id), eq(ads.userId, user.id))),
      db
        .select()
        .from(platformDeployments)
        .where(
          and(
            eq(platformDeployments.taskId, task.id),
            eq(platformDeployments.userId, user.id)
          )
        ),
    ]);

    const relatedCampaignIds = Array.from(
      new Set([
        ...taskAdGroups.map((ag) => ag.campaignId),
        ...(task.targetCampaignId ? [task.targetCampaignId] : []),
      ])
    );

    const relatedCampaigns =
      relatedCampaignIds.length > 0
        ? await db
            .select()
            .from(campaigns)
            .where(
              and(
                eq(campaigns.userId, user.id),
                inArray(campaigns.id, relatedCampaignIds)
              )
            )
        : [];

    return NextResponse.json({
      task: {
        ...task,
        createdAt: task.createdAt.toISOString(),
      },
      campaigns: relatedCampaigns.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      })),
      adGroups: taskAdGroups.map((ag) => ({
        ...ag,
        createdAt: ag.createdAt.toISOString(),
      })),
      ads: taskAds.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      })),
      deployments: taskDeployments.map((d) => ({
        ...d,
        deployedAt: d.deployedAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
