import type { Metadata, Viewport } from "next";
import { SiteHeader } from "@/components/site-header";
import { Providers } from "@/components/providers";
import { themeScript } from "@/components/theme-toggle";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GitLearningWithSJ: learn Git by watching it move", template: "%s | GitLearningWithSJ" },
  description: "Learn Git, GitHub and other version control systems through live, animated commit graphs. Free, with no sign up.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0d1317" }, { color: "#f3f6f5" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only z-50 rounded-md bg-train px-4 py-2 font-bold text-on-train focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
        <Providers>
          <SiteHeader />
          <main id="main" className="flex-1">{children}</main>
        </Providers>
        <footer className="mt-24 border-t">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-ink-3 sm:px-8">
            <p>Built from the notes of Sahastrajeet Hardaha. Your progress stays in this browser.</p>
            <a href="https://github.com/sahastraWin/GitLearningWithSJ" className="font-semibold text-ink underline underline-offset-4">GitLearningWithSJ on GitHub</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
