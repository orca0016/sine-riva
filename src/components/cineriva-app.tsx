"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Capacitor } from "@capacitor/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Bell, CalendarDays, Check, ChevronLeft, CircleAlert, CloudOff, Film, Home, Library, Link2, Menu, Play, Plus, Search, Settings, Video, X } from "lucide-react";
import { localDb, ensureLocalData } from "@/lib/db";
import { DEFAULT_SETTINGS, type AppSettings, type TitleItem, type VideoFile, type ViewName } from "@/lib/types";
import { nextEpisode, toFa, uid } from "@/lib/utils";
import { consumeExternalMedia, listenExternalMedia, openExternalPlayer, syncAllNotifications } from "@/lib/native";
import { importNativePickedFile } from "@/lib/video-actions";
import Dashboard from "./dashboard";
import LibraryView from "./library-view";
import TitleDetail from "./title-detail";
import TitleEditor from "./title-editor";
import ScheduleView from "./schedule-view";
import VideosView from "./videos-view";
import SourcesView from "./sources-view";
import AnalyticsView from "./analytics-view";
import SettingsView from "./settings-view";
import Player from "./player";
import ImageViewer from "./image-viewer";
import { Cover, Modal, SearchField } from "./ui";
import { VideoThumbnail } from "./videos-view";

const navItems: { id: ViewName; label: string; icon: typeof Home }[] = [
  { id: "home", label: "خانه", icon: Home }, { id: "library", label: "کتابخانه", icon: Library },
  { id: "schedule", label: "جدول پخش", icon: CalendarDays }, { id: "videos", label: "گالری و پلیر", icon: Video },
  { id: "sources", label: "منابع دانلود", icon: Link2 }, { id: "analytics", label: "تحلیل تماشا", icon: BarChart3 },
  { id: "settings", label: "تنظیمات", icon: Settings },
];
const pageNames: Record<ViewName, string> = { home: "مرجع تماشای من", library: "کتابخانه", schedule: "جدول پخش هفتگی", videos: "گالری ویدیو", sources: "منابع دانلود", analytics: "تحلیل تماشا", settings: "تنظیمات" };

export default function CinerivaApp() {
  const storedSettings = useLiveQuery(() => localDb.settings.get("settings"), []);
  const titles = useLiveQuery(() => localDb.titles.toArray(), [], []);
  const allVideos = useLiveQuery(() => localDb.videos.toArray(), [], []);
  const settings: AppSettings = useMemo(() => storedSettings ? { ...DEFAULT_SETTINGS, ...storedSettings, subtitles: { ...DEFAULT_SETTINGS.subtitles, ...storedSettings.subtitles } } : DEFAULT_SETTINGS, [storedSettings]);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewName>("home");
  const [selectedTitle, setSelectedTitle] = useState<string>();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTitle, setEditorTitle] = useState<TitleItem>();
  const [playerId, setPlayerId] = useState<string>();
  const [playerQueue, setPlayerQueue] = useState<string[]>([]);
  const [linkContext, setLinkContext] = useState<{ titleId: string; episodeId?: string }>();
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ id: number; text: string }>();

  const toast = useCallback((text: string) => setToastMessage({ id: Date.now(), text }), []);
  const notificationSignature = titles.map((title) => `${title.id}:${title.weekly.enabled}:${title.weekly.weekday}:${title.weekly.time}`).join("|");
  useEffect(() => {
    let active = true;
    const finish = () => { if (active) setReady(true); };
    const timeout = setTimeout(finish, 6000);
    void ensureLocalData().catch((error) => console.error("Local database initialization failed", error)).finally(finish);
    return () => { active = false; clearTimeout(timeout); };
  }, []);
  useEffect(() => {
    if (ready) document.documentElement.dataset.appReady = "true";
  }, [ready]);
  useEffect(() => { const saved = localStorage.getItem("cineriva-view") as ViewName | null; if (saved && navItems.some((item) => item.id === saved)) setView(saved); }, []);
  useEffect(() => { localStorage.setItem("cineriva-view", view); }, [view]);
  useEffect(() => { document.documentElement.dataset.theme = settings.theme; document.documentElement.style.colorScheme = settings.theme; }, [settings.theme]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform() && process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setSearchOpen(true); } };
    window.addEventListener("keydown", listener); return () => window.removeEventListener("keydown", listener);
  }, []);
  useEffect(() => {
    if (ready && Capacitor.isNativePlatform() && storedSettings) void syncAllNotifications(titles, settings);
  }, [ready, notificationSignature, settings.notifications]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void import("@capacitor/status-bar").then(({ StatusBar, Style }) => Promise.all([
      StatusBar.setBackgroundColor({ color: settings.theme === "dark" ? "#0d0f0e" : "#f3f3ed" }),
      StatusBar.setStyle({ style: settings.theme === "dark" ? Style.Dark : Style.Light }),
    ])).catch(() => undefined);
  }, [settings.theme]);
  useEffect(() => {
    if (!toastMessage) return; const timer = setTimeout(() => setToastMessage(undefined), 3800); return () => clearTimeout(timer);
  }, [toastMessage]);
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !settings.notifications || !titles) return;
    const check = () => {
      const now = new Date(); const day = (now.getDay() + 1) % 7;
      titles.filter((title) => title.weekly.enabled && title.weekly.weekday === day).forEach((title) => {
        const [hour, minute] = title.weekly.time.split(":").map(Number); const target = new Date(); target.setHours(hour, minute, 0, 0);
        const key = `${title.id}-${target.toDateString()}-${title.weekly.time}`;
        if (now.getTime() >= target.getTime() && now.getTime() - target.getTime() < 65000 && localStorage.getItem("cineriva-last-alert") !== key) {
          localStorage.setItem("cineriva-last-alert", key); toast(`زمان قسمت تازه‌ی ${title.name} رسیده است.`);
          if ("Notification" in window && Notification.permission === "granted") new Notification(`قسمت تازه‌ی ${title.name}`, { body: "مرجع دانلود را بررسی کن و قسمت تازه را اضافه کن.", icon: "/icons/icon.svg" });
        }
      });
    };
    check(); const timer = setInterval(check, 60000); return () => clearInterval(timer);
  }, [titles, settings.notifications, toast]);

  const navigate = useCallback((next: ViewName) => { setView(next); setSelectedTitle(undefined); setMoreOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }, []);
  const openTitle = useCallback((id: string) => { setSelectedTitle(id); setView("library"); setSearchOpen(false); setMoreOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }, []);
  const editTitle = useCallback((title?: TitleItem) => { setEditorTitle(title); setEditorOpen(true); }, []);
  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const current = await localDb.settings.get("settings") ?? settings;
    await localDb.settings.put({ ...current, ...patch, subtitles: { ...current.subtitles, ...patch.subtitles } });
  }, [settings]);
  const playVideo = useCallback(async (video: VideoFile, queue: string[] = []) => {
    if (settings.defaultPlayer === "external") {
      try {
        const opened = await openExternalPlayer(video);
        if (opened) {
          await localDb.videos.update(video.id, { lastPlayedAt: Date.now() });
          await localDb.history.add({ id: uid(), videoId: video.id, titleId: video.titleId, episodeId: video.episodeId, name: video.name, positionSec: video.positionSec, durationSec: video.durationSec, deltaSec: 0, playedAt: Date.now(), event: "opened" });
          toast("فایل برای پلیر خارجی ارسال شد؛ ادامه‌ی موقعیت در پلیر خارجی قابل خواندن نیست."); return;
        }
      } catch { /* fall back to internal player */ }
      if (Capacitor.isNativePlatform()) toast("پلیر خارجی در دسترس نبود؛ پلیر داخلی باز شد.");
    }
    setPlayerQueue(queue); setPlayerId(video.id); setSearchOpen(false);
  }, [settings.defaultPlayer, toast]);
  useEffect(() => {
    if (!ready || !Capacitor.isNativePlatform()) return;
    let disposed = false;
    let removeListener: (() => void) | undefined;
    const openIncoming = async (file: import("@/lib/native").NativePickedFile) => {
      const video = await importNativePickedFile(file);
      if (!disposed) { setPlayerQueue([video.id]); setPlayerId(video.id); toast("فایل دریافتی از اندروید در پلیر سینه‌ریوا باز شد."); }
    };
    void listenExternalMedia((file) => { void openIncoming(file); }).then((handle) => { removeListener = handle ? () => void handle.remove() : undefined; });
    void consumeExternalMedia().then((file) => { if (file) void openIncoming(file); });
    return () => { disposed = true; removeListener?.(); };
  }, [ready, toast]);
  const addVideoFor = useCallback((titleId: string, episodeId?: string) => { setLinkContext({ titleId, episodeId }); setSelectedTitle(undefined); setView("videos"); toast("حالا فایل ویدیوی این قسمت را انتخاب کن."); }, [toast]);
  const playNext = useCallback(async (titleId: string) => {
    const episode = nextEpisode(titleId, await localDb.episodes.where("titleId").equals(titleId).toArray());
    if (!episode) { toast("قسمت دیده‌نشده‌ای برای این عنوان نمانده است."); return; }
    const video = (episode.videoId ? await localDb.videos.get(episode.videoId) : undefined) ?? await localDb.videos.where("episodeId").equals(episode.id).first();
    if (video) void playVideo(video, [video.id]); else addVideoFor(titleId, episode.id);
  }, [playVideo, addVideoFor, toast]);
  const closePlayer = useCallback(() => { setPlayerId(undefined); setPlayerQueue([]); }, []);
  const showGallery = useCallback(() => { closePlayer(); setView("videos"); setSelectedTitle(undefined); }, [closePlayer]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let remove: (() => void) | undefined;
    void import("@capacitor/app").then(({ App }) => App.addListener("backButton", () => {
      if (playerId) setPlayerId(undefined);
      else if (searchOpen) setSearchOpen(false);
      else if (moreOpen) setMoreOpen(false);
      else if (editorOpen) { setEditorOpen(false); setEditorTitle(undefined); }
      else if (selectedTitle) setSelectedTitle(undefined);
      else if (view !== "home") { setView("home"); setLinkContext(undefined); }
      else void App.exitApp();
    })).then((handle) => { if (!disposed) remove = () => void handle.remove(); });
    return () => { disposed = true; remove?.(); };
  }, [playerId, searchOpen, moreOpen, editorOpen, selectedTitle, view]);

  const searchResults = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fa"); if (!query) return { titles: [], videos: [] };
    return { titles: titles.filter((title) => `${title.name} ${title.originalName ?? ""} ${title.genres.join(" ")}`.toLocaleLowerCase("fa").includes(query)).slice(0, 6), videos: allVideos.filter((video) => `${video.name} ${video.path}`.toLocaleLowerCase("fa").includes(query)).slice(0, 6) };
  }, [search, titles, allVideos]);

  if (!ready) return <div className="app-boot"><img src="/icons/icon.svg" alt="سینه‌ریوا" /><span>در حال باز کردن حافظه‌ی تماشا...</span></div>;
  return <MotionConfig reducedMotion="user"><div className={`app-shell view-${view}`}>
    <aside className="sidebar"><button className="brand" onClick={() => navigate("home")}><img src="/icons/icon.svg" alt="" /><span><b>سینه‌ریوا</b><small>مرجع تماشای من</small></span></button><nav>{navItems.map((item) => { const Icon = item.icon; return <button key={item.id} className={view === item.id && !(item.id === "library" && selectedTitle) ? "active" : view === item.id ? "active" : ""} onClick={() => navigate(item.id)}><Icon size={19} /><span>{item.label}</span>{item.id === "library" && <b>{toFa(titles.length)}</b>}{view === item.id && <motion.i layoutId="nav-indicator" />}</button>; })}</nav><div className="sidebar-bottom"><div className="offline-note"><CloudOff size={17} /><span><b>کاملاً آفلاین</b><small>داده‌ها فقط روی دستگاه تو</small></span></div><button className="button primary full" onClick={() => editTitle()}><Plus size={17} /> عنوان تازه</button></div></aside>
    <div className="app-main"><header className="topbar"><div className="mobile-brand"><img src="/icons/icon.svg" alt="" /><b>{pageNames[view]}</b></div><div className="desktop-breadcrumb"><span>سینه‌ریوا</span><ChevronLeft size={13} /><b>{selectedTitle ? titles.find((title) => title.id === selectedTitle)?.name ?? "جزئیات" : pageNames[view]}</b></div><div className="topbar-actions"><button className="global-search-button" onClick={() => setSearchOpen(true)}><Search size={17} /><span>جست‌وجو در همه‌جا...</span><kbd>Ctrl K</kbd></button><button className="icon-button mobile-search" onClick={() => setSearchOpen(true)}><Search size={19} /></button><button className="icon-button notification-shortcut" onClick={() => navigate("schedule")} aria-label="یادآورها"><Bell size={18} />{titles.some((title) => title.weekly.enabled) && <i />}</button><button className="button primary small top-add" onClick={() => editTitle()}><Plus size={16} /> عنوان تازه</button></div></header>
      <main className="app-content"><AnimatePresence mode="wait" initial={false}><motion.div key={`${view}-${selectedTitle ?? "root"}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .22 }}>
        {view === "home" && <Dashboard onNavigate={navigate} onAdd={() => editTitle()} onOpenTitle={openTitle} onPlay={(video, queue) => void playVideo(video, queue)} />}
        {view === "library" && (selectedTitle ? <TitleDetail titleId={selectedTitle} onBack={() => setSelectedTitle(undefined)} onEdit={editTitle} onPlay={(video) => void playVideo(video, [video.id])} onAddVideo={addVideoFor} toast={toast} /> : <LibraryView onOpen={openTitle} onAdd={() => editTitle()} />)}
        {view === "schedule" && <ScheduleView settings={settings} onEdit={editTitle} onOpen={openTitle} onPlayNext={(id) => void playNext(id)} />}
        {view === "videos" && <VideosView onPlay={(video, queue) => void playVideo(video, queue)} linkTitleId={linkContext?.titleId} linkEpisodeId={linkContext?.episodeId} clearLink={() => setLinkContext(undefined)} toast={toast} />}
        {view === "sources" && <SourcesView toast={toast} />}
        {view === "analytics" && <AnalyticsView onOpenTitle={openTitle} toast={toast} />}
        {view === "settings" && <SettingsView settings={settings} onSettings={(patch) => void updateSettings(patch)} onEditTitle={editTitle} toast={toast} />}
      </motion.div></AnimatePresence></main>
    </div>
    <nav className="bottom-nav">{navItems.filter((item) => ["home", "library", "videos", "schedule"].includes(item.id)).map((item) => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => navigate(item.id)}><Icon size={20} /><span>{item.id === "videos" ? "ویدیوها" : item.label}</span></button>; })}<button onClick={() => setMoreOpen(true)} className={["sources", "analytics", "settings"].includes(view) ? "active" : ""}><Menu size={21} /><span>بیشتر</span></button></nav>

    <TitleEditor open={editorOpen} title={editorTitle} settings={settings} onClose={() => { setEditorOpen(false); setEditorTitle(undefined); }} onSaved={(saved) => { if (!editorTitle) openTitle(saved.id); toast(editorTitle ? "تغییرات عنوان ذخیره شد." : "عنوان تازه ساخته شد."); }} />
    <Modal open={searchOpen} onClose={() => { setSearchOpen(false); setSearch(""); }} title="جست‌وجوی سراسری" eyebrow="کتابخانه و فایل‌های روی دستگاه"><div className="global-search-modal"><SearchField value={search} onChange={setSearch} placeholder="نام فیلم، سریال، ژانر یا فایل..." />{!search && <div className="search-hint"><Search size={26} /><p>برای باز کردن سریع، نام فارسی یا اصلی عنوان و حتی نام فایل ویدیو را بنویس.</p></div>}{search && !searchResults.titles.length && !searchResults.videos.length && <div className="search-hint"><CircleAlert size={26} /><p>نتیجه‌ای پیدا نشد؛ املای دیگری را امتحان کن.</p></div>}{searchResults.titles.length > 0 && <section><h3>کتابخانه <span>{toFa(searchResults.titles.length)}</span></h3>{searchResults.titles.map((title) => <button key={title.id} onClick={() => openTitle(title.id)}><Cover title={title} /><div><b>{title.name}</b><small>{title.originalName ?? title.genres.join(" · ")}</small></div><ChevronLeft size={17} /></button>)}</section>}{searchResults.videos.length > 0 && <section><h3>ویدیوها <span>{toFa(searchResults.videos.length)}</span></h3>{searchResults.videos.map((video) => <button key={video.id} onClick={() => void playVideo(video, searchResults.videos.map((item) => item.id))}><VideoThumbnail video={video} /><div><b>{video.name}</b><small>{video.positionSec ? `ادامه از ${Math.floor(video.positionSec)} ثانیه` : "پخش از ابتدا"}</small></div><Play size={17} /></button>)}</section>}</div></Modal>
    <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="بخش‌های بیشتر"><div className="more-nav">{navItems.filter((item) => ["sources", "analytics", "settings"].includes(item.id)).map((item) => { const Icon = item.icon; return <button key={item.id} onClick={() => navigate(item.id)}><Icon /><span><b>{item.label}</b><small>{item.id === "sources" ? "لینک‌های عمومی و اختصاصی" : item.id === "analytics" ? "واچ‌تایم، نمره و تاریخچه" : "پلیر، زیرنویس و پشتیبان‌گیری"}</small></span><ChevronLeft /></button>; })}</div></Modal>
    <AnimatePresence>{playerId && (allVideos.find((video) => video.id === playerId)?.mime.startsWith("image/") ? <ImageViewer key={playerId} videoId={playerId} queue={playerQueue} onClose={closePlayer} onChangeVideo={(id) => setPlayerId(id)} /> : <Player key={playerId} videoId={playerId} queue={playerQueue} settings={settings} onSettings={(patch) => void updateSettings(patch)} onClose={closePlayer} onChangeVideo={(id) => setPlayerId(id)} onShowGallery={showGallery} toast={toast} />)}</AnimatePresence>
    <AnimatePresence>{toastMessage && <motion.div key={toastMessage.id} className="toast" role="status" initial={{ opacity: 0, y: 24, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .97 }}><span><Check size={16} /></span><p>{toastMessage.text}</p><button onClick={() => setToastMessage(undefined)}><X size={15} /></button></motion.div>}</AnimatePresence>
  </div></MotionConfig>;
}
