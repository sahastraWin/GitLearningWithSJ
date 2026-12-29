"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { EPOCH, YOU, blobId, makeCommit, treeId } from "@/lib/git/engine";
import { cn } from "@/lib/utils";
import { Panel } from "./frame";

function Hash({ id, big }: { id: string; big?: boolean }) {
  return (
    <span className={cn("relative inline-grid overflow-hidden font-mono", big ? "text-sm sm:text-base" : "text-[13px]")}>
      <AnimatePresence initial={false}>
        <motion.span key={id} className="col-start-1 row-start-1 break-all" initial={{ opacity: 0, y: 12, backgroundColor: "var(--train)" }} animate={{ opacity: 1, y: 0, backgroundColor: "rgba(255,210,31,0)" }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25, backgroundColor: { duration: 1.1 } }}>
          {big ? id : id.slice(0, 7)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Card({ kind, tone, dim, children }: { kind: string; tone: string; dim: boolean; children: React.ReactNode }) {
  return (
    <motion.div animate={{ opacity: dim ? 0.35 : 1 }} className="rounded-lg bg-inset/60 p-3 ring-1 ring-border">
      <span className={cn("mb-2 inline-block rounded px-1.5 py-0.5 text-xs font-bold text-on-line", tone)}>{kind}</span>
      {children}
    </motion.div>
  );
}

export function Objects({ step }: { step: number }) {
  const [text, setText] = useState("# Metro");
  const f1 = { "README.md": text + "\n" };
  const f2 = { ...f1, "times.txt": "08:00 first train\n" };
  const f3 = { ...f2, "fares.txt": "Zone 1: 2.50\n" };
  const c1 = makeCommit(f1, [], "Create project", YOU, EPOCH + 60);
  const c2 = makeCommit(f2, [c1.id], "Add timetable", YOU, EPOCH + 120);
  const c3 = makeCommit(f3, [c2.id], "Add fares", YOU, EPOCH + 180);
  return (
    <Panel className="space-y-4 p-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">README.md in the first commit. Try editing it.</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} spellCheck={false} className="w-full resize-none rounded-md border border-input bg-inset px-3 py-2 font-mono text-sm" />
      </label>
      <div className="grid gap-3">
        <Card kind="blob" tone="bg-line-3" dim={step > 0 && step < 3}>
          <p><Hash id={blobId(f1["README.md"])} big /></p>
          <p className="mt-1 text-[13px] text-ink-3">sha1 of “blob {new TextEncoder().encode(f1["README.md"]).length}”, a zero byte, then the content</p>
        </Card>
        <Card kind="tree" tone="bg-line-4" dim={step === 0 || step === 2}>
          <p><Hash id={treeId(f1)} big /></p>
          <p className="mt-1 font-mono text-[13px] text-ink-2">100644 blob <Hash id={blobId(f1["README.md"])} /> README.md</p>
        </Card>
      </div>
      <motion.div animate={{ opacity: step < 2 ? 0.35 : 1 }} className="overflow-x-auto pb-1" tabIndex={0} role="group" aria-label="Three linked commits">
        <div className="flex min-w-[560px] items-stretch">
          {[c1, c2, c3].map((c, i) => (
            <div key={i} className="flex flex-1 items-center">
              {i > 0 && <svg viewBox="0 0 28 12" className="w-7 shrink-0" aria-hidden><path d="M28 6H6M11 1L5 6l6 5" fill="none" stroke="var(--line-2)" strokeWidth={2.5} /></svg>}
              <div className="flex-1 rounded-lg bg-inset/60 p-3 ring-1 ring-border">
                <span className="mb-1.5 inline-block rounded bg-line-2 px-1.5 py-0.5 text-xs font-bold text-on-line">commit</span>
                <p className="text-sm font-bold">{c.message}</p>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-[13px] text-ink-3">
                  <dt>id</dt><dd className="font-semibold text-ink"><Hash id={c.id} /></dd>
                  <dt>tree</dt><dd><Hash id={c.tree} /></dd>
                  <dt>parent</dt><dd>{c.parents[0] ? <Hash id={c.parents[0]} /> : "none"}</dd>
                </dl>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </Panel>
  );
}
