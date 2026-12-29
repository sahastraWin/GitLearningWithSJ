import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Providers } from "@/components/providers";
import { themeScript } from "@/components/theme-toggle";
import { AUTHOR } from "@/content/site";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GitLearningWithSJ: learn Git by watching it move", template: "%s | GitLearningWithSJ" },
  description: "Learn Git, GitHub and other version control systems through live, animated commit graphs. Free, with no sign up.",
  authors: [{ name: AUTHOR.name, url: AUTHOR.url }],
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
        <SiteFooter />
      </body>
    </html>
  );
}
