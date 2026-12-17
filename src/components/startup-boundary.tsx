"use client";

import { Component, type ReactNode } from "react";

export default class StartupBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error("Cineriva startup failed", error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" dir="rtl" style={{ minHeight: "100vh", display: "grid", placeContent: "center", gap: 16, padding: 24, background: "#0b0c0e", color: "#f4f3ee", textAlign: "center" }}>
        <p>راه‌اندازی برنامه با خطا روبه‌رو شد.</p>
        <button onClick={() => location.reload()} style={{ padding: 12, borderRadius: 12, background: "#d7ff63", color: "#111" }}>تلاش دوباره</button>
      </div>
    );
  }
}