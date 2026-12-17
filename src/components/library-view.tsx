"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowDownUp, BookOpen, Grid2X2, Heart, List, Plus, SlidersHorizontal, Star } from "lucide-react";
import { localDb } from "@/lib/db";
import type { TitleItem } from "@/lib/types";
import { titleProgress, toFa } from "@/lib/utils";
import { Cover, EmptyState, ProgressBar, SearchField } from "./ui";

const watchLabels = { planned: "می‌خواهم ببینم", watching: "در حال تماشا", completed: "تمام شده", paused: "متوقف", dropped: "رها شده" };

export default function LibraryView({ onOpen, onAdd }: { onOpen: (id: string) => void; onAdd: () => void }) {
  const data = useLiveQuery(async () => ({ titles: await localDb.titles.toArray(), episodes: await localDb.episodes.toArray() }), [], { titles: [], episodes: [] });
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [rating, setRating] = useState("all");
  const [sort, setSort] = useState("updated");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return data.titles.filter((title) => {
      if (type !== "all" && title.type !== type) return false;
      if (status === "favorite" ? !title.favorite : status !== "all" && title.status !== status) return false;
      if (rating === "rated" && title.rating === undefined) return false;
      if (rating === "high" && (title.rating ?? 0) < 8) return false;
      if (rating === "unrated" && title.rating !== undefined) return false;
      return !normalized || `${title.name} ${title.originalName ?? ""} ${title.genres.join(" ")}`.toLocaleLowerCase("fa").includes(normalized);
    }).sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "fa");
      if (sort === "rating") return (b.rating ?? -1) - (a.rating ?? -1);
      if (sort === "year") return (b.year ?? 0) - (a.year ?? 0);
      if (sort === "progress") return titleProgress(b, data.episodes).percent - titleProgress(a, data.episodes).percent;
      return b.updatedAt - a.updatedAt;
    });
  }, [data, query, type, status, rating, sort]);
  const reset = () => { setQuery(""); setType("all"); setStatus("all"); setRating("all"); };
  return (
    <motion.div className="library-view page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <header className="page-heading"><div><span className="eyebrow">مرجع واحد تماشای تو</span><h1>کتابخانه</h1><p>{toFa(data.titles.length)} عنوان، همه‌ی نمره‌ها و پیشرفت‌ها در یک جای امن و آفلاین.</p></div><button className="button primary" onClick={onAdd}><Plus size={18} /> عنوان تازه</button></header>
      <section className="library-toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="نام، نام اصلی یا ژانر..." />
        <div className="filter-row"><select value={type} onChange={(e) => setType(e.target.value)} aria-label="نوع"><option value="all">همه‌ی انواع</option><option value="series">سریال</option><option value="anime">انیمه</option><option value="movie">فیلم</option></select><select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="وضعیت"><option value="all">هر وضعیتی</option><option value="watching">در حال تماشا</option><option value="planned">می‌خواهم ببینم</option><option value="completed">تمام شده</option><option value="paused">متوقف</option><option value="dropped">رها شده</option><option value="favorite">علاقه‌مندی‌ها</option></select><select value={rating} onChange={(e) => setRating(e.target.value)} aria-label="نمره"><option value="all">همه‌ی نمره‌ها</option><option value="rated">نمره‌دار</option><option value="high">۸ به بالا</option><option value="unrated">بدون نمره</option></select><label className="sort-select"><ArrowDownUp size={15} /><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="مرتب‌سازی"><option value="updated">آخرین تغییر</option><option value="name">نام</option><option value="rating">بیشترین نمره</option><option value="year">جدیدترین</option><option value="progress">پیشرفت</option></select></label><div className="layout-toggle"><button className={layout === "grid" ? "active" : ""} onClick={() => setLayout("grid")} aria-label="نمای شبکه‌ای"><Grid2X2 size={17} /></button><button className={layout === "list" ? "active" : ""} onClick={() => setLayout("list")} aria-label="نمای فهرستی"><List size={18} /></button></div></div>
      </section>
      <div className="results-meta"><span><SlidersHorizontal size={14} /> {toFa(filtered.length)} نتیجه</span>{(query || type !== "all" || status !== "all" || rating !== "all") && <button onClick={reset}>پاک کردن فیلترها</button>}</div>
      <motion.div layout className={`title-grid ${layout === "list" ? "list-layout" : ""}`}>
        <AnimatePresence mode="popLayout">{filtered.map((title: TitleItem, index) => {
          const progress = titleProgress(title, data.episodes);
          return <motion.article layout key={title.id} className="title-card" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ delay: Math.min(index * 0.035, 0.25), duration: 0.35 }}>
            <button className="title-card-click" onClick={() => onOpen(title.id)} aria-label={`باز کردن ${title.name}`}><Cover title={title} /><div className="title-card-overlay"><span>{title.type === "movie" ? "فیلم" : title.type === "anime" ? "انیمه" : "سریال"}</span>{title.rating !== undefined && <b><Star size={13} fill="currentColor" />{toFa(title.rating)}</b>}</div></button>
            <button className={`favorite-button ${title.favorite ? "active" : ""}`} onClick={() => void localDb.titles.update(title.id, { favorite: !title.favorite })} aria-label="علاقه‌مندی"><Heart size={17} fill={title.favorite ? "currentColor" : "none"} /></button>
            <div className="title-card-body"><div><h2>{title.name}</h2><p>{title.year ? toFa(title.year) : "بدون سال"} · {watchLabels[title.status]}</p></div><ProgressBar value={progress.percent} /><footer><span>{title.type === "movie" ? progress.percent === 100 ? "دیده شده" : "تماشا نشده" : `${toFa(progress.watched)} از ${toFa(progress.total)} قسمت`}</span><b>{toFa(progress.percent)}٪</b></footer></div>
          </motion.article>;
        })}</AnimatePresence>
      </motion.div>
      {!filtered.length && <EmptyState icon={<BookOpen size={28} />} title={data.titles.length ? "چیزی با این فیلترها پیدا نشد" : "کتابخانه‌ات هنوز خالی است"} description={data.titles.length ? "عبارت جست‌وجو یا فیلترها را تغییر بده؛ هیچ داده‌ای حذف نشده است." : "اولین فیلم یا سریال را بساز و فصل‌ها، نمره و کاورش را اضافه کن."} action={data.titles.length ? "پاک کردن فیلترها" : "ساخت اولین عنوان"} onAction={data.titles.length ? reset : onAdd} />}
    </motion.div>
  );
}
