import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiProblemError, apiRequest } from "@/api/client";
import type { MediaAssetDto } from "@/api/generated/schema";

interface AssetUploadCardProps {
  assets: MediaAssetDto[];
}

export function AssetUploadCard({ assets }: AssetUploadCardProps) {
  const queryClient = useQueryClient();
  const [customName, setCustomName] = useState("");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const uploadMutation = useMutation({
    mutationFn: (formData: FormData) =>
      apiRequest<MediaAssetDto>("/media/upload", {
        method: "POST",
        body: formData,
      }),
    onSuccess: async () => {
      setCustomName("");
      setSelectedFile(null);
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof ApiProblemError ? err.message : "上传媒体素材失败"
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/media/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof ApiProblemError ? err.message : "删除媒体素材失败"
      );
    },
  });

  function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setErrorMessage("请先选择需要上传的图片或视频文件");
      return;
    }
    const formData = new FormData();
    formData.append("file", selectedFile);
    if (customName.trim()) {
      formData.append("name", customName.trim());
    }
    formData.append("aspectRatio", aspectRatio);
    uploadMutation.mutate(formData);
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          本地媒体素材库
        </h3>
        <p className="text-xs text-slate-500">
          支持上传 JPG/PNG/WebP/SVG 图片与 MP4/WebM 视频（单文件上限 20MB）。系统预置素材只读，自传素材支持删除。
        </p>
      </div>

      <form
        onSubmit={handleUpload}
        className="mt-4 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 md:grid-cols-4"
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/svg+xml,video/mp4,video/webm"
          onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          className="text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-slate-200 file:px-2.5 file:py-1 file:text-xs file:font-medium"
        />
        <input
          type="text"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="自定义素材名称（可选）"
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />
        <select
          value={aspectRatio}
          onChange={(e) => setAspectRatio(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="9:16">竖屏 9:16</option>
          <option value="1:1">方形 1:1</option>
          <option value="16:9">横屏 16:9</option>
          <option value="4:5">信息流 4:5</option>
        </select>
        <button
          type="submit"
          disabled={uploadMutation.isPending}
          className="rounded-md bg-[#1668E3] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#0F56C4] disabled:opacity-50"
        >
          {uploadMutation.isPending ? "上传中..." : "上传素材"}
        </button>
      </form>

      {errorMessage && (
        <p role="alert" className="mt-2 text-xs text-rose-600">
          {errorMessage}
        </p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map((asset) => {
          const preset = asset.isPreset ?? !asset.id.startsWith("asset_u_");
          return (
            <div
              key={asset.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="truncate font-medium text-slate-900">
                  {asset.name}
                </div>
                <div className="text-xs text-slate-500">
                  {asset.type.toUpperCase()} · {asset.aspectRatio} ·{" "}
                  {preset ? "系统预置" : "自传素材"}
                </div>
              </div>
              {!preset && (
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(asset.id)}
                  className="ml-2 shrink-0 rounded-md border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  删除
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
