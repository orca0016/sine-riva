"use client";
import { Select } from "./select";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Check, Film, FolderOpen, ImagePlus, ListPlus, MoreHorizontal, Pencil, Play, Plus, Search, Trash2, Video, X } from "lucide-react";
import { localDb } from "@/lib/db";
import { importNativeVideos, importVideoFiles } from "@/lib/video-actions";
import { revealNativeFile } from "@/lib/native";
import type { Playlist, VideoFile } from "@/lib/types";
import { formatBytes, formatDuration, formatTime, toFa, uid } from "@/lib/utils";
import { EmptyState, Field, Modal, ProgressBar, SearchField } from "./ui";

export function VideoThumbnail({ video }: { video: VideoFile }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => { if (!video.thumbnail) { setUrl(undefined); return; } const objectUrl = URL.createObjectURL(video.thumbnail); setUrl(objectUrl); return () => URL.revokeObjectURL(objectUrl); }, [video.thumbnail]);
  return <div className="video-thumbnail">{url ? <img src={url} alt={`تامبنیل ${video.name}`} /> : <div><Video size={28} /><span>{video.name.split(/[._-]/).slice(0, 2).join(" ")}</span></div>}<i className="play-disc"><Play size={18} fill="currentColor" /></i>{video.durationSec > 0 && <time>{formatTime(video.durationSec)}</time>}</div>;
}

interface Props {
  onPlay: (video: VideoFile, queue?: string[]) => void;
  linkTitleId?: string;
  linkEpisodeId?: string;
  clearLink: () => void;
  toast: (message: string) => void;
}

export default function VideosView({ onPlay, linkTitleId, linkEpisodeId, clearLink, toast }: Props) {
  const data = useLiveQuery(async () => ({ videos: await localDb.videos.toArray(), titles: await localDb.titles.toArray(), episodes: await localDb.episodes.toArray(), playlists: await localDb.playlists.toArray() }), [], { videos: [], titles: [], episodes: [], playlists: [] });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [editing, setEditing] = useState<VideoFile>();
  const [menu, setMenu] = useState<VideoFile>();
  const [importing, setImporting] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist>();
  useEffect(() => { if (linkTitleId) setFilter("all"); }, [linkTitleId]);
  const linkedTitle = data.titles.find((title) => title.id === linkTitleId);
  const visible = useMemo(() => data.videos.filter((video) => {
    if (filter === "unfinished" && !(video.positionSec > 0 && video.durationSec - video.positionSec > 30)) return false;
    if (filter === "completed" && !(video.durationSec > 0 && video.positionSec / video.durationSec >= .9)) return false;
    if (filter === "linked" && !video.titleId) return false;
    if (selectedPlaylist && !selectedPlaylist.videoIds.includes(video.id)) return false;
    return `${video.name} ${video.path}`.toLowerCase().includes(query.toLowerCase());
  }).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name, "fa") : sort === "duration" ? b.durationSec - a.durationSec : (b.lastPlayedAt ?? b.createdAt) - (a.lastPlayedAt ?? a.createdAt)), [data.videos, filter, selectedPlaylist, query, sort]);
  const addFiles = async (files: File[]) => {
    if (!files.length) return; setImporting(true);
    try { const imported = await importVideoFiles(files, linkTitleId, linkEpisodeId); toast(`${toFa(imported.length)} فایل به گالری اضافه شد؛ تامبنیل در پس‌زمینه ساخته می‌شود.`); clearLink(); if (imported[0]) onPlay(imported[0], imported.map((v) => v.id)); } finally { setImporting(false); }
  };
  const addNative = async () => { setImporting(true); try { const imported = await importNativeVideos(linkTitleId, linkEpisodeId); toast(`${toFa(imported.length)} فایل از دستگاه اضافه شد.`); clearLink(); if (imported[0]) onPlay(imported[0], imported.map((v) => v.id)); } finally { setImporting(false); } };
  const setImage = (video: VideoFile, file?: File) => { if (!file) return; void localDb.videos.update(video.id, { thumbnail: file }); toast("تامبنیل جدید ذخیره شد."); };
  return <motion.div className="videos-view page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
    <header className="page-heading"><div><span className="eyebrow">رسانه‌های روی دستگاه</span><h1>گالری ویدیو</h1><p>فیلم، قسمت و تصویر؛ ادامه‌ی پخش، پلی‌لیست و تامبنیل‌ها.</p></div><div className="button-row"><label className="button primary file-button"><Plus size={18} />{importing ? "در حال افزودن..." : "افزودن رسانه"}<input type="file" accept="video/*,image/*" multiple disabled={importing} onChange={(e) => { void addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} /></label>{Capacitor.isNativePlatform() && <button className="button secondary" onClick={() => void addNative()}><FolderOpen size={17} /> انتخابگر اندروید</button>}</div></header>
    {linkedTitle && <div className="link-context"><Film size={18} /><span>فایل جدید به <b>{linkedTitle.name}</b>{linkEpisodeId && ` / ${data.episodes.find((e) => e.id === linkEpisodeId)?.name ?? "قسمت"}`} وصل می‌شود.</span><button onClick={clearLink}><X size={16} /></button></div>}
    <section className="video-overview"><div><strong>{toFa(data.videos.length)}</strong><span>فایل ویدیویی</span></div><div><strong>{formatDuration(data.videos.reduce((sum, v) => sum + v.durationSec, 0))}</strong><span>مجموع مدت</span></div><div><strong>{formatBytes(data.videos.reduce((sum, v) => sum + v.size, 0))}</strong><span>حجم شناخته‌شده</span></div><div><strong>{toFa(data.videos.filter((v) => v.positionSec > 0).length)}</strong><span>نیمه‌تمام</span></div></section>
    <section className="library-toolbar"><SearchField value={query} onChange={setQuery} placeholder="جست‌وجوی فایل..." /><div className="filter-row"><div className="segmented">{[["all", "همه"], ["unfinished", "ادامه‌دار"], ["completed", "دیده‌شده"], ["linked", "متصل"]].map(([key, label]) => <button className={filter === key && !selectedPlaylist ? "active" : ""} key={key} onClick={() => { setFilter(key); setSelectedPlaylist(undefined); }}>{label}</button>)}</div><Select value={sort} onChange={(e) => setSort(e.target.value)}><option value="recent">آخرین پخش</option><option value="name">نام فایل</option><option value="duration">بلندترین</option></Select><button className="button secondary small" onClick={() => setPlaylistOpen(true)}><ListPlus size={16} /> پلی‌لیست</button></div></section>
    {data.playlists.length > 0 && <div className="playlist-strip">{data.playlists.map((playlist) => <button key={playlist.id} className={selectedPlaylist?.id === playlist.id ? "active" : ""} onClick={() => setSelectedPlaylist(selectedPlaylist?.id === playlist.id ? undefined : playlist)}><ListPlus size={15} /><span>{playlist.name}</span><b>{toFa(playlist.videoIds.length)}</b></button>)}</div>}
    <motion.div layout className="video-grid"><AnimatePresence mode="popLayout">{visible.map((video, index) => { const title = data.titles.find((t) => t.id === video.titleId); const episode = data.episodes.find((e) => e.id === video.episodeId); const percent = video.durationSec ? Math.min(100, video.positionSec / video.durationSec * 100) : 0; return <motion.article layout className="video-card" key={video.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }} transition={{ delay: Math.min(index * .025, .2) }}><button className="video-card-play" onClick={() => onPlay(video, (selectedPlaylist?.videoIds ?? visible.map((v) => v.id)))}><VideoThumbnail video={video} />{percent > 0 && <ProgressBar value={percent} />}</button><div className="video-card-body"><div><h2>{video.name}</h2><p>{title ? `${title.name}${episode ? ` · ${episode.name}` : ""}` : "بدون اتصال به کتابخانه"}</p></div><button className="icon-button" onClick={() => setMenu(video)}><MoreHorizontal size={19} /></button></div><footer><span>{video.lastPlayedAt ? `آخرین پخش ${new Intl.DateTimeFormat("fa-IR", { dateStyle: "short" }).format(video.lastPlayedAt)}` : formatBytes(video.size)}</span><span>{video.subtitles.length ? `${toFa(video.subtitles.length)} زیرنویس` : "بدون زیرنویس"}</span></footer></motion.article>; })}</AnimatePresence></motion.div>
    {!visible.length && <EmptyState icon={<Video />} title={data.videos.length ? "فایلی با این فیلتر نیست" : "هنوز ویدیویی اضافه نکرده‌ای"} description={data.videos.length ? "جست‌وجو یا فیلتر را تغییر بده." : "فایل را انتخاب کن؛ مدت و تامبنیل به‌صورت خودکار خوانده می‌شود و موقعیت پخش همیشه ذخیره می‌ماند."} action="افزودن ویدیو" onAction={() => document.getElementById("video-import-fallback")?.click()} />}
    <input id="video-import-fallback" hidden type="file" accept="video/*,image/*" multiple onChange={(e) => void addFiles(Array.from(e.target.files ?? []))} />

    <Modal open={Boolean(menu)} onClose={() => setMenu(undefined)} title="مدیریت فایل">{menu && <div className="file-menu"><VideoThumbnail video={menu} /><h3>{menu.name}</h3><p>{formatBytes(menu.size)} · {formatDuration(menu.durationSec)} · {menu.mime}</p><div className="file-action-grid"><button onClick={() => { setEditing({ ...menu }); setMenu(undefined); }}><Pencil /><span>ویرایش نام و اتصال</span></button><label><ImagePlus /><span>تامبنیل از گالری</span><input type="file" accept="image/*" onChange={(e) => { setImage(menu, e.target.files?.[0]); setMenu(undefined); }} /></label><button onClick={async () => { const opened = await revealNativeFile(menu); toast(opened ? "پوشه‌ی فایل باز شد." : "مسیر فایل: " + menu.path); }}><FolderOpen /><span>نمایش در مدیر فایل</span></button><button onClick={() => { setPlaylistOpen(true); }}><ListPlus /><span>افزودن به پلی‌لیست</span></button></div><button className="button ghost danger full" onClick={async () => { await localDb.videos.delete(menu.id); await localDb.episodes.where("videoId").equals(menu.id).modify({ videoId: undefined }); setMenu(undefined); toast("رکورد فایل حذف شد؛ فایل اصلی دستگاه پاک نشد."); }}><Trash2 size={16} /> حذف از گالری</button></div>}</Modal>
    <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title="ویرایش اطلاعات فایل">{editing && <form className="form-grid" onSubmit={async (e) => { e.preventDefault(); const previous = await localDb.videos.get(editing.id); if (previous?.episodeId && previous.episodeId !== editing.episodeId) await localDb.episodes.update(previous.episodeId, { videoId: undefined }); await localDb.videos.put(editing); if (editing.episodeId) await localDb.episodes.update(editing.episodeId, { videoId: editing.id, titleId: editing.titleId }); setEditing(undefined); toast("اطلاعات فایل به‌روز شد."); }}><Field label="نام نمایشی" className="span-2"><input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field><Field label="عنوان مرتبط" className="span-2"><Select value={editing.titleId ?? ""} onChange={(e) => setEditing({ ...editing, titleId: e.target.value || undefined, episodeId: undefined })}><option value="">بدون اتصال</option>{data.titles.map((title) => <option value={title.id} key={title.id}>{title.name}</option>)}</Select></Field><Field label="قسمت مرتبط" className="span-2"><Select disabled={!editing.titleId} value={editing.episodeId ?? ""} onChange={(e) => setEditing({ ...editing, episodeId: e.target.value || undefined })}><option value="">بدون قسمت</option>{data.episodes.filter((episode) => episode.titleId === editing.titleId).map((episode) => <option key={episode.id} value={episode.id}>{toFa(episode.number)}. {episode.name}</option>)}</Select></Field><Field label="مسیر / نام اصلی" className="span-2"><input dir="ltr" readOnly value={editing.path} /></Field><div className="modal-actions span-2"><button type="button" className="button ghost" onClick={() => setEditing(undefined)}>انصراف</button><button className="button primary"><Check size={16} /> ذخیره</button></div></form>}</Modal>
    <Modal open={playlistOpen} onClose={() => { setPlaylistOpen(false); setMenu(undefined); }} title="پلی‌لیست‌ها"><div className="playlist-manager"><form onSubmit={async (e) => { e.preventDefault(); if (!playlistName.trim()) return; await localDb.playlists.put({ id: uid(), name: playlistName.trim(), videoIds: menu ? [menu.id] : [], createdAt: Date.now() }); setPlaylistName(""); }}><input value={playlistName} onChange={(e) => setPlaylistName(e.target.value)} placeholder="نام پلی‌لیست تازه" /><button className="button primary"><Plus size={16} /> ساخت</button></form>{data.playlists.map((playlist) => <div key={playlist.id}><button className="playlist-select" onClick={() => { setSelectedPlaylist(playlist); setPlaylistOpen(false); }}><ListPlus size={17} /><span><b>{playlist.name}</b><small>{toFa(playlist.videoIds.length)} ویدیو</small></span></button>{menu && !playlist.videoIds.includes(menu.id) && <button className="button secondary small" onClick={() => void localDb.playlists.update(playlist.id, { videoIds: [...playlist.videoIds, menu.id] })}>افزودن فایل</button>}<button className="icon-button danger" onClick={() => void localDb.playlists.delete(playlist.id)}><Trash2 size={15} /></button></div>)}</div></Modal>
  </motion.div>;
}
