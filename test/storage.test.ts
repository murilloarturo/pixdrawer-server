import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FileStorage } from "../src/storage.js";

test("stores uploaded media with folders and albums", async () => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "pixdrawer-storage-"));
  try {
    const storage = new FileStorage(dataDir);
    await storage.init();

    const photo = await storage.upsertPhoto(
      {
        local_id: "local-1",
        creation_date: "2026-05-29T10:00:00.000Z",
        pixel_width: 1200,
        pixel_height: 900,
        media_type: "image/jpeg",
        folder_path: "Camera Roll Imports",
      },
      {
        contentType: "image/jpeg",
        data: Buffer.from([0xff, 0xd8, 0xff]),
      },
    );

    assert.equal(photo.folder_path, "/Camera Roll Imports");
    assert.equal(photo.filename, "original.jpg");

    const photos = await storage.listPhotos("/Camera Roll Imports");
    assert.equal(photos.length, 1);
    assert.equal(photos[0]?.id, photo.id);

    const folders = await storage.listFolders();
    assert.equal(folders.length, 1);
    assert.equal(folders[0]?.photo_ids.length, 1);

    const { album, created } = await storage.createAlbum("Test Album", [
      photo.id,
    ]);
    assert.equal(created, true);
    assert.equal(album.photo_ids.length, 1);
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});
