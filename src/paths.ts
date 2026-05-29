import path from "node:path";

export function normalizeFolderPath(rawPath: unknown): string {
  let folderPath = String(rawPath ?? "/camera-roll-imports").trim();
  if (!folderPath) folderPath = "/camera-roll-imports";
  folderPath = folderPath.replace(/\\/g, "/");
  if (!folderPath.startsWith("/")) folderPath = `/${folderPath}`;
  folderPath = folderPath.replace(/\/+/g, "/");
  while (folderPath.length > 1 && folderPath.endsWith("/")) {
    folderPath = folderPath.slice(0, -1);
  }
  return folderPath;
}

export function folderName(folderPath: string): string {
  const last =
    normalizeFolderPath(folderPath).split("/").filter(Boolean).at(-1) ??
    "Server";
  return last
    .split(/[-_ ]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

export function parentFolderPath(folderPath: string): string | null {
  const parts = normalizeFolderPath(folderPath).split("/").filter(Boolean);
  if (parts.length <= 1) return null;
  return `/${parts.slice(0, -1).join("/")}`;
}

export function safePathSegment(value: string): string {
  const sanitized = value.replace(/[^a-zA-Z0-9_.-]/g, "-");
  return sanitized.length > 0 ? sanitized : "item";
}

export function assertInside(root: string, candidate: string): string {
  const relative = path.relative(root, candidate);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("path escapes data directory");
  }
  return candidate;
}
