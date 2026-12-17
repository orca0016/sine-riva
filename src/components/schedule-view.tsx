"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { motion } from "motion/react";
import { Bell, BellOff, CalendarDays, ChevronLeft, Clock3, ExternalLink, Pencil, Play } from "lucide-react";
import type { AppSettings, TitleItem } from "@/lib/types";
import { localDb } from "@/lib/db";
import { syncWeeklyNotification } from "@/lib/native";
import { nextEpisode, toFa } from "@/lib/utils";
import { Cover, EmptyState } from "./ui";

const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const shortDays = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export function nextAiringDate(title: TitleItem, from = new Date()) {
  const [hour, minute] = title.weekly.time.split(":").map(Number);
  const targetJsDay = (title.weekly.weekday + 6) % 7;
  const result = new Date(from);
  result.setHours(hour, minute, 0, 0);
  let delta = (targetJsDay - from.getDay() + 7) % 7;
  if (delta === 0 && result <= from) delta = 7;
  result.setDate(result.getDate() + delta);
  return result;
}

export default function ScheduleView({ settings, onEdit, onOpen, onPlayNext }: { settings: AppSettings; onEdit: (title: TitleItem) => void; onOpen: (id: string) => void; onPlayNext: (titleId: string) => void }) {
  const data = useLiveQuery(async () => ({ titles: await localDb.titles.toArray(), episodes: await localDb.episodes.toArray(), sources: await localDb.sources.toArray() }), [], { titles: [], episodes: [], sources: [] });
  const today = (new Date().getDay() + 1) % 7;
  const scheduled = data.titles.filter((title) => title.weekly.enabled).sort((a, b) => nextAiringDate(a).getTime() - nextAiringDate(b).getTime());
  const next = scheduled[0];
  const toggle = async (title: TitleItem) => {
    const updated = { ...title, weekly: { ...title.weekly, enabled: !title.weekly.enabled }, updatedAt: Date.now() };
    await localDb.titles.put(updated);
    await syncWeeklyNotification(updated, settings);
  };
  return <motion.div className="schedule-view page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
    <header className="page-heading"><div><span className="eyebrow">هفته‌ات را از دست نده</span><h1>جدول پخش هفتگی</h1><p>یادآورها روی دستگاه ذخیره و بدون اینترنت اجرا می‌شوند.</p></div><div className={`notification-state ${settings.notifications ? "on" : ""}`}><Bell size={18} /><span><b>{settings.notifications ? "اعلان‌ها فعال‌اند" : "اعلان‌ها خاموش‌اند"}</b><small>{settings.notifications ? "زمان هر عنوان مستقل است" : "از تنظیمات فعال کنید"}</small></span></div></header>
    {next && <section className="next-airing" style={{ "--accent": next.accent } as React.CSSProperties}><div className="next-airing-glow" /><Cover title={next} /><div><span className="live-pill"><i /> پخش بعدی</span><h2>{next.name}</h2><p>{weekdays[next.weekly.weekday]} ساعت {toFa(next.weekly.time)} · {new Intl.DateTimeFormat("fa-IR", { weekday: "long", day: "numeric", month: "long" }).format(nextAiringDate(next))}</p><div className="button-row"><button className="button primary" onClick={() => onOpen(next.id)}>مشاهده جزئیات <ChevronLeft size={17} /></button><button className="button glass" onClick={() => void toggle(next)}><BellOff size={17} /> خاموش کردن یادآور</button></div></div><div className="next-countdown"><small>روز هفته</small><strong>{shortDays[next.weekly.weekday]}</strong><span>{toFa(next.weekly.time)}</span></div></section>}
    <section className="week-board">{weekdays.map((day, dayIndex) => { const items = scheduled.filter((title) => title.weekly.weekday === dayIndex); return <div className={`week-day ${today === dayIndex ? "today" : ""}`} key={day}><header><span>{day}</span>{today === dayIndex ? <b>امروز</b> : <small>{toFa(items.length)} برنامه</small>}</header><div>{items.map((title) => <button key={title.id} onClick={() => onOpen(title.id)} className="schedule-chip" style={{ "--accent": title.accent } as React.CSSProperties}><i /><span><b>{title.name}</b><small><Clock3 size={12} />{toFa(title.weekly.time)}</small></span><ChevronLeft size={15} /></button>)}{!items.length && <span className="day-empty">—</span>}</div></div>; })}</section>
    <section className="panel schedule-list-panel"><header className="section-head"><div><span className="eyebrow">مدیریت یادآورها</span><h2>برنامه‌های من</h2></div><span>{toFa(scheduled.length)} عنوان دارای یادآور</span></header>{scheduled.length ? <div className="schedule-list">{scheduled.map((title) => { const episode = nextEpisode(title.id, data.episodes); const sources = data.sources.filter((source) => source.titleId === title.id || !source.titleId).slice(0, 2); return <article key={title.id}><Cover title={title} /><div className="schedule-title"><h3>{title.name}</h3><p>{weekdays[title.weekly.weekday]}، {toFa(title.weekly.time)} · {title.broadcast === "airing" ? "در حال پخش" : "یادآور دستی"}</p>{episode && <small>قسمت بعدی شما: {toFa(episode.number)} — {episode.name}</small>}</div><div className="schedule-sources">{sources.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.name}<ExternalLink size={12} /></a>)}</div><div className="schedule-actions"><button className="icon-button" onClick={() => onPlayNext(title.id)} title="پخش قسمت بعدی"><Play size={17} /></button><button className="icon-button" onClick={() => onEdit(title)} title="تغییر زمان"><Pencil size={17} /></button><button className={`icon-button ${title.weekly.enabled ? "lime" : ""}`} onClick={() => void toggle(title)} title="یادآور"><Bell size={17} /></button></div></article>; })}</div> : <EmptyState icon={<CalendarDays />} title="هنوز برنامه‌ای تنظیم نشده" description="یک عنوان را ویرایش کن، روز و ساعت پخش را وارد کن و یادآور قسمت تازه را روشن کن." />}</section>
    {data.titles.some((title) => !title.weekly.enabled && title.type !== "movie") && <section className="unscheduled"><h2>افزودن سریال‌های دیگر به هفته</h2><div>{data.titles.filter((title) => !title.weekly.enabled && title.type !== "movie").slice(0, 5).map((title) => <button key={title.id} onClick={() => onEdit(title)}><span style={{ background: title.accent }} />{title.name}<BellOff size={15} /></button>)}</div></section>}
  </motion.div>;
}
