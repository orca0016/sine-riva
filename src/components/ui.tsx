"use client";

import { AnimatePresence, motion } from "motion/react";
import { X, Star, Search, ArrowLeft } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import type { TitleItem } from "@/lib/types";
import { clamp, toFa } from "@/lib/utils";

export function Cover({ title, className = "", priority = false }: { title: TitleItem; className?: string; priority?: boolean }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!title.cover) { setUrl(undefined); return; }
    const objectUrl = URL.createObjectURL(title.cover);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [title.cover]);
  return (
    <div className={`cover ${className}`} style={{ "--accent": title.accent, background: `linear-gradient(145deg, ${title.accent}55, #111 72%)` } as React.CSSProperties}>
      {url ? <img src={url} alt={`کاور ${title.name}`} style={{ objectPosition: title.coverPosition ?? "50% 50%" }} loading={priority ? "eager" : "lazy"} /> : (
        <div className="cover-fallback" aria-label={`بدون کاور، ${title.name}`}>
          <span className="cover-orbit" /><span className="cover-monogram">{title.name.trim().slice(0, 1)}</span>
          <small>{title.originalName || title.type}</small>
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, eyebrow, children, wide = false, full = false }: { open: boolean; onClose: () => void; title: string; eyebrow?: string; children: ReactNode; wide?: boolean; full?: boolean }) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const listener = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", listener);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", listener); document.body.style.overflow = previous; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
          <motion.section role="dialog" aria-modal="true" aria-labelledby={titleId} className={`modal ${wide ? "modal-wide" : ""} ${full ? "modal-full" : ""}`} initial={{ opacity: 0, y: 36, scale: 0.975 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.985 }} transition={{ type: "spring", stiffness: 360, damping: 32 }}>
            <header className="modal-head"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2 id={titleId}>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="بستن"><X size={20} /></button></header>
            <div className="modal-body">{children}</div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function RatingInput({ value, onChange, compact = false }: { value?: number; onChange: (value?: number) => void; compact?: boolean }) {
  return (
    <div className={`rating-input ${compact ? "compact" : ""}`} aria-label={`امتیاز ${value ?? 0} از ۱۰`}>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((rating) => <button key={rating} type="button" onClick={() => onChange(value === rating ? undefined : rating)} className={(value ?? 0) >= rating ? "active" : ""} aria-label={`${rating} از ۱۰`}><Star size={compact ? 13 : 17} fill="currentColor" /></button>)}
      <span>{value ? toFa(value) : "—"}</span>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder = "جست‌وجو..." }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="search-field"><Search size={18} /><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />{value && <button onClick={() => onChange("")} aria-label="پاک کردن"><X size={15} /></button>}</label>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const safe = clamp(value, 0, 100);
  return <div className="progress-wrap">{label && <div className="progress-label"><span>{label}</span><b>{toFa(Math.round(safe))}٪</b></div>}<div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${safe}%` }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }} /></div></div>;
}

export function ProgressRing({ value, size = 46, children }: { value: number; size?: number; children?: ReactNode }) {
  const r = 18;
  const circumference = 2 * Math.PI * r;
  return <div className="progress-ring" style={{ width: size, height: size }}><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r={r} className="ring-bg" /><motion.circle cx="22" cy="22" r={r} className="ring-value" strokeDasharray={circumference} initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset: circumference * (1 - clamp(value, 0, 100) / 100) }} /></svg><div>{children ?? `${toFa(Math.round(value))}٪`}</div></div>;
}

export function EmptyState({ icon, title, description, action, onAction }: { icon: ReactNode; title: string; description: string; action?: string; onAction?: () => void }) {
  return <motion.div className="empty-state" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{description}</p>{action && <button className="button secondary" onClick={onAction}>{action}<ArrowLeft size={17} /></button>}</motion.div>;
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
