"use client";
import { motion } from "motion/react";
import { ArrowRight, Check, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Rich } from "@/components/rich";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/content/types";
import { useProgress } from "@/hooks/use-stored";
import { cn } from "@/lib/utils";

export function LessonExtras({ lesson, next }: { lesson: Lesson; next?: { slug: string; title: string } }) {
  const { done, complete } = useProgress();
  const [picked, setPicked] = useState<number | null>(null);
  const { quiz } = lesson;
  const right = picked === quiz.answer;
  const finished = right || done.has(lesson.slug);
  const pick = (i: number) => {
    setPicked(i);
    if (i === quiz.answer) complete(lesson.slug);
  };
  return (
    <div className="mt-16 grid gap-12 border-t pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
      <section>
        <h2 className="text-2xl font-bold tracking-tight">Remember this</h2>
        <ul className="mt-4 space-y-3 text-ink-2">
          {lesson.takeaways.map((t) => <li key={t} className="flex gap-3"><span className="mt-[7px] size-3 shrink-0 rounded-full border-[3px] border-ink" aria-hidden /><span><Rich text={t} /></span></li>)}
        </ul>
        <div className="mt-6 flex gap-3 rounded-lg bg-train/20 p-4 text-[15px]"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden /><p><Rich text={lesson.pitfall} /></p></div>
        <Accordion type="single" collapsible className="mt-6 border-t">
          <AccordionItem value="i">
            <AccordionTrigger className="text-base font-bold">Interview: {lesson.interview.q}</AccordionTrigger>
            <AccordionContent className="text-[15px] leading-relaxed text-ink-2">{lesson.interview.a}</AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>
      <section aria-labelledby="quiz">
        <h2 id="quiz" className="text-2xl font-bold tracking-tight">Check yourself</h2>
        <p className="mt-4 text-[17px]"><Rich text={quiz.q} /></p>
        <div className="mt-4 grid gap-2">
          {quiz.options.map((o, i) => {
            const chosen = picked === i;
            const good = i === quiz.answer;
            return (
              <motion.button key={o} onClick={() => pick(i)} disabled={right} animate={chosen && !good ? { x: [0, -6, 6, -3, 0] } : { x: 0 }} transition={{ duration: 0.3 }}
                className={cn("flex min-h-12 items-center justify-between gap-3 rounded-lg bg-card px-4 py-2.5 text-left ring-1 ring-input transition-colors hover:bg-inset disabled:hover:bg-card", chosen && (good ? "bg-line-3/15 ring-2 ring-line-3 disabled:hover:bg-line-3/15" : "bg-line-1/10 ring-2 ring-line-1"))}>
                <Rich text={o} />{chosen && (good ? <Check className="size-5 shrink-0 text-line-3" aria-label="Correct" /> : <X className="size-5 shrink-0 text-line-1" aria-label="Not quite" />)}
              </motion.button>
            );
          })}
        </div>
        <div className="mt-4 min-h-14 text-[15px] text-ink-2" aria-live="polite">
          {picked !== null && (right ? <p><strong className="text-ink">Correct.</strong> <Rich text={quiz.why} /></p> : <p>Not quite. Try another answer.</p>)}
        </div>
        <Button asChild variant={finished ? "default" : "outline"} className="mt-2 h-12 px-5 text-base">
          <Link href={next ? `/learn/${next.slug}` : "/playground"}>{next ? `Next: ${next.title}` : "Practise in the playground"}<ArrowRight /></Link>
        </Button>
      </section>
    </div>
  );
}
