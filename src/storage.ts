import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  access,
  mkdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { extensionForMediaType, isSupportedMediaType } from "./mediaTypes.js";
import {
  assertInside,
  folderName,
  normalizeFolderPath,
  parentFolderPath,
  safePathSegment,
} from "./paths.js";
import {
  PixdrawerDB,
  StoredAlbum,
  StoredFolder,
  StoredPhoto,
  UploadedPhotoMetadata,
} from "./types.js";

export interface PhotoFile {
  createStream: (range?: {
    start: number;
    end: number;
  }) => NodeJS.ReadableStream;
  mediaType: string;
  filename: string;
  size: number;
}

export class FileStorage {
  private readonly dbPath: string;
  private readonly mediaDir: string;
  private readonly analysesDir: string;

  constructor(private readonly dataDir: string) {
    this.dbPath = path.join(dataDir, "db.json");
    this.mediaDir = path.join(dataDir, "media");
    this.analysesDir = path.join(dataDir, "analyses");
  }

  async init(): Promise<void> {
    await mkdir(this.mediaDir, { recursive: true });
    await mkdir(this.analysesDir, { recursive: true });
    if (!(await exists(this.dbPath))) {
      await this.saveDB(emptyDB());
    }
  }

  async listPhotos(folderPath?: string | null): Promise<StoredPhoto[]> {
    const db = await this.loadDB();
    if (!folderPath) return db.photos;
    const normalized = normalizeFolderPath(folderPath);
    return db.photos.filter(
      (photo) => normalizeFolderPath(photo.folder_path) === normalized,
    );
  }

  async listFolders(): Promise<Array<StoredFolder & { photo_ids: string[] }>> {
    const db = await this.loadDB();
    return folderSummaries(db);
  }

  async listAlbums(): Promise<StoredAlbum[]> {
    const db = await this.loadDB();
    return db.albums;
  }

  async ensureFolder(rawPath: unknown): Promise<StoredFolder> {
    const db = await this.loadDB();
    const folder = ensureFolder(db, rawPath);
    await this.saveDB(db);
    return folder;
  }

  async upsertPhoto(
    metadata: UploadedPhotoMetadata,
    file: { data: Buffer; contentType?: string },
  ): Promise<StoredPhoto> {
    const db = await this.loadDB();
    const mediaType =
      metadata.media_type ?? file.contentType ?? "application/octet-stream";
    if (!isSupportedMediaType(mediaType)) {
      throw new ClientError(
        415,
        "unsupported_media_type",
        "Only image and video uploads are supported.",
      );
    }

    const folderPath = normalizeFolderPath(metadata.folder_path);
    ensureFolder(db, folderPath);

    const existing = metadata.local_id
      ? db.photos.find((photo) => photo.original_local_id === metadata.local_id)
      : undefined;
    if (existing) {
      existing.folder_path = folderPath;
      existing.media_type = existing.media_type || mediaType;
      if (metadata.analysis !== undefined) {
        await this.saveAnalysis(existing.id, metadata.analysis);
      }
      await this.saveDB(db);
      return existing;
    }

    const id = randomUUID();
    const photoDir = assertInside(
      this.mediaDir,
      path.join(this.mediaDir, safePathSegment(id)),
    );
    await mkdir(photoDir, { recursive: true });

    const filename = `original.${extensionForMediaType(mediaType)}`;
    const originalPath = assertInside(photoDir, path.join(photoDir, filename));
    await writeFile(originalPath, file.data);

    const photo: StoredPhoto = {
      id,
      creation_date: metadata.creation_date ?? new Date().toISOString(),
      latitude: numberOrNull(metadata.latitude),
      longitude: numberOrNull(metadata.longitude),
      pixel_width: integerOrZero(metadata.pixel_width),
      pixel_height: integerOrZero(metadata.pixel_height),
      is_screenshot: Boolean(metadata.is_screenshot),
      original_local_id: metadata.local_id ?? null,
      folder_path: folderPath,
      server_checksum: createHash("sha256").update(file.data).digest("hex"),
      media_type: mediaType,
      filename,
      blob_path: filename,
    };

    db.photos.push(photo);
    await this.saveDB(db);

    if (metadata.analysis !== undefined) {
      await this.saveAnalysis(photo.id, metadata.analysis);
    }

    return photo;
  }

  async getPhotoFile(photoId: string): Promise<PhotoFile | null> {
    const db = await this.loadDB();
    const photo = db.photos.find((item) => item.id === photoId);
    if (!photo) return null;
    const filePath = await this.photoFilePath(photo);
    if (!filePath) return null;
    const fileStats = await stat(filePath);
    return {
      createStream: (range) => createReadStream(filePath, range),
      mediaType: photo.media_type,
      filename: photo.filename,
      size: fileStats.size,
    };
  }

  async getAnalysis(photoId: string): Promise<Buffer | null> {
    const filePath = this.analysisPath(photoId);
    if (!(await exists(filePath))) return null;
    return readFile(filePath);
  }

  async saveAnalysis(photoId: string, analysis: unknown): Promise<void> {
    const body = Buffer.isBuffer(analysis)
      ? analysis
      : Buffer.from(JSON.stringify(analysis));
    JSON.parse(body.toString("utf8"));
    await writeFile(this.analysisPath(photoId), body);
  }

  async deletePhoto(photoId: string): Promise<void> {
    const db = await this.loadDB();
    const nextPhotos = db.photos.filter((item) => item.id !== photoId);
    if (nextPhotos.length === db.photos.length) return;
    db.photos = nextPhotos;
    db.albums = db.albums
      .map((album) => ({
        ...album,
        photo_ids: album.photo_ids.filter((id) => id !== photoId),
      }))
      .filter((album) => album.photo_ids.length > 0);
    await this.saveDB(db);
    await rm(path.join(this.mediaDir, safePathSegment(photoId)), {
      recursive: true,
      force: true,
    });
    await rm(this.analysisPath(photoId), { force: true });
  }

  async createAlbum(
    name: string,
    photoIds: string[],
  ): Promise<{ album: StoredAlbum; created: boolean }> {
    const db = await this.loadDB();
    const validIds = new Set(db.photos.map((photo) => photo.id));
    const availablePhotoIds = photoIds.filter((photoId) =>
      validIds.has(photoId),
    );
    const existing = db.albums.find(
      (album) =>
        album.name === name && sameItems(album.photo_ids, availablePhotoIds),
    );
    if (existing) return { album: existing, created: false };

    const album: StoredAlbum = {
      id: randomUUID(),
      name,
      photo_ids: availablePhotoIds,
      created_at: new Date().toISOString(),
    };
    db.albums.push(album);
    await this.saveDB(db);
    return { album, created: true };
  }

  private async loadDB(): Promise<PixdrawerDB> {
    if (!(await exists(this.dbPath))) return emptyDB();
    const db = JSON.parse(
      await readFile(this.dbPath, "utf8"),
    ) as Partial<PixdrawerDB>;
    const repaired = await this.repairDB(db);
    return repaired;
  }

  private async saveDB(db: PixdrawerDB): Promise<void> {
    await mkdir(this.dataDir, { recursive: true });
    const tmpPath = `${this.dbPath}.tmp`;
    await writeFile(tmpPath, `${JSON.stringify(db, null, 2)}\n`);
    await rename(tmpPath, this.dbPath);
  }

  private async repairDB(db: Partial<PixdrawerDB>): Promise<PixdrawerDB> {
    const photos = Array.isArray(db.photos) ? db.photos : [];
    const albums = Array.isArray(db.albums) ? db.albums : [];
    const folders = Array.isArray(db.folders) ? db.folders : [];
    const availablePhotos: StoredPhoto[] = [];

    for (const photo of photos) {
      const filePath = await this.photoFilePath(photo);
      if (!filePath) continue;
      availablePhotos.push({
        ...photo,
        folder_path: normalizeFolderPath(photo.folder_path),
      });
    }

    const availablePhotoIds = new Set(availablePhotos.map((photo) => photo.id));
    const availableAlbums = albums
      .map((album) => ({
        ...album,
        photo_ids: Array.isArray(album.photo_ids)
          ? album.photo_ids.filter((photoId) => availablePhotoIds.has(photoId))
          : [],
      }))
      .filter((album) => album.photo_ids.length > 0);

    const folderPaths = new Set(
      availablePhotos.map((photo) => normalizeFolderPath(photo.folder_path)),
    );
    const availableFolders = folders
      .map(normalizeStoredFolder)
      .filter((folder) => folderPaths.has(folder.path));

    for (const folderPath of folderPaths) {
      if (!availableFolders.some((folder) => folder.path === folderPath)) {
        availableFolders.push(makeFolder(folderPath));
      }
    }

    const repaired: PixdrawerDB = {
      version: 1,
      photos: availablePhotos,
      folders: availableFolders.sort(compareFolders),
      albums: availableAlbums,
    };

    if (JSON.stringify(repaired) !== JSON.stringify(db)) {
      await this.saveDB(repaired);
    }

    return repaired;
  }

  private async photoFilePath(photo: StoredPhoto): Promise<string | null> {
    const photoDir = assertInside(
      this.mediaDir,
      path.join(this.mediaDir, safePathSegment(photo.id)),
    );
    const preferred = assertInside(
      photoDir,
      path.join(photoDir, photo.blob_path ?? photo.filename ?? "original"),
    );
    if (await exists(preferred)) return preferred;

    const legacy = assertInside(photoDir, path.join(photoDir, "original"));
    if (await exists(legacy)) return legacy;
    return null;
  }

  private analysisPath(photoId: string): string {
    return assertInside(
      this.analysesDir,
      path.join(this.analysesDir, `${safePathSegment(photoId)}.json`),
    );
  }
}

export class ClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function emptyDB(): PixdrawerDB {
  return { version: 1, photos: [], folders: [], albums: [] };
}

function folderSummaries(
  db: PixdrawerDB,
): Array<StoredFolder & { photo_ids: string[] }> {
  const photosByFolder = new Map<string, string[]>();
  for (const photo of db.photos) {
    const folderPath = normalizeFolderPath(photo.folder_path);
    const ids = photosByFolder.get(folderPath) ?? [];
    ids.push(photo.id);
    photosByFolder.set(folderPath, ids);
  }

  const folders = db.folders.map(normalizeStoredFolder);
  for (const folderPath of photosByFolder.keys()) {
    if (!folders.some((folder) => folder.path === folderPath)) {
      folders.push(makeFolder(folderPath));
    }
  }

  return folders
    .filter((folder) => (photosByFolder.get(folder.path) ?? []).length > 0)
    .sort(compareFolders)
    .map((folder) => ({
      ...folder,
      photo_ids: photosByFolder.get(folder.path) ?? [],
    }));
}

function ensureFolder(db: PixdrawerDB, rawPath: unknown): StoredFolder {
  const folder = makeFolder(rawPath);
  db.folders = db.folders.map(normalizeStoredFolder);
  const existing = db.folders.find((item) => item.path === folder.path);
  if (existing) return existing;
  db.folders.push(folder);
  db.folders.sort(compareFolders);
  return folder;
}

function normalizeStoredFolder(folder: Partial<StoredFolder>): StoredFolder {
  const normalized = makeFolder(
    folder.path ?? folder.name ?? "/camera-roll-imports",
  );
  return {
    ...normalized,
    id: folder.id ?? normalized.id,
    name: folder.name ?? normalized.name,
    created_at: folder.created_at ?? normalized.created_at,
  };
}

function makeFolder(rawPath: unknown): StoredFolder {
  const normalizedPath = normalizeFolderPath(rawPath);
  return {
    id: normalizedPath,
    path: normalizedPath,
    name: folderName(normalizedPath),
    parent_path: parentFolderPath(normalizedPath),
    created_at: new Date().toISOString(),
  };
}

function compareFolders(lhs: StoredFolder, rhs: StoredFolder): number {
  return lhs.path.localeCompare(rhs.path);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function integerOrZero(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : 0;
}

function sameItems(lhs: string[], rhs: string[]): boolean {
  if (lhs.length !== rhs.length) return false;
  const left = [...lhs].sort();
  const right = [...rhs].sort();
  return left.every((value, index) => value === right[index]);
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
