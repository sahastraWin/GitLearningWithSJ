"use client";
import { AnimatePresence, motion } from "motion/react";
import { Bug, Check, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Panel } from "./frame";

const N = 16;

export function Bisect({ step }: { step: number }) {
  const [bug, setBug] = useState(10);
  const [range, setRange] = useState({ good: 0, bad: N - 1, tests: 0 });
  const [oops, setOops] = useState(false);
  const { good, bad, tests } = range;
  const found = bad - good === 1;
  const mid = found ? bad : (good + bad) >> 1;
  const broken = mid >= bug;
  const mark = (asBad: boolean) => {
    if (asBad !== broken) return setOops(true);
    setOops(false);
    setRange({ good: asBad ? good : mid, bad: asBad ? mid : bad, tests: tests + 1 });
  };
  const restart = () => {
    setBug(1 + Math.floor(Math.random() * (N - 1)));
    setRange({ good: 0, bad: N - 1, tests: 0 });
    setOops(false);
  };
  const active = step > 0;
  return (
    <Panel className="p-4">
      <p className="mb-4 text-sm text-ink-2"><strong className="text-ink">{bad - good}</strong> {bad - good === 1 ? "suspect" : "suspects"} left, <strong className="text-ink">{tests}</strong> {tests === 1 ? "test" : "tests"} run</p>
      <ol className="grid grid-cols-8 gap-y-9 pt-7 pb-2">
        {Array.from({ length: N }, (_, i) => {
          const out = i < good || i > bad || (i === good && good !== mid);
          const state = i <= good ? "good" : i >= bad ? "bad" : "unknown";
          return (
            <li key={i} className="relative grid place-items-center">
              <span className={cn("absolute top-1/2 h-1.5 w-full -translate-y-1/2 bg-input", (i === 0 || i === 8) && "left-1/2 w-1/2", (i === 7 || i === 15) && "right-1/2 w-1/2")} aria-hidden />
              <motion.span animate={{ scale: active && i === mid ? 1.2 : 1, opacity: active && out ? 0.4 : 1 }}
                className={cn("z-10 grid size-8 place-items-center rounded-full border-[5px] bg-card text-xs font-bold tabular-nums sm:size-10", state === "good" ? "border-line-3" : state === "bad" ? "border-line-1" : "border-ink-3")}>
                {i + 1}
              </motion.span>
              <span className="sr-only">{state}</span>
              {active && i === mid && <motion.span layoutId="bisect-head" transition={{ type: "spring", stiffness: 130, damping: 17 }} className="absolute -top-7 z-20 rounded-full bg-train px-2 py-0.5 font-mono text-[11px] font-bold text-on-train">HEAD</motion.span>}
            </li>
          );
        })}
      </ol>
      <div className="mt-5 min-h-44 rounded-lg bg-inset/60 p-4 ring-1 ring-border" aria-live="polite">
        {!active ? <p className="text-sm">Commit 1 works. Commit 16 is broken.</p> : found ? (
          <div>
            <p className="text-lg font-bold">Commit {bad + 1} is the first bad commit.</p>
            <p className="mt-1 mb-4 text-sm text-ink-2">Found in {tests} tests. Checking one by one could have taken {N - 2}.</p>
            <Button onClick={restart}><RotateCcw />Hide a new bug</Button>
          </div>
        ) : (
          <>
            <p className="text-[13px] text-ink-3">Checked out commit {mid + 1}. You run the app:</p>
            <AnimatePresence mode="wait">
              <motion.p key={mid} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="my-2 flex items-center gap-2 text-lg font-bold">
                {broken ? <><Bug className="text-line-1" aria-hidden />It crashes on launch.</> : <><Check className="text-line-3" aria-hidden />Everything works.</>}
              </motion.p>
            </AnimatePresence>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => mark(false)}><code>git bisect good</code></Button>
              <Button variant="outline" onClick={() => mark(true)}><code>git bisect bad</code></Button>
            </div>
            {oops && <p className="mt-2 text-sm">Look at the result again: {broken ? "it crashed, so this commit is bad." : "it worked, so this commit is good."}</p>}
          </>
        )}
      </div>
    </Panel>
  );
}
