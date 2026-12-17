"use client";
import { Select } from "./select";

import { useEffect, useState } from "react";
import { ImagePlus, Trash2, CalendarClock } from "lucide-react";
import type { AppSettings, MediaType, TitleItem } from "@/lib/types";
import { localDb } from "@/lib/db";
import { syncWeeklyNotification } from "@/lib/native";
import { uid } from "@/lib/utils";
import { Field, Modal } from "./ui";
import CoverCropper from "./cover-cropper";

const emptyTitle = (): TitleItem => ({
  id: uid(), name: "", originalName: "", type: "series", genres: [], description: "", caution: "",
  status: "planned", broadcast: "unknown", accent: "#809b74", favorite: false,
  weekly: { enabled: false, weekday: 0, time: "20:00", leadMinutes: 15 }, createdAt: Date.now(), updatedAt: Date.now(),
});
const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const accents = ["#809b74", "#7696b7", "#b66a50", "#7869a9", "#b49a57", "#5b9da0"];

export default function TitleEditor({ open, title, settings, onClose, onSaved }: { open: boolean; title?: TitleItem; settings: AppSettings; onClose: () => void; onSaved: (title: TitleItem) => void }) {
  const [form, setForm] = useState<TitleItem>(emptyTitle);
  const [genreText, setGenreText] = useState("");
  const [cropFile, setCropFile] = useState<File>();
  const [coverUrl, setCoverUrl] = useState<string>();
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setForm(title ? { ...title, weekly: { ...title.weekly } } : emptyTitle());
    setGenreText(title?.genres.join("، ") ?? "");
  }, [open, title]);
  useEffect(() => {
    if (!form.cover) { setCoverUrl(undefined); return; }
    const url = URL.createObjectURL(form.cover);
    setCoverUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [form.cover]);
  const update = <K extends keyof TitleItem>(key: K, value: TitleItem[K]) => setForm((old) => ({ ...old, [key]: value }));
  const save = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    const saved: TitleItem = { ...form, name: form.name.trim(), genres: genreText.split(/[،,]/).map((g) => g.trim()).filter(Boolean), updatedAt: Date.now() };
    try {
      await localDb.titles.put(saved);
      if (saved.type === "movie") {
        const existing = await localDb.episodes.where("titleId").equals(saved.id).first();
        if (!existing) await localDb.episodes.put({ id: uid(), titleId: saved.id, number: 1, name: saved.name, durationSec: 0, watchedSec: 0, status: saved.status === "completed" ? "watched" : "unwatched", notes: "" });
      }
      await syncWeeklyNotification(saved, settings);
      onSaved(saved);
      onClose();
    } finally { setSaving(false); }
  };
  return (
    <>
      <Modal open={open && !cropFile} onClose={onClose} title={title ? "ویرایش عنوان" : "عنوان تازه بسازید"} eyebrow="کتابخانه‌ی شخصی" wide>
        <form className="editor-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="title-editor-grid">
            <div className="cover-editor">
              <div className="cover-preview" style={{ background: `linear-gradient(145deg, ${form.accent}66, #151515)` }}>{coverUrl ? <img src={coverUrl} alt="پیش‌نمایش کاور" /> : <ImagePlus size={30} />}</div>
              <label className="button secondary file-button"><ImagePlus size={17} />{form.cover ? "تغییر و برش کاور" : "آپلود و برش کاور"}<input type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) setCropFile(file); e.target.value = ""; }} /></label>
              {form.cover && <button type="button" className="button ghost danger" onClick={() => update("cover", undefined)}><Trash2 size={16} /> حذف کاور</button>}
              <div className="accent-picker">{accents.map((color) => <button type="button" key={color} className={form.accent === color ? "selected" : ""} style={{ background: color }} onClick={() => update("accent", color)} aria-label={`رنگ ${color}`} />)}</div>
            </div>
            <div className="form-grid">
              <Field label="نام فارسی *" className="span-2"><input autoFocus required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="مثلاً فریرن؛ فراتر از پایان سفر" /></Field>
              <Field label="نام اصلی"><input dir="ltr" value={form.originalName ?? ""} onChange={(e) => update("originalName", e.target.value)} placeholder="Original title" /></Field>
              <Field label="سال"><input type="number" min="1888" max="2100" value={form.year ?? ""} onChange={(e) => update("year", e.target.value ? Number(e.target.value) : undefined)} /></Field>
              <Field label="نوع"><Select value={form.type} onChange={(e) => update("type", e.target.value as MediaType)}><option value="series">سریال</option><option value="anime">انیمه</option><option value="movie">فیلم</option></Select></Field>
              <Field label="وضعیت تماشا"><Select value={form.status} onChange={(e) => update("status", e.target.value as TitleItem["status"])}><option value="planned">می‌خواهم ببینم</option><option value="watching">در حال تماشا</option><option value="completed">تمام شده</option><option value="paused">متوقف موقت</option><option value="dropped">رها شده</option></Select></Field>
              <Field label="ژانرها" hint="با ویرگول جدا کنید" className="span-2"><input value={genreText} onChange={(e) => setGenreText(e.target.value)} placeholder="درام، معمایی، علمی‌تخیلی" /></Field>
              <Field label="توضیحات" className="span-2"><textarea rows={3} value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="خلاصه، نسخه‌ی موردنظر یا هر چیزی که بعداً لازم دارید..." /></Field>
              <Field label="احتیاط و هشدار محتوا" className="span-2"><textarea rows={2} value={form.caution} onChange={(e) => update("caution", e.target.value)} placeholder="خشونت، فضای سنگین، مناسب بودن برای تماشای خانوادگی..." /></Field>
            </div>
          </div>
          <div className="airing-editor">
            <div className="airing-heading"><CalendarClock size={21} /><div><h3>زمان‌بندی پخش</h3><p>برای عنوان در حال پخش، یادآور تکرارشونده روی دستگاه تنظیم می‌شود.</p></div></div>
            <div className="form-grid airing-fields">
              <Field label="وضعیت پخش"><Select value={form.broadcast} onChange={(e) => update("broadcast", e.target.value as TitleItem["broadcast"])}><option value="unknown">نامشخص</option><option value="airing">در حال پخش</option><option value="completed">پایان پخش</option><option value="hiatus">توقف پخش</option></Select></Field>
              <Field label="روز هفته"><Select disabled={!form.weekly.enabled} value={form.weekly.weekday} onChange={(e) => update("weekly", { ...form.weekly, weekday: Number(e.target.value) })}>{weekdays.map((day, i) => <option key={day} value={i}>{day}</option>)}</Select></Field>
              <Field label="ساعت پخش"><input disabled={!form.weekly.enabled} type="time" value={form.weekly.time} onChange={(e) => update("weekly", { ...form.weekly, time: e.target.value })} /></Field>
              <label className="switch-row"><span><b>یادآور قسمت تازه</b><small>اعلان محلی، بدون اینترنت</small></span><input type="checkbox" checked={form.weekly.enabled} onChange={(e) => update("weekly", { ...form.weekly, enabled: e.target.checked })} /><i /></label>
            </div>
          </div>
          <div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>انصراف</button><button className="button primary" disabled={saving || !form.name.trim()}>{saving ? "در حال ذخیره..." : title ? "ذخیره تغییرات" : "ساخت عنوان"}</button></div>
        </form>
      </Modal>
      {cropFile && <CoverCropper file={cropFile} onCancel={() => setCropFile(undefined)} onSave={(blob) => { update("cover", blob); setCropFile(undefined); }} />}
    </>
  );
}
