const EXTENSIONS: Record<string, string> = {
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/tiff": "tif",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/x-m4v": "m4v",
};

export function extensionForMediaType(mediaType: string | undefined): string {
  const normalized = String(mediaType ?? "application/octet-stream")
    .split(";")[0]
    .trim()
    .toLowerCase();
  return EXTENSIONS[normalized] ?? "bin";
}

export function isSupportedMediaType(mediaType: string | undefined): boolean {
  const normalized = String(mediaType ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  return normalized.startsWith("image/") || normalized.startsWith("video/");
}
