import { Capacitor } from "@capacitor/core";
import { localDb } from "./db";
import { pickNativeVideos, type NativePickedFile } from "./native";
import type { VideoFile } from "./types";
import { uid } from "./utils";

export async function inspectVideo(blob: Blob): Promise<{ duration: number; thumbnail?: Blob }> {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve) => {
      const video = document.createElement("video");
      let settled = false;
      const finish = (duration: number, thumbnail?: Blob) => { if (settled) return; settled = true; resolve({ duration: Number.isFinite(duration) ? duration : 0, thumbnail }); };
      const timer = window.setTimeout(() => finish(video.duration || 0), 12000);
      video.preload = "auto"; video.muted = true; video.playsInline = true; video.src = url;
      video.onloadedmetadata = () => { video.currentTime = Math.min(Math.max(0.1, video.duration * 0.08), 2); };
      video.onseeked = () => {
        const canvas = document.createElement("canvas");
        const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
        canvas.width = 480; canvas.height = Math.round(480 / ratio);
        const context = canvas.getContext("2d");
        context?.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((thumbnail) => { clearTimeout(timer); finish(video.duration, thumbnail ?? undefined); }, "image/webp", .8);
      };
      video.onerror = () => { clearTimeout(timer); finish(0); };
    });
  } finally { URL.revokeObjectURL(url); }
}

export async function importVideoFiles(files: File[], titleId?: string, episodeId?: string) {
  const imported: VideoFile[] = [];
  for (const [index, file] of files.entries()) {
    const video: VideoFile = { id: uid(), name: file.name.replace(/\.[^.]+$/, ""), titleId, episodeId: index === 0 ? episodeId : undefined, path: file.name, mime: file.type || "video/*", size: file.size, durationSec: 0, positionSec: 0, createdAt: Date.now(), blob: file, subtitles: [], bookmarks: [] };
    await localDb.videos.put(video);
    if (index === 0 && episodeId) await localDb.episodes.update(episodeId, { videoId: video.id, titleId });
    imported.push(video);
  }
  void Promise.all(imported.map(async (video) => {
    if (!video.blob || video.mime.startsWith("image/")) return;
    const { duration, thumbnail } = await inspectVideo(video.blob);
    await localDb.videos.update(video.id, { durationSec: duration, thumbnail });
    if (video.episodeId) await localDb.episodes.update(video.episodeId, { durationSec: duration });
  })).catch(() => undefined);
  return imported;
}

export async function importNativePickedFile(file: NativePickedFile, titleId?: string, episodeId?: string) {
  const video: VideoFile = { id: uid(), name: file.name.replace(/\.[^.]+$/, ""), titleId, episodeId, path: file.cachePath ?? file.uri, externalUri: file.uri, mime: file.mimeType || "video/*", size: file.size, durationSec: file.duration ?? 0, positionSec: 0, createdAt: Date.now(), subtitles: [], bookmarks: [] };
  await localDb.videos.put(video);
  if (episodeId) await localDb.episodes.update(episodeId, { videoId: video.id, titleId, durationSec: file.duration ?? 0 });
  const previewPath = file.thumbnailPath ?? (video.mime.startsWith("image/") ? file.cachePath : undefined);
  if (previewPath) {
    void fetch(Capacitor.convertFileSrc(previewPath)).then((response) => response.blob()).then((thumbnail) => localDb.videos.update(video.id, { thumbnail })).catch(() => undefined);
  }
  return video;
}

export async function importNativeVideos(titleId?: string, episodeId?: string) {
  const files = await pickNativeVideos(true);
  const imported: VideoFile[] = [];
  for (const [index, file] of files.entries()) imported.push(await importNativePickedFile(file, titleId, index === 0 ? episodeId : undefined));
  return imported;
}

export async function resolveVideoSource(video: VideoFile) {
  if (video.blob) return URL.createObjectURL(video.blob);
  if (Capacitor.isNativePlatform() && video.path) return Capacitor.convertFileSrc(video.path);
  return video.externalUri || video.path;
}
