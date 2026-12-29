"use client";
import { motion } from "motion/react";
import { Check, Laptop, Rocket, Server, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Panel } from "./frame";

const GATES = [
  { id: "pre-commit", does: "lint staged files", zone: 0 },
  { id: "commit-msg", does: "check the message", zone: 0 },
  { id: "pre-push", does: "run quick tests", zone: 0 },
  { id: "test", does: "lint and unit tests", zone: 1 },
  { id: "build", does: "make the artifact", zone: 1 },
  { id: "deploy", does: "release to users", zone: 1 },
];
const ZONES = [{ name: "Your machine", Icon: Laptop }, { name: "Runner on the server", Icon: Server }];

export function Pipeline({ step }: { step: number }) {
  return <Run key={step} step={step} />;
}

function Run({ step }: { step: number }) {
  const [broken, setBroken] = useState(step === 2);
  const [at, setAt] = useState(0);
  const stopAt = broken ? 3 : GATES.length;
  const limit = step === 0 ? 3 : stopAt;
  useEffect(() => {
    if (at >= limit) return;
    const t = setTimeout(() => setAt((x) => x + 1), 850);
    return () => clearTimeout(t);
  }, [at, limit]);
  const send = (b: boolean) => {
    setBroken(b);
    setAt(0);
  };
  const failed = broken && at === 3;
  const message = failed ? "Stopped at test. Users never saw the bug." : at === GATES.length ? "Deployed. Every gate was green." : step === 0 && at === 3 ? "Local hooks passed. Ready to push." : `Running ${GATES[Math.min(at, 5)].id}…`;
  return (
    <Panel>
      {ZONES.map((z, zi) => (
        <section key={z.name} className={cn("p-4", zi && "border-t bg-inset/50")} aria-label={z.name}>
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold"><z.Icon className="size-4" aria-hidden />{z.name}</h3>
          <ol className="relative grid grid-cols-3">
            {GATES.map((g, i) => ({ g, i })).filter(({ g }) => g.zone === zi).map(({ g, i }) => {
              const bad = failed && i === 3;
              const done = i < at;
              return (
                <li key={g.id} className="relative flex flex-col items-center px-1 text-center">
                  {i % 3 > 0 && (
                    <span className="absolute top-5 right-1/2 h-1.5 w-full bg-input" aria-hidden>
                      <motion.span className="block h-full origin-left bg-line-3" initial={false} animate={{ scaleX: at >= i && at > 0 ? 1 : 0 }} transition={{ duration: 0.4 }} />
                    </span>
                  )}
                  <motion.span animate={{ scale: at === i && !bad ? 1.12 : 1 }} className={cn("z-10 grid size-11 place-items-center rounded-full border-[5px] bg-card transition-colors", bad ? "border-line-1 text-line-1" : done ? "border-line-3 text-line-3" : at === i ? "border-train" : "border-input")}>
                    {bad ? <X className="size-5" /> : done ? (g.id === "deploy" ? <Rocket className="size-5" /> : <Check className="size-5" />) : null}
                  </motion.span>
                  <code className="mt-2 text-[13px] font-semibold">{g.id}</code>
                  <span className="text-[13px] leading-tight text-ink-3">{g.does}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <div className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-t p-4">
        <p className="font-bold" aria-live="polite">{message}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => send(false)}>Send a good commit</Button>
          <Button size="sm" variant="outline" onClick={() => send(true)} disabled={step === 0}>Send a broken commit</Button>
        </div>
      </div>
    </Panel>
  );
}
