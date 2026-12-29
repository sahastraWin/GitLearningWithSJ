"use client";
import { Check, Copy, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RISK, SHEET, type Risk } from "@/content/commands";
import { cn } from "@/lib/utils";

const TONE: Record<Risk, string> = { safe: "", rewrites: "bg-line-4 text-on-line", destroys: "bg-line-1 text-on-line" };

export function Cheatsheet() {
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = SHEET.map((g) => ({ ...g, items: g.items.filter((i) => words.every((w) => `${i.cmd} ${i.does} ${g.group}`.toLowerCase().includes(w))) })).filter((g) => g.items.length);
  const copy = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(cmd);
      setTimeout(() => setCopied((c) => (c === cmd ? "" : c)), 1500);
    } catch {
      setCopied("");
    }
  };
  return (
    <>
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search commands" placeholder="Try “undo”, “stash” or “shared”" className="h-13 bg-card pl-11 text-base! placeholder:text-ink-3" />
      </div>
      <div className="mt-10 gap-x-12 lg:columns-2">
        <AnimatePresence initial={false} mode="popLayout">
          {groups.map((g) => (
            <motion.section key={g.group} exit={{ opacity: 0 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-10 break-inside-avoid">
              <h2 className="mb-2 text-xl font-bold tracking-tight">{g.group}</h2>
              <ul>
                {g.items.map((i) => (
                  <li key={i.cmd} className="flex items-start gap-2 border-t py-3">
                    <div className="min-w-0 flex-1">
                      <code className="text-sm font-semibold break-words">{i.cmd}</code>
                      {i.risk && <span className={cn("ml-2 inline-block rounded px-1.5 text-xs leading-5 font-bold", TONE[i.risk])}>{RISK[i.risk]}</span>}
                      <p className="text-[15px] text-ink-2">{i.does}{i.lesson && <>. <Link href={`/learn/${i.lesson}`} className="font-semibold text-ink underline underline-offset-4">See it move</Link></>}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="size-10" onClick={() => copy(i.cmd)} aria-label={copied === i.cmd ? "Copied" : `Copy ${i.cmd}`}>{copied === i.cmd ? <Check className="text-line-3" /> : <Copy />}</Button>
                  </li>
                ))}
              </ul>
            </motion.section>
          ))}
        </AnimatePresence>
      </div>
      {!groups.length && <p className="text-lg text-ink-2">No command matches “{q}”. Try a simpler word, such as “branch” or “undo”.</p>}
    </>
  );
}
