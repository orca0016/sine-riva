import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { AppSettings, TitleItem, VideoFile } from "./types";

export interface NativePickedFile {
  name: string;
  uri: string;
  mimeType: string;
  size: number;
  cachePath?: string;
  thumbnailPath?: string;
  duration?: number;
}

interface NativePlayerBridge {
  pickVideos(options: { multiple: boolean }): Promise<{ files: NativePickedFile[] }>;
  openExternal(options: { uri: string; mimeType: string; title: string }): Promise<void>;
  revealFile(options: { uri: string }): Promise<{ opened: boolean }>;
  consumePending(): Promise<{ file?: NativePickedFile }>;
  openAppSettings(): Promise<void>;
  addListener(eventName: "externalMedia", listenerFunc: (file: NativePickedFile) => void): Promise<PluginListenerHandle>;
}

const NativePlayer = registerPlugin<NativePlayerBridge>("NativePlayer");

export function notificationId(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash) || 1;
}

export async function syncWeeklyNotification(title: TitleItem, settings: AppSettings) {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const id = notificationId(title.id);
  await LocalNotifications.cancel({ notifications: [{ id }] });
  if (!title.weekly.enabled || !settings.notifications) return;
  const permission = await LocalNotifications.requestPermissions();
  if (permission.display !== "granted") return;
  const [hour, minute] = title.weekly.time.split(":").map(Number);
  await LocalNotifications.schedule({
    notifications: [{
      id,
      title: `قسمت تازه‌ی ${title.name}`,
      body: `زمان پخش رسیده؛ مرجع دانلود را بررسی کن و قسمت تازه را به کتابخانه اضافه کن.`,
      schedule: { on: { weekday: ((title.weekly.weekday + 6) % 7) + 1, hour, minute, second: 0 }, repeats: true, allowWhileIdle: true },
      smallIcon: "ic_stat_notify",
      largeIcon: "ic_launcher",
      extra: { titleId: title.id },
    }],
  });
}

export async function syncAllNotifications(titles: TitleItem[], settings: AppSettings) {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) });
  await Promise.all(titles.filter((title) => title.weekly.enabled).map((title) => syncWeeklyNotification(title, settings)));
}

export async function pickNativeVideos(multiple = true): Promise<NativePickedFile[]> {
  if (!Capacitor.isNativePlatform()) return [];
  const result = await NativePlayer.pickVideos({ multiple });
  return result.files;
}

export async function consumeExternalMedia() {
  if (!Capacitor.isNativePlatform()) return undefined;
  const result = await NativePlayer.consumePending();
  return result.file;
}

export function listenExternalMedia(listener: (file: NativePickedFile) => void) {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(undefined);
  return NativePlayer.addListener("externalMedia", listener);
}

export async function openExternalPlayer(video: VideoFile) {
  if (Capacitor.isNativePlatform() && video.externalUri) {
    await NativePlayer.openExternal({ uri: video.externalUri, mimeType: video.mime || "video/*", title: video.name });
    return true;
  }
  if (video.externalUri && typeof window !== "undefined") {
    window.location.assign(video.externalUri);
    return true;
  }
  return false;
}

export async function openNativeAppSettings() {
  if (!Capacitor.isNativePlatform()) return false;
  await NativePlayer.openAppSettings();
  return true;
}

export async function revealNativeFile(video: VideoFile) {
  if (!Capacitor.isNativePlatform() || !video.externalUri) return false;
  const result = await NativePlayer.revealFile({ uri: video.externalUri });
  return result.opened;
}

export async function setNativeOrientation(orientation: AppSettings["orientation"]) {
  if (!Capacitor.isNativePlatform()) return;
  const { ScreenOrientation } = await import("@capacitor/screen-orientation");
  if (orientation === "auto") { await ScreenOrientation.unlock(); return; }
  if (orientation === "locked") {
    const current = await ScreenOrientation.orientation();
    await ScreenOrientation.lock({ orientation: current.type });
    return;
  }
  const modes = { landscape: "landscape", landscapeLeft: "landscape-secondary", landscapeRight: "landscape-primary", portrait: "portrait" } as const;
  await ScreenOrientation.lock({ orientation: modes[orientation] });
}

export async function nativeShareFile(path: string, title: string) {
  if (Capacitor.isNativePlatform()) {
    const { Share } = await import("@capacitor/share");
    await Share.share({ title, url: path, dialogTitle: "اشتراک فایل پشتیبان" });
    return true;
  }
  return false;
}
