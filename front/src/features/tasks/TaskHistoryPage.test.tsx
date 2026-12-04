import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TaskHistoryPage } from "./TaskHistoryPage";

describe("TaskHistoryPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders tasks and clones selected task back to draft", async () => {
    const onCloned = vi.fn();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "task-1",
              clientRequestId: "req-12345678",
              mode: "create",
              campaignsCount: 1,
              adGroupsCount: 2,
              adsCount: 2,
              totalDeploymentsAdsCount: 4,
              status: "completed",
              createdAt: "2026-12-05T08:00:00Z",
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "draft-1",
            name: "复制自任务-2026-12-05",
            version: 2,
            payload: {},
            updatedAt: "2026-12-05T08:01:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <TaskHistoryPage onClonedToWorkspace={onCloned} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/1 系列 \/ 2 组 \/ 2 广告/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "一键复制" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/tasks/task-1/clone",
        expect.objectContaining({ method: "POST" })
      );
      expect(onCloned).toHaveBeenCalledTimes(1);
    });
  });
});
