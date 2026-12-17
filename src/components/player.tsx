"use client";
import { Select } from "./select";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Captions, CaptionsOff, Check, ChevronLeft, Download, Expand, Info as FileInfo, FolderOpen, Gauge, ListVideo, LoaderCircle, Lock, Maximize, Minimize, MoreVertical, Pause, PictureInPicture2, Play, Plus, Redo2, RotateCcw, RotateCw, Settings2, SkipBack, SkipForward, Trash2, Unlock, Volume1, Volume2, VolumeX, X } from "lucide-react";
import { localDb } from "@/lib/db";
import type { AppSettings, SubtitleTrack, VideoFile } from "@/lib/types";
import { clamp, formatBytes, formatTime, shiftSubtitle, srtToVtt, toFa, uid, vttToSrt } from "@/lib/utils";
import { resolveVideoSource } from "@/lib/video-actions";
import { revealNativeFile, setNativeOrientation } from "@/lib/native";
import { Field } from "./ui";
import { ORIENTATION_OPTIONS, type PlayerOrientation } from "@/lib/orientation";

type Panel = "orientation" | "settings" | "subtitles" | "bookmarks" | "queue" | "info" | null;

interface Props {
  videoId: string;
  queue: string[];
  settings: AppSettings;
  onSettings: (settings: Partial<AppSettings>) => void;
  onClose: () => void;
  onChangeVideo: (id: string) => void;
  onShowGallery: () => void;
  toast: (message: string) => void;
}

export default function Player({ videoId, queue, settings, onSettings, onClose, onChangeVideo, onShowGallery, toast }: Props) {
  const data = useLiveQuery(async () => ({ video: await localDb.videos.get(videoId), videos: await localDb.videos.toArray(), title: (await localDb.videos.get(videoId))?.titleId ? await localDb.titles.get((await localDb.videos.get(videoId))!.titleId!) : undefined }), [videoId]);
  const video = data?.video;
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoDataRef = useRef<VideoFile | undefined>(video);
  const lastTickRef = useRef(0);
  const lastSaveRef = useRef(0);
  const watchDeltaRef = useRef(0);
  const lastHistoryRef = useRef(0);
  const openedRef = useRef("");
  const endedRef = useRef(false);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tapRef = useRef<{ side: string; time: number; timer?: ReturnType<typeof setTimeout> }>({ side: "", time: 0 });
  const [source, setSource] = useState("");
  const [poster, setPoster] = useState("");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(video?.durationSec ?? 0);
  const [buffered, setBuffered] = useState(0);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [controls, setControls] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [feedback, setFeedback] = useState<{ side: string; seconds: number; key: number }>();
  const [subtitleId, setSubtitleId] = useState<string>();
  const [subtitleDraft, setSubtitleDraft] = useState("");
  const [bookmarkLabel, setBookmarkLabel] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  videoDataRef.current = video;

  const queueIds = queue.length ? queue : data?.videos.map((item) => item.id) ?? [];
  const queueIndex = queueIds.indexOf(videoId);
  const nextId = queueIndex >= 0 ? queueIds[queueIndex + 1] : undefined;
  const previousId = queueIndex > 0 ? queueIds[queueIndex - 1] : undefined;
  const activeSubtitle = video?.subtitles.find((track) => track.id === subtitleId);

  useEffect(() => {
    let alive = true; let objectUrl = "";
    setSource(""); setError(""); setLoading(true); setTime(0); setDuration(video?.durationSec ?? 0); endedRef.current = false;
    if (!video) return;
    void resolveVideoSource(video).then((url) => { if (alive) { objectUrl = url.startsWith("blob:") ? url : ""; setSource(url); } }).catch(() => setError("فایل ویدیو در دسترس نیست. فایل را دوباره از گالری انتخاب کن."));
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [videoId, video?.path, video?.externalUri]);
  useEffect(() => {
    if (!video?.thumbnail) { setPoster(""); return; }
    const url = URL.createObjectURL(video.thumbnail); setPoster(url); return () => URL.revokeObjectURL(url);
  }, [video?.thumbnail]);
  useEffect(() => {
    if (!video) return;
    setSubtitleId((old) => old && video.subtitles.some((track) => track.id === old) ? old : video.subtitles[0]?.id);
    setFileName(video.name);
  }, [videoId, video?.subtitles.length, video?.name]);
  useEffect(() => { setSubtitleDraft(activeSubtitle?.content ?? ""); }, [activeSubtitle?.id]);

  const addHistory = useCallback(async (event: "progress" | "opened" | "completed" | "bookmark") => {
    const current = videoDataRef.current; const element = videoRef.current;
    if (!current || !element) return;
    const delta = watchDeltaRef.current;
    if (event === "progress" && delta < 1 && Date.now() - lastHistoryRef.current < 30000) return;
    watchDeltaRef.current = 0; lastHistoryRef.current = Date.now();
    await localDb.history.add({ id: uid(), videoId: current.id, titleId: current.titleId, episodeId: current.episodeId, name: current.name, positionSec: element.currentTime, durationSec: element.duration || current.durationSec, deltaSec: Math.round(delta), playedAt: Date.now(), event });
  }, []);
  const savePosition = useCallback(async (position: number, completed = false) => {
    const current = videoDataRef.current; const element = videoRef.current;
    if (!current) return;
    const total = element?.duration || current.durationSec;
    const safePosition = completed ? total : clamp(position, 0, total || position);
    await localDb.videos.update(current.id, { positionSec: safePosition, durationSec: total || current.durationSec, lastPlayedAt: Date.now() });
    if (current.episodeId) {
      const isComplete = completed || (total > 0 && safePosition / total >= .92);
      await localDb.episodes.update(current.episodeId, { watchedSec: isComplete ? total : safePosition, durationSec: total || current.durationSec, status: isComplete ? "watched" : safePosition > 5 ? "watching" : "unwatched", watchedAt: isComplete ? Date.now() : undefined });
      if (current.titleId && isComplete) {
        const siblings = await localDb.episodes.where("titleId").equals(current.titleId).toArray();
        if (siblings.every((episode) => episode.id === current.episodeId || episode.status === "watched")) await localDb.titles.update(current.titleId, { status: "completed", updatedAt: Date.now() });
        else await localDb.titles.update(current.titleId, { status: "watching", updatedAt: Date.now() });
      }
    }
  }, []);

  useEffect(() => () => {
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    const element = videoRef.current;
    if (element) { void savePosition(element.currentTime); void addHistory("progress"); }
  }, [videoId, savePosition, addHistory]);

  const togglePlay = useCallback(() => {
    const element = videoRef.current; if (!element) return;
    if (element.paused) void element.play().catch(() => setError("پخش خودکار ممکن نشد؛ دکمه‌ی پخش را دوباره بزنید.")); else element.pause();
  }, []);
  const seek = useCallback((amount: number) => {
    const element = videoRef.current; if (!element) return;
    element.currentTime = clamp(element.currentTime + amount, 0, element.duration || 0); setControls(true);
  }, []);
  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) await containerRef.current?.requestFullscreen?.(); else await document.exitFullscreen?.();
  }, []);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.matches("input,textarea,select")) return;
      if (event.code === "Space") { event.preventDefault(); togglePlay(); }
      if (event.key === "ArrowRight") seek(settings.seekSeconds);
      if (event.key === "ArrowLeft") seek(-settings.seekSeconds);
      if (event.key.toLowerCase() === "m") { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; }
      if (event.key.toLowerCase() === "f") void toggleFullscreen();
      if (event.key === "Escape" && panel) setPanel(null);
    };
    window.addEventListener("keydown", listener); return () => window.removeEventListener("keydown", listener);
  }, [togglePlay, seek, settings.seekSeconds, toggleFullscreen, panel]);
  useEffect(() => { const listener = () => setFullscreen(Boolean(document.fullscreenElement)); document.addEventListener("fullscreenchange", listener); return () => document.removeEventListener("fullscreenchange", listener); }, []);
  useEffect(() => {
    if (!playing || !controls || panel) return;
    const timer = setTimeout(() => setControls(false), 3200); return () => clearTimeout(timer);
  }, [playing, controls, panel, time]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !video) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: video.name, artist: data?.title?.name ?? "سینه‌ریوا", album: "پلیر شخصی", artwork: poster ? [{ src: poster, sizes: "480x270", type: "image/webp" }] : [] });
    navigator.mediaSession.setActionHandler("play", () => void videoRef.current?.play());
    navigator.mediaSession.setActionHandler("pause", () => videoRef.current?.pause());
    navigator.mediaSession.setActionHandler("seekbackward", () => seek(-settings.seekSeconds));
    navigator.mediaSession.setActionHandler("seekforward", () => seek(settings.seekSeconds));
    navigator.mediaSession.setActionHandler("nexttrack", nextId ? () => onChangeVideo(nextId) : null);
    navigator.mediaSession.setActionHandler("previoustrack", previousId ? () => onChangeVideo(previousId) : null);
  }, [video?.id, data?.title?.name, poster, nextId, previousId, seek, settings.seekSeconds, onChangeVideo]);

  const vttContent = useMemo(() => {
    if (!activeSubtitle) return "";
    const vtt = activeSubtitle.format === "srt" ? srtToVtt(activeSubtitle.content) : activeSubtitle.content;
    const shifted = shiftSubtitle(vtt, activeSubtitle.offsetMs + settings.subtitles.offsetMs, "vtt");
    const linePosition = Math.max(5, Math.min(95, 100 - settings.subtitles.bottom));
    return shifted.replace(/-->[^\n]*/g, (timing) => `${timing.replace(/\s+line:[^\s]+/g, "")} line:${linePosition}%`);
  }, [activeSubtitle?.id, activeSubtitle?.content, activeSubtitle?.format, activeSubtitle?.offsetMs, settings.subtitles.offsetMs, settings.subtitles.bottom]);
  const [subtitleUrl, setSubtitleUrl] = useState("");
  useEffect(() => {
    if (!vttContent) { setSubtitleUrl(""); return; }
    const url = URL.createObjectURL(new Blob([vttContent], { type: "text/vtt" })); setSubtitleUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [vttContent]);
  useEffect(() => {
    const element = videoRef.current; if (!element) return;
    const timer = setTimeout(() => { Array.from(element.textTracks).forEach((track) => { track.mode = subtitleUrl ? "showing" : "hidden"; }); }, 100);
    return () => clearTimeout(timer);
  }, [subtitleUrl, source]);

  const onTimeUpdate = () => {
    const element = videoRef.current; if (!element) return;
    const now = element.currentTime; const previous = lastTickRef.current;
    if (!element.paused && now >= previous && now - previous < 2) watchDeltaRef.current += (now - previous) / element.playbackRate;
    lastTickRef.current = now; setTime(now); setDuration(element.duration || 0);
    if (now - lastSaveRef.current >= 8 || now < lastSaveRef.current) { lastSaveRef.current = now; void savePosition(now); }
    if (watchDeltaRef.current >= 30) void addHistory("progress");
    if (element.buffered.length) setBuffered(element.buffered.end(element.buffered.length - 1));
  };
  const onLoaded = () => {
    const element = videoRef.current; if (!element || !video) return;
    const total = element.duration || video.durationSec; setDuration(total); setLoading(false);
    if (settings.resumePlayback && video.positionSec > 5 && video.positionSec < total - 10) element.currentTime = video.positionSec;
    element.volume = volume; element.playbackRate = rate; lastTickRef.current = element.currentTime;
    if (openedRef.current !== video.id) { openedRef.current = video.id; void localDb.history.add({ id: uid(), videoId: video.id, titleId: video.titleId, episodeId: video.episodeId, name: video.name, positionSec: element.currentTime, durationSec: total, deltaSec: 0, playedAt: Date.now(), event: "opened" }); }
    void element.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };
  const onEnded = () => {
    setPlaying(false); setControls(true); if (endedRef.current) return; endedRef.current = true;
    void savePosition(duration, true); void addHistory("completed");
    if (settings.autoplayNext && nextId) nextTimerRef.current = setTimeout(() => onChangeVideo(nextId), 900);
  };
  const handleTap = (side: "right" | "left") => {
    const now = Date.now(); const previous = tapRef.current;
    if (previous.side === side && now - previous.time < 300) {
      if (previous.timer) clearTimeout(previous.timer);
      const seconds = side === "right" ? settings.seekSeconds : -settings.seekSeconds; seek(seconds); setFeedback({ side, seconds, key: now }); tapRef.current = { side: "", time: 0 };
    } else {
      if (previous.timer) clearTimeout(previous.timer);
      const timer = setTimeout(() => setControls((old) => !old), 290); tapRef.current = { side, time: now, timer };
    }
  };
  const changeRate = (value: number) => { setRate(value); if (videoRef.current) videoRef.current.playbackRate = value; };
  const initialOrientation = useRef(settings.orientation);
  useEffect(() => {
    void setNativeOrientation(initialOrientation.current).catch(() => {});
    return () => { void setNativeOrientation("auto").catch(() => {}); };
  }, []);
  const changeOrientation = async (next: PlayerOrientation) => {
    onSettings({ orientation: next });
    try {
      await setNativeOrientation(next);
      if (!document.fullscreenElement || !("orientation" in screen)) return;
      const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void>; unlock?: () => void };
      if (next === "auto") orientation.unlock?.();
      else if (orientation.lock) await orientation.lock(next === "locked" ? orientation.type : next === "landscapeLeft" ? "landscape-secondary" : next === "landscapeRight" ? "landscape-primary" : next);
    } catch { toast("چرخش صفحه در این دستگاه در دسترس نیست."); }
    setPanel(null);
  };
  const captureThumbnail = async () => {
    const element = videoRef.current; if (!element || !video) return;
    const canvas = document.createElement("canvas"); canvas.width = element.videoWidth || 1280; canvas.height = element.videoHeight || 720;
    canvas.getContext("2d")?.drawImage(element, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", .86));
    if (blob) { await localDb.videos.update(video.id, { thumbnail: blob }); toast("فریم فعلی به‌عنوان تامبنیل ذخیره شد."); }
  };
  const updateSubtitle = async (patch: Partial<SubtitleTrack>) => {
    if (!video || !activeSubtitle) return;
    const tracks = video.subtitles.map((track) => track.id === activeSubtitle.id ? { ...track, ...patch } : track);
    await localDb.videos.update(video.id, { subtitles: tracks });
  };
  const uploadSubtitle = async (file?: File) => {
    if (!file || !video) return;
    const buffer = await file.arrayBuffer();
    let content = new TextDecoder("utf-8").decode(buffer);
    if (content.includes("�")) { try { content = new TextDecoder("windows-1256").decode(buffer); } catch { /* keep UTF-8 fallback */ } }
    content = content.replace(/^\uFEFF/, "");
    const format = file.name.toLowerCase().endsWith(".vtt") || content.trim().startsWith("WEBVTT") ? "vtt" : "srt";
    const track: SubtitleTrack = { id: uid(), label: file.name.replace(/\.(srt|vtt)$/i, ""), language: "fa", format, content, offsetMs: 0 };
    await localDb.videos.update(video.id, { subtitles: [...video.subtitles, track] }); setSubtitleId(track.id); setPanel("subtitles"); toast("زیرنویس اضافه و فعال شد.");
  };
  const exportSubtitle = () => {
    if (!activeSubtitle) return;
    const srt = activeSubtitle.format === "vtt" ? vttToSrt(activeSubtitle.content) : activeSubtitle.content;
    const shifted = shiftSubtitle(srt, activeSubtitle.offsetMs + settings.subtitles.offsetMs, "srt");
    const url = URL.createObjectURL(new Blob([shifted], { type: "application/x-subrip;charset=utf-8" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${activeSubtitle.label}-edited.srt`; anchor.click(); URL.revokeObjectURL(url); toast("زیرنویس ویرایش‌شده با اصلاح زمان خروجی گرفته شد.");
  };
  const addBookmark = async () => {
    if (!video) return; const bookmark = { id: uid(), timeSec: time, label: bookmarkLabel.trim() || `لحظه‌ی ${formatTime(time)}`, createdAt: Date.now() };
    await localDb.videos.update(video.id, { bookmarks: [...video.bookmarks, bookmark] }); setBookmarkLabel(""); await addHistory("bookmark"); toast("نشانک در همین لحظه ذخیره شد.");
  };

  if (!data || !video) return <div className="player-loading"><LoaderCircle className="spin" /><span>در حال آماده‌سازی پلیر...</span></div>;
  return <motion.div ref={containerRef} className={`player-shell ${controls ? "show-controls" : "hide-controls"} ${playing ? "is-playing" : ""}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ "--sub-size": `${settings.subtitles.fontSize}px`, "--sub-color": settings.subtitles.color, "--sub-bg": settings.subtitles.background, "--sub-bottom": `${settings.subtitles.bottom}%`, "--sub-weight": settings.subtitles.bold ? "700" : "400" } as React.CSSProperties} onPointerMove={() => setControls(true)}>
    <video ref={videoRef} className={`main-video subtitle-font-${settings.subtitles.fontFamily}`} src={source} poster={poster || undefined} playsInline preload="metadata" onLoadedMetadata={onLoaded} onTimeUpdate={onTimeUpdate} onProgress={onTimeUpdate} onPlay={() => { setPlaying(true); setControls(true); }} onPause={() => { setPlaying(false); setControls(true); if (videoRef.current) void savePosition(videoRef.current.currentTime); void addHistory("progress"); }} onEnded={onEnded} onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)} onError={() => { setLoading(false); setError("این فرمت توسط پلیر دستگاه پشتیبانی نمی‌شود یا فایل در دسترس نیست."); }} onClick={() => setControls((old) => !old)} crossOrigin="anonymous">
      {subtitleUrl && activeSubtitle && <track key={`${activeSubtitle.id}-${subtitleUrl}`} kind="subtitles" src={subtitleUrl} srcLang={activeSubtitle.language} label={activeSubtitle.label} default />}
    </video>
    <div className="player-vignette" />
    {!playing && !loading && !error && <button className="center-play" onClick={togglePlay}><Play size={36} fill="currentColor" /></button>}
    {loading && !error && <div className="player-buffer"><LoaderCircle className="spin" /></div>}
    {error && <div className="player-error"><FileInfo size={32} /><h2>پخش ممکن نشد</h2><p>{error}</p><button className="button secondary" onClick={onShowGallery}>بازگشت به فایل‌ها</button></div>}
    <div className="gesture-layer"><button className="gesture-zone right" onPointerUp={(e) => { e.stopPropagation(); handleTap("right"); }} aria-label="دوبار ضربه برای جلو رفتن" /><button className="gesture-zone center" onClick={togglePlay} aria-label="پخش یا توقف" /><button className="gesture-zone left" onPointerUp={(e) => { e.stopPropagation(); handleTap("left"); }} aria-label="دوبار ضربه برای عقب رفتن" /></div>
    <AnimatePresence>{feedback && <motion.div key={feedback.key} className={`seek-feedback ${feedback.side}`} initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} onAnimationComplete={() => setTimeout(() => setFeedback(undefined), 350)}>{feedback.seconds > 0 ? <Redo2 /> : <RotateCcw />}<b>{toFa(Math.abs(feedback.seconds))} ثانیه</b></motion.div>}</AnimatePresence>

    <AnimatePresence>{controls && <motion.div className="player-ui" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <header className="player-top" onPointerDown={(e) => e.stopPropagation()}><div><button className="player-icon" onClick={onClose}><ArrowLeft /></button><div><h1>{video.name}</h1><p>{data.title?.name ?? "گالری ویدیو"}{queueIds.length > 1 ? ` · ${toFa(queueIndex + 1)} از ${toFa(queueIds.length)}` : ""}</p></div></div><div><button className={`player-icon ${subtitleUrl ? "active" : ""}`} onClick={() => setPanel("subtitles")} title="زیرنویس">{subtitleUrl ? <Captions /> : <CaptionsOff />}</button><button className="player-icon" onClick={() => setPanel("info")}><MoreVertical /></button></div></header>
      <div className="player-bottom" onPointerDown={(e) => e.stopPropagation()}>
        <div className="timeline"><input aria-label="موقعیت پخش" type="range" min="0" max={duration || 1} step="0.05" value={Math.min(time, duration || 1)} onChange={(e) => { const value = Number(e.target.value); if (videoRef.current) videoRef.current.currentTime = value; setTime(value); }} style={{ "--played": `${duration ? time / duration * 100 : 0}%`, "--buffered": `${duration ? buffered / duration * 100 : 0}%` } as React.CSSProperties} /><div className="time-labels"><span>{formatTime(time)}</span><span>{formatTime(duration)}</span></div></div>
        <div className="player-controls"><div className="control-group"><button className="player-icon primary-play" onClick={togglePlay}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button><button className="player-icon optional-mobile" onClick={() => previousId ? onChangeVideo(previousId) : seek(-settings.seekSeconds)}><SkipBack /></button><button className="player-icon seek-button" onClick={() => seek(-settings.seekSeconds)}><RotateCcw /><small>{toFa(settings.seekSeconds)}</small></button><button className="player-icon seek-button" onClick={() => seek(settings.seekSeconds)}><RotateCw /><small>{toFa(settings.seekSeconds)}</small></button><button className="player-icon optional-mobile" disabled={!nextId} onClick={() => nextId && onChangeVideo(nextId)}><SkipForward /></button></div>
          <div className="control-group center-controls"><button className="player-text-button" onClick={() => { const rates = [.5, .75, 1, 1.25, 1.5, 2]; changeRate(rates[(rates.indexOf(rate) + 1) % rates.length]); }}><Gauge size={18} />{toFa(rate)}×</button><button className="player-icon" onClick={() => setPanel("bookmarks")}><Bookmark /></button><button className="player-icon" onClick={() => setPanel("queue")}><ListVideo /></button></div>
          <div className="control-group"><div className="volume-control"><button className="player-icon" onClick={() => { if (videoRef.current) videoRef.current.muted = !muted; }}>{muted || volume === 0 ? <VolumeX /> : volume < .5 ? <Volume1 /> : <Volume2 />}</button><input aria-label="صدا" type="range" min="0" max="1" step=".05" value={muted ? 0 : volume} onChange={(e) => { const value = Number(e.target.value); setVolume(value); if (videoRef.current) { videoRef.current.volume = value; videoRef.current.muted = false; } }} /></div><button className="player-icon optional-mobile" onClick={() => void videoRef.current?.requestPictureInPicture?.()}><PictureInPicture2 /></button><button className="player-icon" onClick={() => setPanel("orientation")} title={`چرخش: ${settings.orientation}`}>{settings.orientation === "auto" ? <Unlock /> : <Lock />}</button><button className="player-icon" onClick={() => setPanel("settings")}><Settings2 /></button><button className="player-icon" onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize /> : <Maximize />}</button></div>
        </div>
      </div>
    </motion.div>}</AnimatePresence>

    <AnimatePresence>{panel && <motion.aside className="player-panel" initial={{ x: -340, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -340, opacity: 0 }} transition={{ type: "spring", damping: 30, stiffness: 350 }}><header><div><span className="eyebrow">پلیر</span><h2>{panel === "orientation" ? "چرخش صفحه" : panel === "settings" ? "تنظیمات پخش" : panel === "subtitles" ? "زیرنویس" : panel === "bookmarks" ? "نشانک‌های فایل" : panel === "queue" ? "صف پخش" : "اطلاعات فایل"}</h2></div><button className="player-icon" onClick={() => setPanel(null)}><X /></button></header><div className="player-panel-body">
      {panel === "orientation" && <div className="player-settings">{ORIENTATION_OPTIONS.map(({ id, label }) => <button key={id} className={`button ${settings.orientation === id ? "primary" : "secondary"}`} onClick={() => void changeOrientation(id)}>{label}</button>)}</div>}
      {panel === "settings" && <div className="player-settings"><Field label={`جهش دابل‌تپ: ${toFa(settings.seekSeconds)} ثانیه`}><input type="range" min="2" max="60" value={settings.seekSeconds} onChange={(e) => onSettings({ seekSeconds: Number(e.target.value) })} /></Field><Field label="سرعت پخش"><div className="rate-grid">{[.5, .75, 1, 1.25, 1.5, 2].map((value) => <button className={rate === value ? "active" : ""} key={value} onClick={() => changeRate(value)}>{toFa(value)}×</button>)}</div></Field><label className="switch-row"><span><b>ادامه از آخرین موقعیت</b><small>برای همه‌ی فایل‌ها</small></span><input type="checkbox" checked={settings.resumePlayback} onChange={(e) => onSettings({ resumePlayback: e.target.checked })} /><i /></label><label className="switch-row"><span><b>پخش خودکار فایل بعد</b><small>در پلی‌لیست فعلی</small></span><input type="checkbox" checked={settings.autoplayNext} onChange={(e) => onSettings({ autoplayNext: e.target.checked })} /><i /></label><button className="button secondary full" onClick={() => void captureThumbnail()}><Expand size={16} /> تامبنیل از فریم فعلی</button><button className="button secondary full" onClick={onShowGallery}><FolderOpen size={16} /> رفتن به همه‌ی فایل‌ها</button></div>}
      {panel === "subtitles" && <div className="subtitle-settings"><label className="button primary full file-button"><Plus size={16} /> افزودن SRT یا VTT<input type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" onChange={(e) => void uploadSubtitle(e.target.files?.[0])} /></label>{video.subtitles.length > 0 && <Field label="زیرنویس فعال"><Select value={subtitleId ?? ""} onChange={(e) => setSubtitleId(e.target.value || undefined)}><option value="">خاموش</option>{video.subtitles.map((track) => <option key={track.id} value={track.id}>{track.label}</option>)}</Select></Field>}{activeSubtitle ? <><div className="subtitle-delay"><span>جابه‌جایی زمان</span><div><button onClick={() => void updateSubtitle({ offsetMs: activeSubtitle.offsetMs - 500 })}>−</button><b dir="ltr">{toFa((activeSubtitle.offsetMs / 1000).toFixed(1))}s</b><button onClick={() => void updateSubtitle({ offsetMs: activeSubtitle.offsetMs + 500 })}>+</button></div><small>مثبت: دیرتر نمایش داده شود · گام ۵۰۰ میلی‌ثانیه</small></div><div className="subtitle-style-grid"><Field label="اندازه فونت"><input type="number" min="12" max="64" value={settings.subtitles.fontSize} onChange={(e) => onSettings({ subtitles: { ...settings.subtitles, fontSize: Number(e.target.value) } })} /></Field><Field label="فاصله از پایین"><input type="number" min="2" max="35" value={settings.subtitles.bottom} onChange={(e) => onSettings({ subtitles: { ...settings.subtitles, bottom: Number(e.target.value) } })} /></Field><Field label="رنگ متن"><input type="color" value={settings.subtitles.color} onChange={(e) => onSettings({ subtitles: { ...settings.subtitles, color: e.target.value } })} /></Field><Field label="فونت"><Select value={settings.subtitles.fontFamily} onChange={(e) => onSettings({ subtitles: { ...settings.subtitles, fontFamily: e.target.value as AppSettings["subtitles"]["fontFamily"] } })}><option value="vazir">وزیرمتن</option><option value="system">سیستم</option><option value="serif">Serif</option></Select></Field></div><label className="switch-row"><span><b>متن ضخیم</b></span><input type="checkbox" checked={settings.subtitles.bold} onChange={(e) => onSettings({ subtitles: { ...settings.subtitles, bold: e.target.checked } })} /><i /></label><div className="subtitle-preview">این یک نمونه‌ی زیرنویس فارسی است.</div><Field label="ویرایش متن Soft-sub"><textarea className="subtitle-code" dir="ltr" rows={9} value={subtitleDraft} onChange={(e) => setSubtitleDraft(e.target.value)} /></Field><div className="button-row wrap"><button className="button primary small" onClick={() => { void updateSubtitle({ content: subtitleDraft }); toast("متن زیرنویس ذخیره شد."); }}><Check size={15} /> ذخیره متن</button><button className="button secondary small" onClick={exportSubtitle}><Download size={15} /> خروجی SRT</button><button className="button ghost danger small" onClick={async () => { await localDb.videos.update(video.id, { subtitles: video.subtitles.filter((track) => track.id !== activeSubtitle.id) }); setSubtitleId(undefined); }}><Trash2 size={15} /> حذف</button></div></> : <p className="player-panel-empty">فایل SRT یا VTT را اضافه کن؛ متن و زمان‌بندی آن به همراه فایل ویدیو ذخیره می‌شود.</p>}</div>}
      {panel === "bookmarks" && <div className="bookmark-panel"><form onSubmit={(e) => { e.preventDefault(); void addBookmark(); }}><input value={bookmarkLabel} onChange={(e) => setBookmarkLabel(e.target.value)} placeholder={`نشانک در ${formatTime(time)}`} /><button className="button primary"><Plus size={16} /></button></form>{video.bookmarks.sort((a, b) => a.timeSec - b.timeSec).map((bookmark) => <div className="bookmark-row" key={bookmark.id}><button onClick={() => { if (videoRef.current) videoRef.current.currentTime = bookmark.timeSec; setPanel(null); }}><Bookmark size={16} /><span><b>{bookmark.label}</b><small>{formatTime(bookmark.timeSec)}</small></span><Play size={15} /></button><button onClick={() => void localDb.videos.update(video.id, { bookmarks: video.bookmarks.filter((item) => item.id !== bookmark.id) })}><Trash2 size={15} /></button></div>)}{!video.bookmarks.length && <p className="player-panel-empty">روی لحظه‌ی مهم بایست، نام نشانک را بنویس و ذخیره کن.</p>}</div>}
      {panel === "queue" && <div className="queue-list">{queueIds.map((id, index) => { const item = data.videos.find((entry) => entry.id === id); if (!item) return null; return <button className={id === videoId ? "active" : ""} key={id} onClick={() => onChangeVideo(id)}><span>{id === videoId && playing ? <Pause size={15} /> : toFa(index + 1)}</span><div><b>{item.name}</b><small>{formatTime(item.durationSec)}{item.positionSec ? ` · ادامه از ${formatTime(item.positionSec)}` : ""}</small></div>{id === videoId ? <Check size={16} /> : <ChevronLeft size={16} />}</button>; })}{!queueIds.length && <p className="player-panel-empty">فایل دیگری در صف نیست.</p>}</div>}
      {panel === "info" && <div className="file-info-panel"><Field label="نام نمایشی"><input value={fileName} onChange={(e) => setFileName(e.target.value)} /></Field><button className="button primary full" onClick={async () => { await localDb.videos.update(video.id, { name: fileName.trim() || video.name }); toast("نام فایل تغییر کرد."); }}>ذخیره نام</button><dl><div><dt>مسیر</dt><dd dir="ltr">{video.path}</dd></div><div><dt>حجم</dt><dd>{formatBytes(video.size)}</dd></div><div><dt>فرمت</dt><dd dir="ltr">{video.mime}</dd></div><div><dt>مدت</dt><dd>{formatTime(duration)}</dd></div><div><dt>آخرین موقعیت</dt><dd>{formatTime(video.positionSec)}</dd></div></dl><button className="button secondary full" onClick={async () => { const opened = await revealNativeFile(video); toast(opened ? "پوشه باز شد." : `مسیر ذخیره‌شده: ${video.path}`); }}><FolderOpen size={16} /> نمایش در مدیر فایل</button><button className="button secondary full" onClick={() => void captureThumbnail()}><Expand size={16} /> ذخیره فریم به‌عنوان تامبنیل</button></div>}
    </div></motion.aside>}</AnimatePresence>
  </motion.div>;
}
