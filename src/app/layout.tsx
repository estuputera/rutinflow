import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppDataProvider } from "@/context/AppDataContext";
import { EnhancementsProvider } from "@/context/EnhancementsContext";
import { FocusTimerProvider } from "@/context/FocusTimerContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "RutinFlow — Manajemen Waktu, Goals, Tugas & Habit",
  description:
    "Aplikasi web pribadi manajemen waktu, tugas kerjaan & kuliah, goals, habit tracker, dan laporan bulanan terintegrasi.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RutinFlow",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#2563EB",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('rutinflow_theme_v1');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen antialiased">
        <AppDataProvider>
          <EnhancementsProvider>
            <FocusTimerProvider>
              <AppShell>{children}</AppShell>
            </FocusTimerProvider>
          </EnhancementsProvider>
        </AppDataProvider>
      </body>
    </html>
  );
}
