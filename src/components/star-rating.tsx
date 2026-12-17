"use client";

import { Star } from "lucide-react";
import { toFa } from "@/lib/utils";

export default function RatingScale({ value, onChange, label = "امتیاز من" }: { value?: number; onChange: (value?: number) => void; label?: string }) {
  return <div className="rating-scale"><div className="rating-scale-head"><span>{label}</span><strong>{value ? `${toFa(value)} / ۱۰` : "هنوز نمره‌ای ندارید"}</strong></div><input aria-label={label} type="range" min="0" max="10" step="0.5" value={value ?? 0} onChange={(e) => onChange(Number(e.target.value) || undefined)} style={{ "--rating": `${(value ?? 0) * 10}%` } as React.CSSProperties} /><div className="rating-ticks">{[0, 2, 4, 6, 8, 10].map((n) => <span key={n}>{toFa(n)}</span>)}</div><div className="rating-scale-foot"><span><Star size={14} /> با گام نیم‌نمره</span>{value !== undefined && <button onClick={() => onChange(undefined)}>پاک کردن نمره</button>}</div></div>;
}
