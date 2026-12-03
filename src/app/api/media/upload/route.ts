import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDbAsync } from "@/db";
import { mediaAssets } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";
import {
  getExtensionForMime,
  getMediaTypeFromMime,
  MAX_MEDIA_BYTES,
  saveLocalMediaFile,
  uploadToVercelBlobIfConfigured,
} from "@/lib/media-storage";

const ALLOWED_ASPECT_RATIOS = new Set(["9:16", "1:1", "16:9", "4:5"]);

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      throw new AppError(422, "VALIDATION_ERROR", "请使用 multipart/form-data 上传文件");
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError(422, "VALIDATION_ERROR", "未检测到上传文件字段 file");
    }

    const mediaType = getMediaTypeFromMime(file.type);
    if (!mediaType) {
      throw new AppError(
        422,
        "UNSUPPORTED_MEDIA_TYPE",
        `不支持的文件类型 (${file.type || "unknown"})，仅支持 JPG、PNG、WebP、SVG、MP4、WebM`
      );
    }

    const expectedType = formData.get("expectedType");
    if (expectedType === "video" && mediaType !== "video") {
      throw new AppError(
        422,
        "UNSUPPORTED_MEDIA_TYPE",
        "视频上传区仅支持 MP4 或 WebM 格式的视频文件"
      );
    }
    if (expectedType === "image" && mediaType !== "image") {
      throw new AppError(
        422,
        "UNSUPPORTED_MEDIA_TYPE",
        "图片上传区仅支持 JPG、PNG、WebP 或 SVG 格式的图片文件"
      );
    }

    if (file.size <= 0) {
      throw new AppError(422, "VALIDATION_ERROR", "上传文件不能为空");
    }
    if (file.size > MAX_MEDIA_BYTES) {
      throw new AppError(
        422,
        "PAYLOAD_TOO_LARGE",
        "单个素材文件大小不能超过 20MB"
      );
    }

    const customName = formData.get("name");
    const rawAspect = formData.get("aspectRatio");
    const rawDuration = formData.get("durationSec");

    const assetName =
      typeof customName === "string" && customName.trim().length > 0
        ? customName.trim().slice(0, 80)
        : file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "未命名素材";

    const aspectRatio =
      typeof rawAspect === "string" && ALLOWED_ASPECT_RATIOS.has(rawAspect)
        ? rawAspect
        : mediaType === "video"
          ? "9:16"
          : "1:1";

    const durationSec =
      mediaType === "video"
        ? typeof rawDuration === "string" && Number(rawDuration) > 0
          ? Math.round(Number(rawDuration))
          : 15
        : null;

    const assetId = `asset_u_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const ext = getExtensionForMime(file.type);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let fileUrl = `/api/media/file/${assetId}`;
    const blobUrl = await uploadToVercelBlobIfConfigured(
      `uploads/${user.id}/${assetId}${ext}`,
      buffer,
      file.type
    );

    if (blobUrl) {
      fileUrl = blobUrl;
    } else {
      saveLocalMediaFile(user.id, assetId, ext, buffer);
    }

    const coverUrl =
      mediaType === "image"
        ? fileUrl
        : "/assets/covers/video-916-unbox.svg";

    const db = await getDbAsync();
    const [created] = await db
      .insert(mediaAssets)
      .values({
        id: assetId,
        userId: user.id,
        name: assetName,
        type: mediaType,
        fileUrl,
        coverUrl,
        aspectRatio,
        durationSec,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
