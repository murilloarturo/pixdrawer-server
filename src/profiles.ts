import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { ServerConfig, ServerConfigFile } from "./types.js";

export interface ServerProfile {
  id: string;
  name: string;
  host: string;
  port: number;
  token: string;
  dataDir: string;
  apiPrefix: string;
  maxBodyBytes: number;
  createdAt: string;
  updatedAt: string;
}

interface ServerProfilesFile {
  version: 1;
  selectedProfileId?: string;
  profiles: ServerProfile[];
}

const PROFILES_FILE_NAME = "profiles.json";

export function profilesPath(configPath: string): string {
  return join(dirname(configPath), PROFILES_FILE_NAME);
}

export function loadProfileStore(configPath: string): ServerProfilesFile {
  const path = profilesPath(configPath);
  if (!existsSync(path)) {
    return { version: 1, profiles: [] };
  }

  const parsed = JSON.parse(readFileSync(path, "utf8")) as ServerProfilesFile;
  return {
    version: 1,
    selectedProfileId:
      typeof parsed.selectedProfileId === "string"
        ? parsed.selectedProfileId
        : undefined,
    profiles: Array.isArray(parsed.profiles)
      ? parsed.profiles.flatMap(normalizeProfile)
      : [],
  };
}

export async function saveProfile(
  configPath: string,
  profile: ServerProfile,
): Promise<void> {
  const store = loadProfileStore(configPath);
  const existingIndex = store.profiles.findIndex(
    (candidate) => candidate.id === profile.id,
  );

  if (existingIndex >= 0) {
    store.profiles[existingIndex] = profile;
  } else {
    store.profiles.push(profile);
  }

  store.selectedProfileId = profile.id;
  await writeProfileStore(configPath, store);
}

export async function selectProfile(
  configPath: string,
  profileId: string,
): Promise<void> {
  const store = loadProfileStore(configPath);
  store.selectedProfileId = profileId;
  await writeProfileStore(configPath, store);
}

export function configFromProfile(
  profile: ServerProfile,
  configPath: string,
): ServerConfig {
  return {
    profileName: profile.name,
    host: profile.host,
    port: profile.port,
    token: profile.token,
    generatedToken: false,
    dataDir: profile.dataDir,
    apiPrefix: profile.apiPrefix,
    maxBodyBytes: profile.maxBodyBytes,
    configPath,
  };
}

export function profileFromConfig(
  config: ServerConfig,
  name: string,
  existingProfile?: ServerProfile,
): ServerProfile {
  const now = new Date().toISOString();
  return {
    id: existingProfile?.id ?? randomUUID(),
    name,
    host: config.host,
    port: config.port,
    token: config.token,
    dataDir: config.dataDir,
    apiPrefix: config.apiPrefix,
    maxBodyBytes: config.maxBodyBytes,
    createdAt: existingProfile?.createdAt ?? now,
    updatedAt: now,
  };
}

export function legacyProfileFromConfig(
  config: ServerConfig,
  name: string,
): ServerProfile | null {
  if (config.generatedToken) return null;
  return profileFromConfig(config, name, {
    id: "default",
    name,
    host: config.host,
    port: config.port,
    token: config.token,
    dataDir: config.dataDir,
    apiPrefix: config.apiPrefix,
    maxBodyBytes: config.maxBodyBytes,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  });
}

export function requiredConfigFile(
  config: ServerConfig,
): Required<ServerConfigFile> {
  return {
    host: config.host,
    port: config.port,
    token: config.token,
    dataDir: config.dataDir,
    apiPrefix: config.apiPrefix,
    maxBodyBytes: config.maxBodyBytes,
  };
}

async function writeProfileStore(
  configPath: string,
  store: ServerProfilesFile,
): Promise<void> {
  await mkdir(dirname(configPath), { recursive: true });
  await writeFile(
    profilesPath(configPath),
    `${JSON.stringify(store, null, 2)}\n`,
  );
}

function normalizeProfile(value: unknown): ServerProfile[] {
  if (!value || typeof value !== "object") return [];
  const profile = value as Partial<ServerProfile>;
  if (
    typeof profile.id !== "string" ||
    typeof profile.name !== "string" ||
    typeof profile.host !== "string" ||
    typeof profile.port !== "number" ||
    typeof profile.token !== "string" ||
    typeof profile.dataDir !== "string" ||
    typeof profile.apiPrefix !== "string" ||
    typeof profile.maxBodyBytes !== "number"
  ) {
    return [];
  }

  return [
    {
      id: profile.id,
      name: profile.name,
      host: profile.host,
      port: profile.port,
      token: profile.token,
      dataDir: profile.dataDir,
      apiPrefix: profile.apiPrefix,
      maxBodyBytes: profile.maxBodyBytes,
      createdAt:
        typeof profile.createdAt === "string"
          ? profile.createdAt
          : new Date(0).toISOString(),
      updatedAt:
        typeof profile.updatedAt === "string"
          ? profile.updatedAt
          : new Date(0).toISOString(),
    },
  ];
}
