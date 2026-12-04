import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiProblemError, apiRequest } from "@/api/client";
import type {
  RegionGroupDto,
  RegionGroupUpsertRequest,
} from "@/api/generated/schema";

interface RegionGroupPanelProps {
  regions: RegionGroupDto[];
}

export function RegionGroupPanel({ regions }: RegionGroupPanelProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [countriesText, setCountriesText] = useState("美国 (US), 加拿大 (CA)");
  const [languagesText, setLanguagesText] = useState("英语");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: RegionGroupUpsertRequest) =>
      apiRequest<RegionGroupDto>("/packages/regions", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      setName("");
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof ApiProblemError ? err.message : "创建地区组常用包失败"
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/packages/regions/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof ApiProblemError ? err.message : "删除地区组常用包失败"
      );
    },
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const countries = splitTags(countriesText);
    const languages = splitTags(languagesText);
    createMutation.mutate({
      name: name.trim(),
      countries,
      languages,
    });
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            地区组常用包（黄金切片）
          </h3>
          <p className="text-xs text-slate-500">
            按登录用户隔离存储，支持新建与删除，共 {regions.length} 个。
          </p>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="mt-4 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 md:grid-cols-4"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="地区组名称（如：东南亚核心区）"
          required
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={countriesText}
          onChange={(e) => setCountriesText(e.target.value)}
          placeholder="国家列表，逗号分隔"
          required
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={languagesText}
          onChange={(e) => setLanguagesText(e.target.value)}
          placeholder="语言列表，逗号分隔"
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {createMutation.isPending ? "保存中..." : "新建地区组"}
        </button>
      </form>

      {errorMessage && (
        <p role="alert" className="mt-2 text-xs text-rose-600">
          {errorMessage}
        </p>
      )}

      <ul className="mt-4 divide-y divide-slate-100">
        {regions.length === 0 ? (
          <li className="py-4 text-center text-sm text-slate-400">
            暂无地区组常用包，请在上方新建。
          </li>
        ) : (
          regions.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <div>
                <div className="font-medium text-slate-900">{item.name}</div>
                <div className="text-xs text-slate-500">
                  国家：{item.countries.join("、")} · 语言：
                  {item.languages.join("、")}
                </div>
              </div>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(item.id)}
                className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                删除
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}

function splitTags(raw: string): string[] {
  return raw
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
