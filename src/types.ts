export const VERSION = "0.2.0";

export interface ServerConfig {
  profileName?: string;
  host: string;
  port: number;
  token: string;
  generatedToken: boolean;
  dataDir: string;
  apiPrefix: string;
  maxBodyBytes: number;
  configPath: string;
}

export interface ServerConfigFile {
  host?: string;
  port?: number;
  token?: string;
  dataDir?: string;
  apiPrefix?: string;
  maxBodyBytes?: number;
}

export interface StoredPhoto {
  id: string;
  creation_date: string;
  latitude: number | null;
  longitude: number | null;
  pixel_width: number;
  pixel_height: number;
  is_screenshot: boolean;
  original_local_id: string | null;
  folder_path: string;
  server_checksum: string;
  media_type: string;
  filename: string;
  blob_path: string;
}

export interface StoredFolder {
  id: string;
  path: string;
  name: string;
  parent_path: string | null;
  created_at: string;
}

export interface StoredAlbum {
  id: string;
  name: string;
  photo_ids: string[];
  created_at: string;
}

export interface PixdrawerDB {
  version: 1;
  photos: StoredPhoto[];
  folders: StoredFolder[];
  albums: StoredAlbum[];
}

export interface MultipartPart {
  headers: string;
  contentType?: string;
  data: Buffer;
}

export interface UploadedPhotoMetadata {
  local_id?: string;
  creation_date?: string;
  latitude?: number | null;
  longitude?: number | null;
  pixel_width?: number;
  pixel_height?: number;
  is_screenshot?: boolean;
  media_type?: string;
  folder_path?: string;
  analysis?: unknown;
}
