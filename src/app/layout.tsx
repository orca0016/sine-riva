import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { startupGuard } from "@/lib/startup-script";

export const metadata: Metadata = {
  title: "سینه‌ریوا | مرجع تماشای من",
  description: "کتابخانه، تقویم پخش و پلیر کاملاً آفلاین فیلم و سریال",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "سینه‌ریوا" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0c0e" },
    { media: "(prefers-color-scheme: light)", color: "#f4f3ee" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="fa" dir="rtl" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: startupGuard }} /></head><body>{children}</body></html>;
}
