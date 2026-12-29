"use client";
import { Menu } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { REPO_URL } from "@/content/site";
import { cn } from "@/lib/utils";
import { GitHubIcon } from "./github-icon";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/", label: "Map", match: (p: string) => p === "/" || p.startsWith("/learn") },
  { href: "/playground", label: "Playground", match: (p: string) => p === "/playground" },
  { href: "/compare", label: "Compare", match: (p: string) => p === "/compare" },
  { href: "/cheatsheet", label: "Cheat sheet", match: (p: string) => p === "/cheatsheet" },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/92 backdrop-blur-sm">
      <div className="mx-auto flex h-15 max-w-[1320px] items-center gap-1 px-4 sm:gap-3 sm:px-8">
        <Link href="/" className="mr-auto flex min-h-11 items-center gap-2 text-[15px] sm:gap-2.5 sm:text-[17px] font-extrabold tracking-tight">
          <svg viewBox="0 0 30 22" className="shrink-0 h-5.5 w-7.5" aria-hidden>
            <path d="M3 17H27" stroke="var(--line-1)" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M9 17L19 5H27" fill="none" stroke="var(--line-2)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9" cy="17" r="4.5" fill="var(--train)" stroke="var(--ink)" strokeWidth="1.5" />
          </svg>
          GitLearningWithSJ
        </Link>
        <nav className="hidden items-center md:flex" aria-label="Main">
          {NAV.map((n) => {
            const on = n.match(path);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cn("relative flex h-15 items-center px-2.5 text-[15px] whitespace-nowrap lg:px-3.5 font-semibold transition-colors", on ? "text-ink" : "text-ink-3 hover:text-ink")}>
                {n.label}
                {on && <motion.span layoutId="nav" className="absolute inset-x-2.5 -bottom-px lg:inset-x-3.5 h-1 rounded-t-full bg-ink" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
              </Link>
            );
          })}
        </nav>
        <ThemeToggle />
        <Button asChild variant="ghost" size="icon" className="hidden size-11 md:inline-flex">
          <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Source code on GitHub" title="Source code on GitHub"><GitHubIcon className="size-5.5" /></a>
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild><Button variant="ghost" size="icon" className="size-11 md:hidden" aria-label="Open menu"><Menu /></Button></SheetTrigger>
          <SheetContent className="w-72">
            <SheetHeader><SheetTitle>Go to</SheetTitle><SheetDescription className="sr-only">Site navigation</SheetDescription></SheetHeader>
            <nav className="grid px-4" aria-label="Main, mobile">
              {NAV.map((n) => <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={cn("flex min-h-12 items-center border-b text-lg font-semibold", !n.match(path) && "text-ink-3")}>{n.label}</Link>)}
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-2.5 text-lg font-semibold text-ink-3"><GitHubIcon className="size-5" />GitHub</a>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
