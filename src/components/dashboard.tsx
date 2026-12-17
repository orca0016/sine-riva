"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useMemo, useRef } from "react";
import { ArrowLeft, Bell, BookOpen, CalendarDays, ChevronLeft, CirclePlay, Clock3, Film, Library, ListVideo, Play, Plus, Shuffle, Sparkles, Star, StickyNote } from "lucide-react";
import { localDb } from "@/lib/db";
import type { TitleItem, VideoFile } from "@/lib/types";
import { formatDuration, formatTime, nextEpisode, titleProgress, toFa } from "@/lib/utils";
import { Cover, ProgressBar, ProgressRing } from "./ui";
import { VideoThumbnail } from "./videos-view";
import { nextAiringDate } from "./schedule-view";

interface Props {
  onNavigate: (view: "library" | "videos" | "schedule" | "analytics") => void;
  onAdd: () => void;
  onOpenTitle: (id: string) => void;
  onPlay: (video: VideoFile, queue?: string[]) => void;
}

export default function Dashboard({ onNavigate, onAdd, onOpenTitle, onPlay }: Props) {
  const data = useLiveQuery(async () => ({ titles: await localDb.titles.toArray(), episodes: await localDb.episodes.toArray(), videos: await localDb.videos.toArray(), notes: await localDb.notes.toArray(), history: await localDb.history.toArray() }), [], { titles: [], episodes: [], videos: [], notes: [], history: [] });
  const heroRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, .86]);
  const heroClip = useTransform(scrollYProgress, [0, 1], ["inset(0% 0% 0% 0% round 28px)", "inset(10% 8% 10% 8% round 52px)"]);
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const leftCardX = useTransform(scrollYProgress, [0, 1], [0, 115]);
  const rightCardX = useTransform(scrollYProgress, [0, 1], [0, -115]);
  const cardsRotate = useTransform(scrollYProgress, [0, 1], [1, 0]);
  const leftCardRotate = useTransform(cardsRotate, [1, 0], [-11, 0]);
  const rightCardRotate = useTransform(cardsRotate, [1, 0], [10, 0]);
  const recentVideos = useMemo(() => [...data.videos].filter((video) => video.lastPlayedAt || video.positionSec > 0).sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0)), [data.videos]);
  const resume = recentVideos.find((video) => video.durationSec - video.positionSec > 15) ?? recentVideos[0];
  const resumeTitle = data.titles.find((title) => title.id === resume?.titleId);
  const continueTitles = data.titles.filter((title) => title.status === "watching").sort((a, b) => b.updatedAt - a.updatedAt);
  const totalEpisodes = data.episodes.length;
  const watchedEpisodes = data.episodes.filter((episode) => episode.status === "watched").length;
  const libraryPercent = totalEpisodes ? Math.round(watchedEpisodes / totalEpisodes * 100) : 0;
  const weekly = data.titles.filter((title) => title.weekly.enabled).sort((a, b) => nextAiringDate(a).getTime() - nextAiringDate(b).getTime());
  const suggestions = useMemo(() => data.titles.filter((title) => title.status === "planned").sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.rating ?? 7) - (a.rating ?? 7) || a.createdAt - b.createdAt), [data.titles]);
  const recentNotes = [...data.notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
  const visualTitles = [resumeTitle, ...continueTitles, ...data.titles].filter((title, index, array): title is TitleItem => Boolean(title) && array.findIndex((item) => item?.id === title?.id) === index).slice(0, 3);
  const enter = (delay: number) => reduced ? {} : { initial: { opacity: 0, y: 32, clipPath: "inset(0 0 100% 0)" }, animate: { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }, transition: { delay, duration: .75, ease: [0.22, 1, 0.36, 1] as const } };

  return <div className="dashboard">
    <motion.section ref={heroRef} className="home-hero" style={reduced ? undefined : { scale: heroScale, clipPath: heroClip }}>
      <div className="hero-grain" /><motion.div className="hero-giant-word" style={reduced ? undefined : { y: heroY }}>CINERIVA</motion.div><div className="hero-ambient one" /><div className="hero-ambient two" />
      <div className="hero-copy"><motion.span className="hero-kicker" {...enter(.05)}><i /> مرجع شخصی تماشا، تماماً آفلاین</motion.span><h1 aria-label="هر لحظه‌ای که دیدی، اینجا می‌ماند."><span className="headline-mask"><motion.span {...enter(.12)}>هر لحظه‌ای که دیدی،</motion.span></span><span className="headline-mask accent"><motion.span {...enter(.22)}>اینجا می‌ماند.</motion.span></span></h1><motion.p {...enter(.34)}>دیگر لازم نیست یادت بیاوری کدام قسمت را دیده‌ای، چه نمره‌ای داده‌ای یا فایل را تا کجا تماشا کرده‌ای. کتابخانه، زیرنویس و پلیر تو یک‌جا و بدون اینترنت.</motion.p><motion.div className="hero-actions" {...enter(.44)}>{resume ? <button className="button primary large" onClick={() => onPlay(resume, recentVideos.map((video) => video.id))}><Play size={19} fill="currentColor" />{resume.positionSec > 0 ? `ادامه از ${formatTime(resume.positionSec)}` : "پخش آخرین فایل"}</button> : <button className="button primary large" onClick={() => onNavigate("videos")}><CirclePlay size={20} />افزودن اولین ویدیو</button>}<button className="button glass large" onClick={onAdd}><Plus size={19} />ساخت فیلم یا سریال</button></motion.div><motion.div className="hero-stats" {...enter(.54)}><div><strong>{toFa(data.titles.length)}</strong><span>عنوان در کتابخانه</span></div><div><strong>{toFa(watchedEpisodes)}</strong><span>قسمت دیده‌شده</span></div><div><strong>{formatDuration(data.episodes.reduce((sum, e) => sum + e.watchedSec, 0))}</strong><span>زمان ثبت‌شده</span></div></motion.div></div>
      <motion.div className="hero-visual" style={reduced ? undefined : { y: heroY }}><div className="poster-stage">{visualTitles[1] && <motion.div className="poster-layer poster-left" style={reduced ? undefined : { x: leftCardX, rotate: leftCardRotate }}><Cover title={visualTitles[1]} /></motion.div>}{visualTitles[2] && <motion.div className="poster-layer poster-right" style={reduced ? undefined : { x: rightCardX, rotate: rightCardRotate }}><Cover title={visualTitles[2]} /></motion.div>}{visualTitles[0] && <motion.div className="poster-layer poster-main" initial={reduced ? undefined : { opacity: 0, scale: .82, rotateY: -15 }} animate={{ opacity: 1, scale: 1, rotateY: 0 }} transition={{ duration: 1, delay: .25 }}><Cover title={visualTitles[0]} priority /><div className="poster-info"><span>{resume ? "آخرین تماشا" : "از کتابخانه‌ی تو"}</span><b>{resume?.name ?? visualTitles[0].name}</b>{resume && <ProgressBar value={resume.durationSec ? resume.positionSec / resume.durationSec * 100 : 0} />}</div></motion.div>}<div className="poster-orbit"><span>{toFa(libraryPercent)}٪</span><small>پیشرفت کل</small></div></div></motion.div>
      <div className="hero-scroll-cue"><span>کتابخانه‌ات را ببین</span><i /></div>
    </motion.section>

    <div className="dashboard-content">
      <motion.section className="continue-section" initial={reduced ? undefined : { opacity: 0, y: 50 }} whileInView={reduced ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: .65 }}><header className="section-head"><div><span className="eyebrow">از همان فریم، نه از اول</span><h2>ادامه بده</h2></div><button className="text-link" onClick={() => onNavigate("videos")}>همه‌ی ویدیوها <ArrowLeft size={16} /></button></header>{recentVideos.length ? <div className="continue-rail">{recentVideos.slice(0, 6).map((video, index) => <motion.button key={video.id} className="continue-card" onClick={() => onPlay(video, recentVideos.map((item) => item.id))} initial={reduced ? undefined : { opacity: 0, x: 28 }} whileInView={reduced ? undefined : { opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: index * .06 }}><VideoThumbnail video={video} /><div><h3>{video.name}</h3><p>{data.titles.find((title) => title.id === video.titleId)?.name ?? "فایل مستقل"}</p><ProgressBar value={video.durationSec ? video.positionSec / video.durationSec * 100 : 0} /><span>{formatTime(video.positionSec)} از {formatTime(video.durationSec)}</span></div></motion.button>)}</div> : <div className="dashboard-empty"><ListVideo /><div><h3>هنوز فایلی پخش نشده</h3><p>ویدیو را از دستگاه اضافه کن؛ پلیر از همین لحظه موقعیت و واچ‌تایم را ثبت می‌کند.</p></div><button className="button secondary" onClick={() => onNavigate("videos")}>رفتن به گالری <ChevronLeft size={16} /></button></div>}</motion.section>

      <section className="dashboard-grid"><motion.div className="panel watching-panel" initial={reduced ? undefined : { opacity: 0, y: 36 }} whileInView={reduced ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true }}><header className="section-head"><div><span className="eyebrow">قدم بعدی مشخص است</span><h2>در حال تماشا</h2></div><button className="icon-button" onClick={() => onNavigate("library")}><Library size={19} /></button></header>{continueTitles.length ? continueTitles.slice(0, 4).map((title) => { const episode = nextEpisode(title.id, data.episodes); const progress = titleProgress(title, data.episodes); return <button className="watching-row" key={title.id} onClick={() => onOpenTitle(title.id)}><Cover title={title} /><div><h3>{title.name}</h3><p>{episode ? `قسمت ${toFa(episode.number)} · ${episode.name}` : "همه‌ی قسمت‌ها دیده شده"}</p><ProgressBar value={progress.percent} /></div><ProgressRing value={progress.percent} size={42} /></button>; }) : <div className="small-empty"><Film /><p>عنوان در حال تماشا نداری. از کتابخانه یک قسمت را شروع کن یا وضعیت عنوان را تغییر بده.</p><button onClick={() => onNavigate("library")}>باز کردن کتابخانه</button></div>}</motion.div>
        <motion.div className="panel schedule-mini" initial={reduced ? undefined : { opacity: 0, y: 36 }} whileInView={reduced ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: .08 }}><header className="section-head"><div><span className="eyebrow">تقویم تو</span><h2>پخش نزدیک</h2></div><CalendarDays size={20} /></header>{weekly.slice(0, 3).map((title, index) => <button key={title.id} onClick={() => onOpenTitle(title.id)}><div className="schedule-date"><strong>{toFa(nextAiringDate(title).getDate())}</strong><span>{new Intl.DateTimeFormat("fa-IR", { month: "short" }).format(nextAiringDate(title))}</span></div><div><h3>{title.name}</h3><p><Clock3 size={12} />{["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"][title.weekly.weekday]} · {toFa(title.weekly.time)}</p></div>{index === 0 ? <span className="next-badge">بعدی</span> : <Bell size={15} />}</button>)}{!weekly.length && <div className="small-empty"><CalendarDays /><p>برای سریال در حال پخش، روز و ساعت را مشخص کن تا اینجا بیاید.</p><button onClick={() => onNavigate("schedule")}>تنظیم جدول هفتگی</button></div>}<button className="text-link full" onClick={() => onNavigate("schedule")}>جدول کامل هفته <ArrowLeft size={15} /></button></motion.div>
      </section>

      {suggestions.length > 0 && <motion.section className="suggestion-section" initial={reduced ? undefined : { opacity: 0, y: 40 }} whileInView={reduced ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true }}><header className="section-head"><div><span className="eyebrow">انتخاب از فهرست خودت، بدون الگوریتم ابری</span><h2>امشب چی ببینم؟</h2></div><button className="button secondary small" onClick={() => onOpenTitle(suggestions[Math.floor(Math.random() * suggestions.length)].id)}><Shuffle size={16} /> انتخاب تصادفی</button></header><div className="suggestion-grid">{suggestions.slice(0, 4).map((title) => <button key={title.id} onClick={() => onOpenTitle(title.id)}><Cover title={title} /><div><h3>{title.name}</h3><p>{title.genres.slice(0, 2).join(" · ")}</p>{title.rating && <span><Star size={13} fill="currentColor" />{toFa(title.rating)}</span>}</div><Sparkles size={18} /></button>)}</div></motion.section>}

      {recentNotes.length > 0 && <section className="recent-notes"><header className="section-head"><div><span className="eyebrow">یادداشت‌های تازه</span><h2>چیزی که نمی‌خواهی فراموش کنی</h2></div><StickyNote /></header><div>{recentNotes.map((note) => <button key={note.id} onClick={() => onOpenTitle(note.titleId)}><BookOpen size={18} /><p>{note.body}</p><footer><span>{data.titles.find((title) => title.id === note.titleId)?.name ?? "عنوان حذف‌شده"}</span><time>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(note.updatedAt)}</time></footer></button>)}</div></section>}
    </div>
  </div>;
}
