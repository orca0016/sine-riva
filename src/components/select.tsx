"use client";

import { Children, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type SelectHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

type Option = { value: string | number; label: ReactNode; disabled: boolean };

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { children, value, disabled } = props;
  const options: Option[] = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>(child) || child.type !== "option") return [];
    return [{ value: child.props.value ?? String(child.props.children ?? ""), label: child.props.children, disabled: !!child.props.disabled }];
  });
  const selected = options.findIndex((o) => String(o.value) === String(value ?? ""));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<{ top: number; left: number; width: number; maxHeight: number }>();
  const button = useRef<HTMLButtonElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = button.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const height = Math.min(280, options.length * 40 + 12);
      const useAbove = below < Math.min(height, 150) && above > below;
      const maxHeight = Math.max(60, Math.min(280, useAbove ? above : below));
      setPosition({ left: Math.max(6, Math.min(r.left, window.innerWidth - r.width - 6)), width: r.width,
        top: useAbove ? Math.max(6, r.top - Math.min(height, maxHeight) - 5) : r.bottom + 5, maxHeight });
    };
    const outside = (e: PointerEvent) => { if (!button.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) setOpen(false); };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    document.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); document.removeEventListener("pointerdown", outside); };
  }, [open, options.length]);
  useEffect(() => { if (open) menu.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" }); }, [open, active]);
  const choose = (index: number) => {
    if (!options[index] || options[index].disabled || !native.current) return;
    native.current.value = String(options[index].value);
    native.current.dispatchEvent(new Event("change", { bubbles: true }));
    setOpen(false); button.current?.focus();
  };
  const show = () => { if (disabled) return; setActive(Math.max(0, selected)); setPosition(undefined); setOpen(true); };
  const move = (delta: number) => {
    let n = active;
    for (let i = 0; i < options.length; i++) { n = (n + delta + options.length) % options.length; if (!options[n].disabled) break; }
    setActive(n);
  };
  return <>
    <button ref={button} type="button" className={"custom-select" + (open ? " is-open" : "")} disabled={disabled}
      role="combobox" aria-label={props["aria-label"]} aria-expanded={open} aria-controls={open ? id : undefined}
      aria-activedescendant={open ? id + "-" + active : undefined} aria-haspopup="listbox"
      onClick={() => open ? setOpen(false) : show()}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!open) show(); else move(e.key === "ArrowDown" ? 1 : -1); }
        else if ((e.key === "Enter" || e.key === " ") && open) { e.preventDefault(); choose(active); }
        else if (e.key === "Tab") setOpen(false);
      }}>
      <span>{options[selected]?.label ?? ""}</span><ChevronDown size={17} aria-hidden="true" />
    </button>
    <select {...props} ref={native} hidden tabIndex={-1} aria-hidden="true" />
    {open && position && createPortal(<div ref={menu} id={id} role="listbox" className="custom-select-menu" style={position} dir="rtl">
      {options.map((option, index) => <button key={String(option.value)} id={id + "-" + index} type="button" role="option"
        aria-selected={index === selected} disabled={option.disabled} data-active={index === active}
        onPointerMove={() => setActive(index)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(index)}>
        <span>{option.label}</span>{index === selected && <Check size={16} aria-hidden="true" />}
      </button>)}
    </div>, document.body)}
  </>;
}