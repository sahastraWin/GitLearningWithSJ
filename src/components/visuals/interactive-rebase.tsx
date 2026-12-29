"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Panel } from "./frame";

type Action = "pick" | "squash" | "fixup" | "reword" | "drop";
interface Row { id: string; msg: string; action: Action }
const BASE = [["a1b2c3d", "Add login form"], ["b2c3d4e", "wip"], ["c3d4e5f", "fix typo"], ["d4e5f6a", "debug logging"], ["e5f6a7b", "Add tests"]] as const;
const PRESET: Action[][] = [
  ["pick", "pick", "pick", "pick", "pick"],
  ["pick", "squash", "fixup", "pick", "pick"],
  ["pick", "squash", "fixup", "drop", "reword"],
  ["pick", "squash", "fixup", "drop", "reword"],
];
const TONE: Record<Action, string> = { pick: "bg-line-3", squash: "bg-line-2", fixup: "bg-line-6", reword: "bg-line-5", drop: "bg-line-1" };

export function InteractiveRebase({ step }: { step: number }) {
  // Remounting per step resets the list to that step's preset.
  return <Editor key={step} preset={PRESET[step]} />;
}

function Editor({ preset }: { preset: Action[] }) {
  const [rows, setRows] = useState<Row[]>(() => BASE.map(([id, msg], i) => ({ id, msg, action: preset[i] })));
  const move = (i: number, by: number) => setRows((r) => {
    const n = [...r];
    [n[i], n[i + by]] = [n[i + by], n[i]];
    return n;
  });
  const result: { id: string; msgs: string[]; parts: number }[] = [];
  let error = "";
  for (const r of rows) {
    if (r.action === "drop") continue;
    if (r.action === "squash" || r.action === "fixup") {
      const last = result.at(-1);
      if (!last) error = `Cannot ${r.action} without a previous commit.`;
      else {
        last.parts++;
        if (r.action === "squash") last.msgs.push(r.msg);
      }
    } else result.push({ id: r.id, msgs: [r.action === "reword" ? `${r.msg} (reworded)` : r.msg], parts: 1 });
  }
  return (
    <Panel>
      <div className="border-b p-4">
        <h3 className="mb-3 font-mono text-sm font-bold">git rebase -i HEAD~5</h3>
        <ul className="space-y-1.5">
          {rows.map((r, i) => (
            <motion.li layout key={r.id} transition={{ type: "spring", stiffness: 300, damping: 30 }} className={cn("flex items-center gap-2 rounded-md bg-inset/60 p-1.5", r.action === "drop" && "text-ink-3 line-through")}>
              <span className={cn("h-8 w-1.5 shrink-0 rounded-full", TONE[r.action])} aria-hidden />
              <select aria-label={`Action for ${r.msg}`} value={r.action} onChange={(e) => setRows((x) => x.map((y) => (y.id === r.id ? { ...y, action: e.target.value as Action } : y)))}
                className="h-9 rounded-md border border-input bg-card px-1.5 font-mono text-[13px] text-ink">
                {Object.keys(TONE).map((a) => <option key={a}>{a}</option>)}
              </select>
              <code className="hidden text-[13px] text-ink-3 sm:inline">{r.id}</code>
              <span className="min-w-0 flex-1 truncate text-sm">{r.msg}</span>
              <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${r.msg} up`}><ArrowUp /></Button>
              <Button variant="ghost" size="icon" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${r.msg} down`}><ArrowDown /></Button>
            </motion.li>
          ))}
        </ul>
      </div>
      <div className="min-h-64 p-4" aria-live="polite">
        <h3 className="mb-3 text-sm font-bold">History afterwards</h3>
        {error ? <p className="rounded-md bg-line-1/12 p-3 text-sm">error: {error}</p> : (
          <ol className="relative">
            <span className="absolute top-3 bottom-6 left-[11px] w-1.5 rounded-full bg-line-2" aria-hidden />
            <AnimatePresence initial={false} mode="popLayout">
              {result.map((c) => (
                <motion.li key={c.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} className="relative flex gap-3 pb-3">
                  <span className="z-10 mt-0.5 size-7 shrink-0 rounded-full border-[5px] border-line-2 bg-card" aria-hidden />
                  <span className="pt-1 text-sm"><strong>{c.msgs[0]}</strong>{c.msgs.slice(1).map((m) => <span key={m} className="block text-ink-3">{m}</span>)}
                    {c.parts > 1 && <span className="block text-[13px] text-ink-3">{c.parts} commits combined, new hash</span>}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </Panel>
  );
}
