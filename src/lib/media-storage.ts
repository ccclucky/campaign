import fs from "node:fs";
import path from "node:path";

export const MAX_MEDIA_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_MEDIA_MIME_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

export function getMediaTypeFromMime(mime: string): "video" | "image" | null {
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_MEDIA_MIME_TYPES, mime)) {
    return null;
  }
  return mime.startsWith("video/") ? "video" : "image";
}

export function getExtensionForMime(mime: string): string {
  return ALLOWED_MEDIA_MIME_TYPES[mime] ?? "";
}

export function getLocalUploadsRoot(): string {
  return path.resolve(process.cwd(), ".next", "uploads");
}

export function getUserUploadDir(userId: string): string {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(getLocalUploadsRoot(), safeUserId);
}

export function saveLocalMediaFile(
  userId: string,
  assetId: string,
  ext: string,
  buffer: Buffer
): string {
  const dir = getUserUploadDir(userId);
  fs.mkdirSync(dir, { recursive: true });
  const safeId = assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const filePath = path.join(dir, `${safeId}${ext}`);
  fs.writeFileSync(filePath, buffer);
  return filePath;
}

export function findLocalMediaFile(
  userId: string,
  assetId: string
): { filePath: string; mimeType: string } | null {
  const dir = getUserUploadDir(userId);
  if (!fs.existsSync(dir)) return null;
  const safeId = assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  for (const [mimeType, ext] of Object.entries(ALLOWED_MEDIA_MIME_TYPES)) {
    const candidate = path.join(dir, `${safeId}${ext}`);
    if (fs.existsSync(candidate)) {
      return { filePath: candidate, mimeType };
    }
  }
  return null;
}

export function deleteLocalMediaFile(userId: string, assetId: string): void {
  const found = findLocalMediaFile(userId, assetId);
  if (found && fs.existsSync(found.filePath)) {
    fs.unlinkSync(found.filePath);
  }
}

export async function uploadToVercelBlobIfConfigured(
  pathname: string,
  buffer: Buffer,
  contentType: string
): Promise<string | null> {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) return null;

  const response = await fetch(
    `https://blob.vercel-storage.com/${encodeURIComponent(pathname)}`,
    {
      method: "PUT",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": contentType,
        "x-api-version": "7",
      },
      body: new Uint8Array(buffer),
    }
  );

  if (!response.ok) {
    throw new Error(`Vercel Blob 上传失败 (${response.status})`);
  }

  const data = (await response.json()) as { url?: string };
  return data.url ?? null;
}
