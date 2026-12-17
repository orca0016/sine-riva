import type { AppSettings, Episode, TitleItem } from "./types";

export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function formatTime(seconds = 0) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

export function formatDuration(seconds = 0) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${toFa(minutes)} دقیقه`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${toFa(h)} ساعت و ${toFa(m)} دقیقه` : `${toFa(h)} ساعت`;
}

export function toFa(value: string | number) {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function formatBytes(bytes = 0) {
  if (!bytes) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${toFa((bytes / 1024 ** i).toFixed(i > 1 ? 1 : 0))} ${units[i]}`;
}

export function titleProgress(title: TitleItem, episodes: Episode[]) {
  const own = episodes.filter((e) => e.titleId === title.id);
  if (title.type === "movie") {
    const watched = own[0]?.status === "watched" || title.status === "completed";
    return { watched: watched ? 1 : 0, total: 1, percent: watched ? 100 : 0, seconds: own[0]?.watchedSec ?? 0 };
  }
  const total = own.length;
  const watched = own.filter((e) => e.status === "watched").length;
  const seconds = own.reduce((sum, e) => sum + Math.min(e.watchedSec, e.durationSec || e.watchedSec), 0);
  return { watched, total, percent: total ? Math.round((watched / total) * 100) : title.status === "completed" ? 100 : 0, seconds };
}

export function nextEpisode(titleId: string, episodes: Episode[]) {
  return episodes
    .filter((e) => e.titleId === titleId && e.status !== "watched")
    .sort((a, b) => a.number - b.number)[0];
}

export function sanitizeFileName(value: string) {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").trim() || "cineriva";
}

export function srtToVtt(srt: string) {
  const normalized = srt.replace(/\r/g, "").trim();
  return `WEBVTT\n\n${normalized
    .replace(/^\d+\s*$/gm, "")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")
    .replace(/\n{3,}/g, "\n\n")}`;
}

export function vttToSrt(vtt: string) {
  let index = 0;
  return vtt
    .replace(/^WEBVTT.*\n?/i, "")
    .replace(/\r/g, "")
    .split(/\n\n+/)
    .map((block) => {
      const lines = block.trim().split("\n").filter((line) => !/^\d+$/.test(line.trim()));
      if (!lines.some((line) => line.includes("-->"))) return "";
      index += 1;
      return `${index}\n${lines.join("\n").replace(/(\d{2}:\d{2}:\d{2})\.(\d{3})/g, "$1,$2")}`;
    })
    .filter(Boolean)
    .join("\n\n");
}

export function shiftSubtitle(content: string, offsetMs: number, format: "srt" | "vtt") {
  const shiftTime = (time: string) => {
    const match = time.match(/(\d+):(\d{2}):(\d{2})[.,](\d{3})/);
    if (!match) return time;
    const ms = Math.max(0, Number(match[1]) * 3600000 + Number(match[2]) * 60000 + Number(match[3]) * 1000 + Number(match[4]) + offsetMs);
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const milli = ms % 1000;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${format === "srt" ? "," : "."}${String(milli).padStart(3, "0")}`;
  };
  return content.replace(/\d+:\d{2}:\d{2}[.,]\d{3}/g, shiftTime);
}

export function isNative() {
  return typeof window !== "undefined" && Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
}

export async function notify(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "default") await Notification.requestPermission();
  if (Notification.permission === "granted") new Notification(title, { body, icon: "/icons/icon.svg" });
}

export function settingsWithDefaults(settings?: Partial<AppSettings>): AppSettings {
  return {
    ...({} as AppSettings),
    ...(settings as AppSettings),
    subtitles: { fontSize: 24, color: "#fff", background: "rgba(0,0,0,.64)", fontFamily: "vazir", bottom: 10, bold: false, offsetMs: 0, ...settings?.subtitles },
  };
}
