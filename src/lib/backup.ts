import { Capacitor } from "@capacitor/core";
import { localDb } from "./db";
import type { AppBackup, TitleItem, VideoFile } from "./types";
import { sanitizeFileName } from "./utils";

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
}

async function dataUrlToBlob(data: string) {
  const response = await fetch(data); return response.blob();
}

export async function createBackup(): Promise<AppBackup> {
  const [rawTitles, seasons, episodes, notes, sources, rawVideos, history, playlists, settings] = await Promise.all([
    localDb.titles.toArray(), localDb.seasons.toArray(), localDb.episodes.toArray(), localDb.notes.toArray(), localDb.sources.toArray(), localDb.videos.toArray(), localDb.history.toArray(), localDb.playlists.toArray(), localDb.settings.get("settings"),
  ]);
  if (!settings) throw new Error("تنظیمات هنوز آماده نیست.");
  const titles = await Promise.all(rawTitles.map(async ({ cover, ...title }) => ({ ...title, coverData: cover ? await blobToDataUrl(cover) : undefined })));
  const videos = await Promise.all(rawVideos.map(async ({ blob: _blob, thumbnail, ...video }) => ({ ...video, thumbnailData: thumbnail ? await blobToDataUrl(thumbnail) : undefined })));
  return { format: "cineriva-backup", version: 1, exportedAt: new Date().toISOString(), titles, seasons, episodes, notes, sources, videos, history, playlists, settings };
}

export async function downloadBackup(backup: AppBackup) {
  const json = JSON.stringify(backup);
  const fileName = `cineriva-${sanitizeFileName(new Date().toISOString().slice(0, 10))}.json`;
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    await Filesystem.writeFile({ path: `Cineriva/${fileName}`, data: json, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
    const uri = await Filesystem.getUri({ path: `Cineriva/${fileName}`, directory: Directory.Documents });
    const { Share } = await import("@capacitor/share");
    await Share.share({ title: "پشتیبان سینه‌ریوا", text: "فایل پشتیبان داده‌های آفلاین", url: uri.uri, dialogTitle: "ذخیره یا اشتراک پشتیبان" });
    return fileName;
  }
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = fileName; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

export async function importBackup(json: string, replace: boolean) {
  const backup = JSON.parse(json) as AppBackup;
  if (backup.format !== "cineriva-backup" || backup.version !== 1 || !Array.isArray(backup.titles) || !Array.isArray(backup.episodes) || !backup.settings) throw new Error("ساختار فایل پشتیبان معتبر نیست.");
  const titles: TitleItem[] = await Promise.all(backup.titles.map(async ({ coverData, ...title }) => ({ ...title, cover: coverData ? await dataUrlToBlob(coverData) : undefined })));
  const videos: VideoFile[] = await Promise.all(backup.videos.map(async ({ thumbnailData, ...video }) => ({ ...video, thumbnail: thumbnailData ? await dataUrlToBlob(thumbnailData) : undefined, blob: undefined })));
  await localDb.transaction("rw", [localDb.titles, localDb.seasons, localDb.episodes, localDb.notes, localDb.sources, localDb.videos, localDb.history, localDb.playlists, localDb.settings], async () => {
    if (replace) await Promise.all([localDb.titles.clear(), localDb.seasons.clear(), localDb.episodes.clear(), localDb.notes.clear(), localDb.sources.clear(), localDb.videos.clear(), localDb.history.clear(), localDb.playlists.clear()]);
    await localDb.titles.bulkPut(titles); await localDb.seasons.bulkPut(backup.seasons); await localDb.episodes.bulkPut(backup.episodes); await localDb.notes.bulkPut(backup.notes); await localDb.sources.bulkPut(backup.sources); await localDb.videos.bulkPut(videos); await localDb.history.bulkPut(backup.history); await localDb.playlists.bulkPut(backup.playlists); await localDb.settings.put(backup.settings);
  });
  return { titles: titles.length, videos: videos.length };
}
