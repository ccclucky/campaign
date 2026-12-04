import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RegionGroupDto } from "@/api/generated/schema";
import { RegionGroupPanel } from "./RegionGroupPanel";

describe("RegionGroupPanel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders existing region groups and supports creating and deleting", async () => {
    const sampleRegions: RegionGroupDto[] = [
      {
        id: "11111111-1111-1111-1111-111111111111",
        name: "北美核心区",
        countries: ["美国 (US)", "加拿大 (CA)"],
        languages: ["英语"],
        updatedAt: "2026-12-05T00:00:00Z",
      },
    ];

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "22222222-2222-2222-2222-222222222222",
            name: "东南亚核心区",
            countries: ["新加坡 (SG)"],
            languages: ["英语"],
            updatedAt: "2026-12-05T00:00:00Z",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    render(
      <QueryClientProvider client={queryClient}>
        <RegionGroupPanel regions={sampleRegions} />
      </QueryClientProvider>
    );

    expect(screen.getByText("北美核心区")).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText("地区组名称（如：东南亚核心区）"),
      { target: { value: "东南亚核心区" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "新建地区组" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/packages/regions",
        expect.objectContaining({ method: "POST" })
      );
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ["workspace", "init"],
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "删除" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/packages/regions/11111111-1111-1111-1111-111111111111",
        expect.objectContaining({ method: "DELETE" })
      );
    });
  });
});
