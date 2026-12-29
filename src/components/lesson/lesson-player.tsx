"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, SquareTerminal } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RepoStage } from "@/components/git/repo-stage";
import { Rich } from "@/components/rich";
import { Button } from "@/components/ui/button";
import { Bisect } from "@/components/visuals/bisect";
import { Generations } from "@/components/visuals/generations";
import { InteractiveRebase } from "@/components/visuals/interactive-rebase";
import { Objects } from "@/components/visuals/objects";
import { Pipeline } from "@/components/visuals/pipeline";
import { PullRequest } from "@/components/visuals/pull-request";
import { Strategies } from "@/components/visuals/strategies";
import { framesOf } from "@/content/lessons";
import { LINES, type Lesson, type VisualId } from "@/content/types";
import { cn } from "@/lib/utils";

const VISUALS: Record<Exclude<VisualId, "repo">, React.ComponentType<{ step: number }>> = {
  generations: Generations, objects: Objects, "interactive-rebase": InteractiveRebase, bisect: Bisect,
  "pull-request": PullRequest, strategies: Strategies, pipeline: Pipeline,
};

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (!!t.closest("input, textarea, select, [role=radiogroup], [role=group][tabindex]") || t.isContentEditable);

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const frames = useMemo(() => framesOf(lesson), [lesson]);
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  // The stage lags one beat behind, so the command is read before its effect is seen.
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = lesson.steps.length - 1;
  const s = lesson.steps[step];
  const color = `var(--line-${LINES[lesson.line].color})`;

  const go = useCallback((n: number) => setStep((cur) => Math.max(0, Math.min(last, typeof n === "number" ? n : cur))), [last]);

  useEffect(() => {
    const wait = !reduce && step === shown + 1 && lesson.steps[step].cmds ? 750 : 0;
    const t = setTimeout(() => setShown(step), wait);
    return () => clearTimeout(t);
  }, [step, shown, lesson, reduce]);

  useEffect(() => {
    if (!playing) return;
    if (step === last) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep(step + 1), 2200 + s.body.length * 45);
    return () => clearTimeout(t);
  }, [playing, step, last, s]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") go(step + 1);
      else if (e.key === "ArrowLeft") go(step - 1);
      else return;
      setPlaying(false);
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go]);

  const manual = (n: number) => {
    setPlaying(false);
    go(n);
  };
  const Visual = lesson.visual === "repo" ? null : VISUALS[lesson.visual];
  const frame = frames[shown];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:gap-8">
      <section className="max-lg:contents lg:sticky lg:top-20" aria-label="Narration">
        <div className="min-w-0">
        <ol className="mb-5 flex items-center" aria-label="Steps">
          {lesson.steps.map((x, i) => (
            <li key={i} className={cn("flex items-center", i > 0 && "flex-1")}>
              {i > 0 && <span className="h-1.5 flex-1 bg-input" aria-hidden><motion.span className="block h-full origin-left" style={{ background: color }} initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: 0.3 }} /></span>}
              <button onClick={() => manual(i)} aria-label={`Step ${i + 1}: ${x.title}`} aria-current={i === step ? "step" : undefined} className="relative -mx-px grid h-11 w-6 place-items-center">
                <span className="size-5 rounded-full border-4 bg-card transition-colors" style={{ borderColor: i <= step ? color : "var(--rail-strong)" }} />
                {i === step && <motion.span layoutId="step-train" transition={{ type: "spring", stiffness: 220, damping: 24 }} className="absolute size-6 rounded-full border-2 border-on-train bg-train" />}
              </button>
            </li>
          ))}
        </ol>

        <div className="lg:min-h-[17rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
              <h2 className="text-2xl font-bold tracking-tight">{s.title}</h2>
              <p className="mt-3 text-[17px] text-ink-2"><Rich text={s.body} /></p>
              {s.cmds && (
                <div className="mt-4 overflow-x-auto rounded-lg bg-[#10181e] px-3.5 py-3 font-mono text-[13px] leading-6 text-[#eaf0f3] ring-1 ring-border" tabIndex={0} role="group" aria-label="Commands">
                  {s.cmds.map((c, i) => (
                    <motion.div key={i} className="whitespace-pre" initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.45, delay: Math.min(i * 0.1, 0.3), ease: "linear" }}>
                      <span className="mr-2 text-[#3fcf9b] select-none">$</span>{c}
                    </motion.div>
                  ))}
                  {shown === step && frame.out && (
                    <motion.pre initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn("mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap", frame.ok ? "text-[#a9b8c3]" : "text-[#ff9aa3]")}>{frame.out}</motion.pre>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        </div>

        {/* On small screens the controls stay in reach while the stage is in view. */}
        <div className="z-20 flex items-center gap-2 max-lg:sticky max-lg:bottom-0 max-lg:order-2 max-lg:-mx-5 max-lg:border-t max-lg:bg-background max-lg:px-5 max-lg:py-3 sm:max-lg:-mx-8 sm:max-lg:px-8 lg:mt-5">
          <Button variant="outline" size="icon" className="size-11" onClick={() => manual(step - 1)} disabled={step === 0} aria-label="Previous step"><ChevronLeft /></Button>
          {step === last
            ? <Button className="h-11 flex-1" onClick={() => manual(0)}><RotateCcw />Start again</Button>
            : <Button className="h-11 flex-1" onClick={() => manual(step + 1)}>Next step<ChevronRight /></Button>}
          <Button variant="outline" size="icon" className="size-11" onClick={() => { if (step === last) go(0); setPlaying(!playing); }} aria-label={playing ? "Pause" : "Play automatically"}>{playing ? <Pause /> : <Play />}</Button>
        </div>
        <p className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-3 max-lg:order-3 lg:mt-3">
          <span className="hidden lg:inline">Arrow keys work too.</span>
          {!Visual && <Link href={`/playground?from=${lesson.slug}.${step}`} className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-ink underline underline-offset-4"><SquareTerminal className="size-4" aria-hidden />Continue from here in the playground</Link>}
        </p>
      </section>
      <section aria-label="Visual stage" className="min-w-0 max-lg:order-1">
        {Visual ? <Visual step={shown} /> : <RepoStage repo={frame.repo} fx={frame.fx} nonce={shown} />}
      </section>
    </div>
  );
}
