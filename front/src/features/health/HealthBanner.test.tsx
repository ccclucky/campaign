import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HealthBanner } from "./HealthBanner";

describe("HealthBanner", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders healthy backend and database mode from /api/health", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: "UP",
          service: "campaign-api",
          database: "UP",
          databaseMode: "pglite-local",
          timestamp: "2026-12-05T00:00:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <HealthBanner />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/服务状态：UP/)).toBeTruthy();
      expect(screen.getByText(/pglite-local/)).toBeTruthy();
    });
  });
});
