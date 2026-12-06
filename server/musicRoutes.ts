import { randomUUID } from "node:crypto";
import express from "express";
import type { Express, Request, Response } from "express";
import * as db from "./db";
import { sdk } from "./_core/sdk";
import { storageGetSignedUrl, storagePutPrivate, storagePutPublic } from "./storage";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MIME_EXTENSIONS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/flac": "flac",
  "audio/x-flac": "flac",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/opus": "opus",
  "audio/webm": "webm",
};

function decodedHeader(req: Request, name: string): string | undefined {
  const value = req.get(name);
  if (!value) return undefined;
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

function safeError(res: Response, status: number, message: string) {
  res.status(status).json({ error: message });
}

export function registerMusicRoutes(app: Express) {
  app.post("/api/music/releases", express.raw({ type: "*/*", limit: MAX_AUDIO_BYTES }), async (req: Request, res: Response) => {
    try {
      const user = await sdk.authenticateRequest(req);
      if (user.musicRole !== "developer") {
        safeError(res, 403, "Pilih peran kreator untuk mengunggah rilisan.");
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        safeError(res, 400, "Berkas audio tidak ditemukan atau kosong.");
        return;
      }
      if (req.body.length > MAX_AUDIO_BYTES) {
        safeError(res, 413, "Ukuran audio maksimal 25 MiB.");
        return;
      }

      const rawType = (req.get("x-sonora-audio-type") || req.get("content-type") || "").toLowerCase().split(";")[0].trim();
      const extension = MIME_EXTENSIONS[rawType];
      if (!extension) {
        safeError(res, 415, "Format audio belum didukung. Gunakan MP3, WAV, FLAC, M4A, AAC, OGG, OPUS, atau WEBM.");
        return;
      }

      const title = decodedHeader(req, "x-sonora-title")?.trim();
      const artistName = decodedHeader(req, "x-sonora-artist")?.trim();
      const genre = decodedHeader(req, "x-sonora-genre")?.trim();
      const releaseDate = req.get("x-sonora-release-date")?.trim();
      const publish = req.get("x-sonora-publish") === "true";
      if (!title || title.length > 160 || !artistName || artistName.length > 160 || !genre || genre.length > 80) {
        safeError(res, 400, "Isi judul, nama artis, dan genre dengan benar.");
        return;
      }
      if (!releaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) || Number.isNaN(Date.parse(`${releaseDate}T00:00:00Z`))) {
        safeError(res, 400, "Tanggal rilis harus memakai format tanggal yang valid.");
        return;
      }

      const relativeKey = `releases/${user.id}/${randomUUID()}.${extension}`;
      const contentType = rawType === "audio/mp3" ? "audio/mpeg" : rawType === "audio/x-wav" ? "audio/wav" : rawType === "audio/x-flac" ? "audio/flac" : rawType === "audio/x-m4a" ? "audio/mp4" : rawType;
      const stored = publish
        ? await storagePutPublic(relativeKey, req.body, contentType)
        : await storagePutPrivate(relativeKey, req.body, contentType);
      const audioKey = stored.key;
      const release = await db.createMusicRelease({
        creatorUserId: user.id,
        title,
        artistName,
        genre,
        releaseDate,
        status: publish ? "published" : "draft",
        audioKey,
        audioContentType: contentType,
        publishedAt: publish ? new Date() : null,
      });
      res.status(201).json({ id: release.id, status: release.status });
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code === "FORBIDDEN") {
        safeError(res, 401, "Masuk untuk mengunggah rilisan.");
        return;
      }
      console.error("[Music] Release upload failed:", error instanceof Error ? error.message : "unknown error");
      safeError(res, 500, "Rilisan belum dapat disimpan. Coba lagi sebentar.");
    }
  });

  app.get("/api/music/releases/:id/audio", async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        res.sendStatus(404);
        return;
      }
      const release = await db.getMusicReleaseById(id);
      if (!release) {
        res.sendStatus(404);
        return;
      }

      if (release.status === "published" && release.audioKey.startsWith("public/")) {
        res.setHeader("Cache-Control", "public, max-age=300");
        res.redirect(302, `/manus-storage/${release.audioKey}`);
        return;
      }

      const user = await sdk.authenticateRequest(req).catch(() => null);
      if (!user || user.id !== release.creatorUserId) {
        res.sendStatus(404);
        return;
      }
      if (!release.audioKey.startsWith("private/")) {
        res.sendStatus(404);
        return;
      }
      const signedUrl = await storageGetSignedUrl(release.audioKey, 300);
      res.setHeader("Cache-Control", "no-store");
      res.redirect(302, signedUrl);
    } catch (error) {
      console.error("[Music] Audio playback URL failed:", error instanceof Error ? error.message : "unknown error");
      res.sendStatus(503);
    }
  });
}
