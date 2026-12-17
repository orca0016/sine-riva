"use client";
import { Select } from "./select";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Bookmark, Check, CheckCheck, ChevronDown, Circle, Clock3, ExternalLink, FileVideo, Film, Link2, MoreHorizontal, Pencil, Pin, Play, Plus, StickyNote, Trash2 } from "lucide-react";
import { localDb } from "@/lib/db";
import type { DownloadSource, Episode, Season, TitleItem, VideoFile } from "@/lib/types";
import { formatDuration, formatTime, nextEpisode, titleProgress, toFa, uid } from "@/lib/utils";
import { Cover, EmptyState, Field, Modal, ProgressBar } from "./ui";
import RatingScale from "./star-rating";

const statusLabels = { unwatched: "دیده نشده", watching: "نیمه‌تمام", watched: "دیده شده" };
const watchLabels = { planned: "می‌خواهم ببینم", watching: "در حال تماشا", completed: "تمام شده", paused: "متوقف موقت", dropped: "رها شده" };

interface Props {
  titleId: string;
  onBack: () => void;
  onEdit: (title: TitleItem) => void;
  onPlay: (video: VideoFile) => void;
  onAddVideo: (titleId: string, episodeId?: string) => void;
  toast: (message: string) => void;
}

export default function TitleDetail({ titleId, onBack, onEdit, onPlay, onAddVideo, toast }: Props) {
  const data = useLiveQuery(async () => {
    const [title, seasons, episodes, notes, sources, videos] = await Promise.all([
      localDb.titles.get(titleId), localDb.seasons.where("titleId").equals(titleId).sortBy("number"),
      localDb.episodes.where("titleId").equals(titleId).sortBy("number"), localDb.notes.where("titleId").equals(titleId).reverse().sortBy("updatedAt"),
      localDb.sources.where("titleId").equals(titleId).toArray(), localDb.videos.where("titleId").equals(titleId).toArray(),
    ]);
    return { title, seasons, episodes, notes, sources, videos };
  }, [titleId]);
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [expanded, setExpanded] = useState<string>();
  const [episodeEdit, setEpisodeEdit] = useState<Episode>();
  const [episodeOpen, setEpisodeOpen] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [seasonEdit, setSeasonEdit] = useState<Season>();
  const [note, setNote] = useState("");
  const [noteEditing, setNoteEditing] = useState<string>();
  const [sourceOpen, setSourceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [seasonForm, setSeasonForm] = useState({ name: "", number: 1, count: 1 });
  const [sourceForm, setSourceForm] = useState({ name: "", url: "", notes: "" });
  const title = data?.title;
  const progress = useMemo(() => title && data ? titleProgress(title, data.episodes) : undefined, [title, data]);
  useEffect(() => { setSeasonFilter("all"); setExpanded(undefined); }, [titleId]);
  if (!data || !title || !progress) return <div className="detail-loading"><span className="spinner" />در حال باز کردن کتابخانه...</div>;

  const saveEpisodeStatus = async (episode: Episode, status: Episode["status"]) => {
    await localDb.episodes.put({ ...episode, status, watchedSec: status === "watched" ? episode.durationSec : status === "unwatched" ? 0 : episode.watchedSec, watchedAt: status === "watched" ? Date.now() : undefined });
    const siblings = await localDb.episodes.where("titleId").equals(titleId).toArray();
    const allWatched = siblings.length > 0 && siblings.every((item) => item.id === episode.id ? status === "watched" : item.status === "watched");
    await localDb.titles.update(titleId, { status: allWatched ? "completed" : status === "unwatched" && siblings.every((item) => item.id === episode.id || item.status === "unwatched") ? "planned" : "watching", updatedAt: Date.now() });
    if (status === "watched") toast(`«${episode.name}» دیده‌شده علامت خورد.`);
  };
  const addSeason = async () => {
    const seasonId = uid();
    const season: Season = { id: seasonId, titleId, number: seasonForm.number, name: seasonForm.name || `فصل ${seasonForm.number}` };
    await localDb.transaction("rw", localDb.seasons, localDb.episodes, async () => {
      await localDb.seasons.put(season);
      const rows = Array.from({ length: Math.max(1, Math.min(100, seasonForm.count)) }, (_, i): Episode => ({ id: uid(), titleId, seasonId, number: i + 1, name: `قسمت ${toFa(i + 1)}`, durationSec: 0, watchedSec: 0, status: "unwatched", notes: "" }));
      await localDb.episodes.bulkPut(rows);
    });
    setSeasonOpen(false); setSeasonForm({ name: "", number: seasonForm.number + 1, count: 1 });
    toast("فصل و قسمت‌های آن ساخته شد.");
  };
  const deleteTitle = async () => {
    await localDb.transaction("rw", [localDb.titles, localDb.seasons, localDb.episodes, localDb.notes, localDb.sources, localDb.videos], async () => {
      await localDb.titles.delete(titleId);
      await localDb.seasons.where("titleId").equals(titleId).delete();
      await localDb.episodes.where("titleId").equals(titleId).delete();
      await localDb.notes.where("titleId").equals(titleId).delete();
      const linkedSources = await localDb.sources.where("titleId").equals(titleId).toArray();
      await localDb.sources.bulkPut(linkedSources.map((source) => ({ ...source, titleId: undefined })));
      const linkedVideos = await localDb.videos.where("titleId").equals(titleId).toArray();
      await localDb.videos.bulkPut(linkedVideos.map((video) => ({ ...video, titleId: undefined, episodeId: undefined })));
    });
    toast("عنوان حذف شد؛ فایل‌های ویدیویی در گالری باقی ماندند."); onBack();
  };
  const saveNote = async () => {
    if (!note.trim()) return;
    if (noteEditing) await localDb.notes.update(noteEditing, { body: note.trim(), updatedAt: Date.now() });
    else await localDb.notes.put({ id: uid(), titleId, body: note.trim(), pinned: false, createdAt: Date.now(), updatedAt: Date.now() });
    setNote(""); setNoteEditing(undefined);
  };
  const visibleEpisodes = data.episodes.filter((episode) => seasonFilter === "all" || episode.seasonId === seasonFilter);
  const upcoming = nextEpisode(titleId, data.episodes);

  return (
    <motion.div className="title-detail page-enter" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <button className="back-button" onClick={onBack}><ArrowRight size={18} /> بازگشت به کتابخانه</button>
      <section className="detail-hero" style={{ "--accent": title.accent } as React.CSSProperties}>
        <div className="detail-cover-wrap"><Cover title={title} priority /><button className="cover-edit" onClick={() => onEdit(title)}><Pencil size={15} /> ویرایش</button></div>
        <div className="detail-copy">
          <div className="detail-tags"><span>{title.type === "anime" ? "انیمه" : title.type === "movie" ? "فیلم" : "سریال"}</span>{title.year && <span>{toFa(title.year)}</span>}<span>{title.broadcast === "airing" ? "در حال پخش" : title.broadcast === "hiatus" ? "توقف پخش" : title.broadcast === "completed" ? "پایان پخش" : "پخش نامشخص"}</span></div>
          <h1>{title.name}</h1>{title.originalName && <p className="original-name" dir="ltr">{title.originalName}</p>}
          <div className="genre-row">{title.genres.map((genre) => <span key={genre}>{genre}</span>)}</div>
          <p className="detail-description">{title.description || "هنوز توضیحی برای این عنوان نوشته نشده است."}</p>
          {title.caution && <div className="caution"><b>احتیاط محتوا</b><p>{title.caution}</p></div>}
          <div className="detail-actions">
            <Select value={title.status} onChange={(e) => { void localDb.titles.update(titleId, { status: e.target.value as TitleItem["status"], updatedAt: Date.now() }); }} aria-label="وضعیت تماشا">{Object.entries(watchLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select>
            <button className="button secondary" onClick={() => onEdit(title)}><Pencil size={17} /> ویرایش اطلاعات</button>
            <button className="icon-button danger" onClick={() => setDeleteOpen(true)} aria-label="حذف عنوان"><Trash2 size={18} /></button>
          </div>
        </div>
        <aside className="detail-score-panel">
          <span className="eyebrow">پیشرفت تماشا</span><div className="detail-big-progress"><strong>{toFa(progress.percent)}<small>٪</small></strong><span>{toFa(progress.watched)} از {toFa(progress.total)} قسمت</span></div>
          <ProgressBar value={progress.percent} />
          {upcoming && <button className="next-up" onClick={() => upcoming.videoId ? (() => { const video = data.videos.find((v) => v.id === upcoming.videoId); if (video) onPlay(video); else onAddVideo(titleId, upcoming.id); })() : onAddVideo(titleId, upcoming.id)}><Play size={18} fill="currentColor" /><span><small>قسمت بعدی</small><b>{toFa(upcoming.number)}. {upcoming.name}</b></span></button>}
        </aside>
      </section>

      <div className="detail-content-grid">
        <main>
          <section className="panel episodes-panel">
            <header className="section-head"><div><span className="eyebrow">ردیاب قسمت‌ها</span><h2>فصل‌ها و قسمت‌ها</h2></div><div className="button-row"><button className="button secondary small" onClick={() => { setEpisodeEdit({ id: uid(), titleId, number: data.episodes.length + 1, name: "", durationSec: 0, watchedSec: 0, status: "unwatched", notes: "", seasonId: data.seasons[0]?.id }); setEpisodeOpen(true); }}><Plus size={16} /> قسمت</button>{title.type !== "movie" && <button className="button primary small" onClick={() => setSeasonOpen(true)}><Plus size={16} /> فصل</button>}</div></header>
            {data.seasons.length > 0 && <div className="season-tabs"><button className={seasonFilter === "all" ? "active" : ""} onClick={() => setSeasonFilter("all")}>همه <span>{toFa(data.episodes.length)}</span></button>{data.seasons.map((season) => <button key={season.id} className={seasonFilter === season.id ? "active" : ""} onClick={() => setSeasonFilter(season.id)}>{season.name}<span>{toFa(data.episodes.filter((e) => e.seasonId === season.id).length)}</span></button>)}{seasonFilter !== "all" && <button className="season-edit-button" onClick={() => { const season = data.seasons.find((item) => item.id === seasonFilter); if (season) setSeasonEdit({ ...season }); }}><Pencil size={13} /> ویرایش فصل</button>}</div>}
            <div className="episode-list">
              <AnimatePresence initial={false}>{visibleEpisodes.map((episode) => {
                const video = data.videos.find((v) => v.id === episode.videoId || v.episodeId === episode.id);
                return <motion.article layout key={episode.id} className={`episode-row ${expanded === episode.id ? "expanded" : ""}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
                  <button className={`episode-check ${episode.status}`} onClick={() => void saveEpisodeStatus(episode, episode.status === "watched" ? "unwatched" : "watched")} aria-label={statusLabels[episode.status]}>{episode.status === "watched" ? <Check size={17} /> : episode.status === "watching" ? <Clock3 size={16} /> : <Circle size={16} />}</button>
                  <span className="episode-number">{toFa(episode.number)}</span>
                  <button className="episode-main" onClick={() => setExpanded(expanded === episode.id ? undefined : episode.id)}><span><b>{episode.name || `قسمت ${toFa(episode.number)}`}</b><small>{episode.durationSec ? formatDuration(episode.durationSec) : "مدت ثبت نشده"}{episode.watchedSec > 0 && episode.status !== "watched" ? ` · ${formatTime(episode.watchedSec)} دیده شده` : ""}</small></span><ChevronDown size={17} /></button>
                  {episode.rating && <span className="episode-rating">★ {toFa(episode.rating)}</span>}
                  <button className="icon-button subtle" onClick={() => { setEpisodeEdit({ ...episode }); setEpisodeOpen(true); }} aria-label="ویرایش قسمت"><MoreHorizontal size={18} /></button>
                  <AnimatePresence>{expanded === episode.id && <motion.div className="episode-expanded" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                    {video && episode.durationSec > 0 && <ProgressBar value={Math.min(100, episode.watchedSec / episode.durationSec * 100)} label={`${formatTime(episode.watchedSec)} از ${formatTime(episode.durationSec)}`} />}
                    {episode.notes && <p className="episode-note"><StickyNote size={15} />{episode.notes}</p>}
                    <div className="button-row"><button className="button primary small" onClick={() => video ? onPlay(video) : onAddVideo(titleId, episode.id)}>{video ? <Play size={15} /> : <FileVideo size={15} />}{video ? video.positionSec > 0 ? "ادامه پخش" : "پخش قسمت" : "اتصال فایل ویدیو"}</button><Select value={episode.status} onChange={(e) => void saveEpisodeStatus(episode, e.target.value as Episode["status"])}>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select><button className="button ghost small" onClick={() => { setEpisodeEdit({ ...episode }); setEpisodeOpen(true); }}><Pencil size={14} /> جزئیات و نمره</button></div>
                  </motion.div>}</AnimatePresence>
                </motion.article>;
              })}</AnimatePresence>
            </div>
            {!visibleEpisodes.length && <EmptyState icon={<Film />} title="قسمتی ثبت نشده" description="فصل یا قسمت را بسازید تا پیشرفت تماشا دقیق محاسبه شود." action="افزودن قسمت" onAction={() => { setEpisodeEdit({ id: uid(), titleId, number: 1, name: "", durationSec: 0, watchedSec: 0, status: "unwatched", notes: "" }); setEpisodeOpen(true); }} />}
          </section>

          <section className="panel notes-panel">
            <header className="section-head"><div><span className="eyebrow">حافظه‌ی تماشا</span><h2>یادداشت‌های من</h2></div><span>{toFa(data.notes.length)} یادداشت</span></header>
            <form className="note-composer" onSubmit={(e) => { e.preventDefault(); void saveNote(); }}><textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="نظرت درباره این قسمت، نکته‌ای برای ادامه یا چیزی که نمی‌خواهی فراموش کنی..." rows={3} /><button className="button primary" disabled={!note.trim()}>{noteEditing ? <Pencil size={16} /> : <Plus size={16} />}{noteEditing ? "ذخیره ویرایش" : "ثبت یادداشت"}</button>{noteEditing && <button type="button" className="button ghost" onClick={() => { setNote(""); setNoteEditing(undefined); }}>انصراف</button>}</form>
            <div className="notes-list">{[...data.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).map((item) => <article key={item.id} className={item.pinned ? "pinned" : ""}><p>{item.body}</p><footer><time>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(item.updatedAt)}</time><div><button onClick={() => { setNote(item.body); setNoteEditing(item.id); }} aria-label="ویرایش"><Pencil size={15} /></button><button onClick={() => void localDb.notes.update(item.id, { pinned: !item.pinned })} aria-label="سنجاق"><Pin size={15} fill={item.pinned ? "currentColor" : "none"} /></button><button onClick={() => void localDb.notes.delete(item.id)} aria-label="حذف"><Trash2 size={15} /></button></div></footer></article>)}</div>
          </section>
        </main>
        <aside className="detail-side">
          <section className="panel"><RatingScale value={title.rating} onChange={(rating) => { void localDb.titles.update(titleId, { rating, updatedAt: Date.now() }); toast(rating ? `نمره‌ی ${toFa(rating)} ثبت شد.` : "نمره پاک شد."); }} /><p className="rating-review">{title.rating === undefined ? "پس از تماشا نمره بده؛ این نمره در فیلترها و تحلیل کتابخانه هم استفاده می‌شود." : title.rating >= 8 ? "در میان انتخاب‌های برجسته‌ی کتابخانه‌ات قرار دارد." : title.rating >= 6 ? "نمره‌ی متوسط رو به خوب؛ می‌توانی بعداً با تجربه‌ی دوباره تغییرش بدهی." : "نمره‌ی پایین ثبت شده؛ در فهرست کمتر محبوب‌ها قابل بررسی است."}</p></section>
          <section className="panel sources-mini"><header className="section-head"><div><span className="eyebrow">مرجع اختصاصی</span><h2>لینک‌های دانلود</h2></div><button className="icon-button" onClick={() => setSourceOpen(true)}><Plus size={18} /></button></header>{data.sources.length ? data.sources.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer"><Link2 size={16} /><span><b>{source.name}</b><small>{source.notes || source.url}</small></span><ExternalLink size={14} /></a>) : <p className="muted-copy">هنوز مرجع اختصاصی ندارد. لینک دلخواهت را فقط برای این عنوان ذخیره کن.</p>}<button className="button secondary full" onClick={() => setSourceOpen(true)}><Plus size={16} /> افزودن مرجع</button></section>
        </aside>
      </div>

      <Modal open={episodeOpen} onClose={() => setEpisodeOpen(false)} title={data.episodes.some((e) => e.id === episodeEdit?.id) ? "ویرایش قسمت" : "افزودن قسمت"}>{episodeEdit && <form className="form-grid" onSubmit={async (e) => { e.preventDefault(); await localDb.episodes.put({ ...episodeEdit, name: episodeEdit.name.trim() || `قسمت ${toFa(episodeEdit.number)}` }); if (episodeEdit.videoId) { const video = await localDb.videos.get(episodeEdit.videoId); if (video) await localDb.videos.put({ ...video, episodeId: episodeEdit.id, titleId }); } setEpisodeOpen(false); }}><Field label="نام قسمت" className="span-2"><input autoFocus value={episodeEdit.name} onChange={(e) => setEpisodeEdit({ ...episodeEdit, name: e.target.value })} /></Field><Field label="شماره"><input type="number" min="0" step="0.5" value={episodeEdit.number} onChange={(e) => setEpisodeEdit({ ...episodeEdit, number: Number(e.target.value) })} /></Field><Field label="مدت (دقیقه)"><input type="number" min="0" value={Math.round(episodeEdit.durationSec / 60)} onChange={(e) => setEpisodeEdit({ ...episodeEdit, durationSec: Number(e.target.value) * 60 })} /></Field><Field label="فصل"><Select value={episodeEdit.seasonId ?? ""} onChange={(e) => setEpisodeEdit({ ...episodeEdit, seasonId: e.target.value || undefined })}><option value="">بدون فصل</option>{data.seasons.map((season) => <option value={season.id} key={season.id}>{season.name}</option>)}</Select></Field><Field label="وضعیت"><Select value={episodeEdit.status} onChange={(e) => setEpisodeEdit({ ...episodeEdit, status: e.target.value as Episode["status"] })}>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field><Field label="موقعیت دیده‌شده (دقیقه)"><input type="number" min="0" value={Math.round(episodeEdit.watchedSec / 60)} onChange={(e) => setEpisodeEdit({ ...episodeEdit, watchedSec: Number(e.target.value) * 60 })} /></Field><Field label="نمره (۰ تا ۱۰)"><input type="number" min="0" max="10" step="0.5" value={episodeEdit.rating ?? ""} onChange={(e) => setEpisodeEdit({ ...episodeEdit, rating: e.target.value ? Number(e.target.value) : undefined })} /></Field><Field label="تاریخ پخش"><input type="date" value={episodeEdit.airDate ?? ""} onChange={(e) => setEpisodeEdit({ ...episodeEdit, airDate: e.target.value || undefined })} /></Field><Field label="یادداشت قسمت" className="span-2"><textarea rows={3} value={episodeEdit.notes} onChange={(e) => setEpisodeEdit({ ...episodeEdit, notes: e.target.value })} /></Field><div className="modal-actions span-2"><button type="button" className="button ghost danger" onClick={async () => { await localDb.episodes.delete(episodeEdit.id); setEpisodeOpen(false); }}><Trash2 size={16} /> حذف</button><span className="spacer" /><button type="button" className="button ghost" onClick={() => setEpisodeOpen(false)}>انصراف</button><button className="button primary"><Check size={16} /> ذخیره قسمت</button></div></form>}</Modal>

      <Modal open={seasonOpen} onClose={() => setSeasonOpen(false)} title="ساخت فصل تازه"><form className="form-grid" onSubmit={(e) => { e.preventDefault(); void addSeason(); }}><Field label="نام فصل" className="span-2"><input value={seasonForm.name} onChange={(e) => setSeasonForm({ ...seasonForm, name: e.target.value })} placeholder="فصل اول" /></Field><Field label="شماره فصل"><input type="number" min="1" value={seasonForm.number} onChange={(e) => setSeasonForm({ ...seasonForm, number: Number(e.target.value) })} /></Field><Field label="تعداد قسمت اولیه"><input type="number" min="1" max="100" value={seasonForm.count} onChange={(e) => setSeasonForm({ ...seasonForm, count: Number(e.target.value) })} /></Field><p className="form-hint span-2">قسمت‌ها با شماره‌ی متوالی ساخته می‌شوند و بعداً نام، مدت، نمره و فایل هرکدام قابل ویرایش است.</p><div className="modal-actions span-2"><button type="button" className="button ghost" onClick={() => setSeasonOpen(false)}>انصراف</button><button className="button primary"><Plus size={16} /> ساخت فصل</button></div></form></Modal>

      <Modal open={Boolean(seasonEdit)} onClose={() => setSeasonEdit(undefined)} title="ویرایش فصل">{seasonEdit && <form className="form-grid" onSubmit={async (e) => { e.preventDefault(); await localDb.seasons.put(seasonEdit); setSeasonEdit(undefined); toast("اطلاعات فصل ذخیره شد."); }}><Field label="نام فصل"><input required value={seasonEdit.name} onChange={(e) => setSeasonEdit({ ...seasonEdit, name: e.target.value })} /></Field><Field label="شماره فصل"><input type="number" min="1" value={seasonEdit.number} onChange={(e) => setSeasonEdit({ ...seasonEdit, number: Number(e.target.value) })} /></Field><p className="form-hint span-2">حذف فصل، قسمت‌هایش را پاک نمی‌کند؛ آن‌ها به گروه «بدون فصل» منتقل می‌شوند.</p><div className="modal-actions span-2"><button type="button" className="button ghost danger" onClick={async () => { await localDb.transaction("rw", localDb.seasons, localDb.episodes, async () => { await localDb.episodes.where("seasonId").equals(seasonEdit.id).modify({ seasonId: undefined }); await localDb.seasons.delete(seasonEdit.id); }); setSeasonFilter("all"); setSeasonEdit(undefined); toast("فصل حذف و قسمت‌ها حفظ شدند."); }}><Trash2 size={15} /> حذف فصل</button><span className="spacer" /><button type="button" className="button ghost" onClick={() => setSeasonEdit(undefined)}>انصراف</button><button className="button primary">ذخیره</button></div></form>}</Modal>
      <Modal open={sourceOpen} onClose={() => setSourceOpen(false)} title="مرجع اختصاصی این عنوان"><form className="form-grid" onSubmit={async (e) => { e.preventDefault(); const source: DownloadSource = { id: uid(), titleId, name: sourceForm.name, url: sourceForm.url, notes: sourceForm.notes, category: "اختصاصی", favorite: false, createdAt: Date.now() }; await localDb.sources.put(source); setSourceForm({ name: "", url: "", notes: "" }); setSourceOpen(false); toast("مرجع دانلود ذخیره شد."); }}><Field label="نام مرجع" className="span-2"><input required value={sourceForm.name} onChange={(e) => setSourceForm({ ...sourceForm, name: e.target.value })} /></Field><Field label="آدرس کامل" className="span-2"><input required dir="ltr" type="url" value={sourceForm.url} onChange={(e) => setSourceForm({ ...sourceForm, url: e.target.value })} placeholder="https://" /></Field><Field label="توضیح / کیفیت / رمز" className="span-2"><textarea value={sourceForm.notes} onChange={(e) => setSourceForm({ ...sourceForm, notes: e.target.value })} /></Field><div className="modal-actions span-2"><button type="button" className="button ghost" onClick={() => setSourceOpen(false)}>انصراف</button><button className="button primary">ذخیره لینک</button></div></form></Modal>
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="حذف این عنوان؟"><div className="confirm-copy"><p>«{title.name}» با تمام فصل‌ها، قسمت‌ها و یادداشت‌هایش حذف می‌شود. فایل‌های ویدیویی و لینک‌ها حذف نمی‌شوند و فقط اتصالشان قطع می‌گردد.</p><div className="modal-actions"><button className="button ghost" onClick={() => setDeleteOpen(false)}>انصراف</button><button className="button danger-fill" onClick={() => void deleteTitle()}>حذف عنوان</button></div></div></Modal>
    </motion.div>
  );
}
