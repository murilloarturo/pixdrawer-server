import {
  createServer,
  IncomingMessage,
  Server,
  ServerResponse,
} from "node:http";
import { FileStorage, ClientError, PhotoFile } from "./storage.js";
import {
  MultipartPart,
  ServerConfig,
  StoredPhoto,
  UploadedPhotoMetadata,
  VERSION,
} from "./types.js";
import { parseMultipart } from "./multipart.js";
import { normalizeFolderPath } from "./paths.js";

export interface PixdrawerServer {
  server: Server;
  storage: FileStorage;
}

export async function createPixdrawerServer(
  config: ServerConfig,
): Promise<PixdrawerServer> {
  const storage = new FileStorage(config.dataDir);
  await storage.init();
  const server = createServer(async (req, res) => {
    try {
      await route(config, storage, req, res);
    } catch (error) {
      handleError(res, error);
    }
  });
  return { server, storage };
}

async function route(
  config: ServerConfig,
  storage: FileStorage,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const url = new URL(
    req.url ?? "/",
    `http://${req.headers.host ?? `${config.host}:${config.port}`}`,
  );
  if (!url.pathname.startsWith(config.apiPrefix)) {
    sendJSON(res, 404, { error: "not_found" });
    return;
  }

  if (!authorized(config, req)) {
    sendJSON(res, 401, { error: "unauthorized" });
    return;
  }

  const routePath = url.pathname.slice(config.apiPrefix.length) || "/";
  if (req.method === "GET" && routePath === "/health") {
    sendJSON(res, 200, {
      version: VERSION,
      capabilities: [
        "photos",
        "videos",
        "analysis",
        "albums",
        "folders",
        "delete",
      ],
    });
    return;
  }

  if (req.method === "GET" && routePath === "/photos") {
    const folderPath = url.searchParams.get("folder_path");
    const photos = await storage.listPhotos(folderPath);
    sendJSON(
      res,
      200,
      photos.map((photo) => withURLs(config, req, photo)),
    );
    return;
  }

  if (req.method === "POST" && routePath === "/photos") {
    const uploaded = await handlePhotoUpload(config, storage, req);
    sendJSON(res, 201, withURLs(config, req, uploaded));
    return;
  }

  if (req.method === "GET" && routePath === "/folders") {
    sendJSON(res, 200, await storage.listFolders());
    return;
  }

  if (req.method === "POST" && routePath === "/folders") {
    const payload = JSON.parse(
      (await readBody(req, config.maxBodyBytes)).toString("utf8"),
    ) as { path?: string; name?: string };
    const folder = await storage.ensureFolder(
      payload.path ?? payload.name ?? "/camera-roll-imports",
    );
    sendJSON(res, 201, folder);
    return;
  }

  if (req.method === "GET" && routePath === "/albums") {
    sendJSON(res, 200, await storage.listAlbums());
    return;
  }

  if (req.method === "POST" && routePath === "/albums") {
    const payload = JSON.parse(
      (await readBody(req, config.maxBodyBytes)).toString("utf8"),
    ) as {
      name?: string;
      photo_ids?: string[];
      photoIds?: string[];
    };
    const photoIds = Array.isArray(payload.photo_ids)
      ? payload.photo_ids
      : Array.isArray(payload.photoIds)
        ? payload.photoIds
        : [];
    const { album, created } = await storage.createAlbum(
      String(payload.name ?? "Untitled"),
      photoIds,
    );
    sendJSON(res, created ? 201 : 200, album);
    return;
  }

  const photoMatch = routePath.match(/^\/photos\/([^/]+)(?:\/([^/]+))?$/);
  if (photoMatch) {
    const [, photoId, child] = photoMatch;
    if ((req.method === "GET" || req.method === "HEAD") && child === "file") {
      const file = await storage.getPhotoFile(photoId);
      if (!file) {
        sendJSON(res, 404, { error: "not_found" });
        return;
      }
      sendPhotoFile(req, res, file);
      return;
    }

    if (req.method === "GET" && child === "analysis") {
      const analysis = await storage.getAnalysis(photoId);
      if (!analysis) {
        sendJSON(res, 404, { error: "not_found" });
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(analysis);
      return;
    }

    if (req.method === "PUT" && child === "analysis") {
      await storage.saveAnalysis(
        photoId,
        await readBody(req, config.maxBodyBytes),
      );
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === "DELETE" && !child) {
      await storage.deletePhoto(photoId);
      res.writeHead(204);
      res.end();
      return;
    }
  }

  sendJSON(res, 404, { error: "not_found" });
}

async function handlePhotoUpload(
  config: ServerConfig,
  storage: FileStorage,
  req: IncomingMessage,
): Promise<StoredPhoto> {
  const contentType = req.headers["content-type"] ?? "";
  const boundary = contentType.match(/boundary=([^;]+)/)?.[1];
  if (!boundary) {
    throw new ClientError(
      400,
      "missing_boundary",
      "multipart boundary is required",
    );
  }

  const parts = parseMultipart(
    await readBody(req, config.maxBodyBytes),
    boundary,
  );
  const metadataPart = parts.get("metadata");
  const filePart = parts.get("file");
  if (!metadataPart || !filePart) {
    throw new ClientError(
      400,
      "invalid_upload",
      "metadata and file parts are required",
    );
  }

  const metadata = JSON.parse(
    metadataPart.data.toString("utf8"),
  ) as UploadedPhotoMetadata;
  return storage.upsertPhoto(metadata, {
    data: filePart.data,
    contentType: filePart.contentType,
  });
}

function withURLs(
  config: ServerConfig,
  req: IncomingMessage,
  photo: StoredPhoto,
): Record<string, unknown> {
  const origin = requestOrigin(req);
  const fileURL = `${origin}${config.apiPrefix}/photos/${encodeURIComponent(photo.id)}/file`;
  return {
    id: photo.id,
    creation_date: photo.creation_date,
    latitude: photo.latitude,
    longitude: photo.longitude,
    pixel_width: photo.pixel_width,
    pixel_height: photo.pixel_height,
    is_screenshot: photo.is_screenshot,
    original_local_id: photo.original_local_id,
    folder_path: normalizeFolderPath(photo.folder_path),
    media_type: photo.media_type,
    thumbnail_url: fileURL,
    full_url: fileURL,
    server_checksum: photo.server_checksum,
  };
}

function requestOrigin(req: IncomingMessage): string {
  const host = req.headers.host ?? "localhost";
  const proto = String(req.headers["x-forwarded-proto"] ?? "http")
    .split(",")[0]
    .trim();
  return `${proto}://${host}`;
}

function authorized(config: ServerConfig, req: IncomingMessage): boolean {
  return req.headers.authorization === `Bearer ${config.token}`;
}

function sendPhotoFile(
  req: IncomingMessage,
  res: ServerResponse,
  file: PhotoFile,
): void {
  const headers = {
    "Content-Type": file.mediaType,
    "Content-Disposition": `inline; filename="${file.filename}"`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=60",
  };
  const range = parseByteRange(req.headers.range, file.size);
  if (range?.kind === "invalid") {
    res.writeHead(416, {
      ...headers,
      "Content-Range": `bytes */${file.size}`,
    });
    res.end();
    return;
  }

  if (range?.kind === "partial") {
    const contentLength = range.end - range.start + 1;
    res.writeHead(206, {
      ...headers,
      "Content-Length": String(contentLength),
      "Content-Range": `bytes ${range.start}-${range.end}/${file.size}`,
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    file.createStream({ start: range.start, end: range.end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    ...headers,
    "Content-Length": String(file.size),
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  file.createStream().pipe(res);
}

function parseByteRange(
  header: string | undefined,
  size: number,
):
  | { kind: "partial"; start: number; end: number }
  | { kind: "invalid" }
  | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || size < 1) return { kind: "invalid" };

  const [, startText, endText] = match;
  if (startText === "" && endText === "") return { kind: "invalid" };

  if (startText === "") {
    const suffixLength = Number(endText);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return { kind: "invalid" };
    }
    const start = Math.max(size - suffixLength, 0);
    return { kind: "partial", start, end: size - 1 };
  }

  const start = Number(startText);
  const requestedEnd = endText === "" ? size - 1 : Number(endText);
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(requestedEnd) ||
    start < 0 ||
    requestedEnd < start ||
    start >= size
  ) {
    return { kind: "invalid" };
  }

  return { kind: "partial", start, end: Math.min(requestedEnd, size - 1) };
}

async function readBody(
  req: IncomingMessage,
  maxBytes: number,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.byteLength;
    if (totalBytes > maxBytes) {
      throw new ClientError(413, "body_too_large", "Request body is too large");
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function sendJSON(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

function handleError(res: ServerResponse, error: unknown): void {
  if (error instanceof ClientError) {
    sendJSON(res, error.status, { error: error.code, message: error.message });
    return;
  }

  const message = error instanceof Error ? error.message : "Unexpected error";
  console.error(error);
  sendJSON(res, 500, { error: "internal_error", message });
}
