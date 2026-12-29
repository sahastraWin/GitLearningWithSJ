"use client";
import { AnimatePresence, motion } from "motion/react";
import { Panel } from "./frame";

const spring = { type: "spring", stiffness: 140, damping: 20 } as const;
const DEVS = [{ n: "Asha", x: 110 }, { n: "You", x: 320 }, { n: "Ravi", x: 530 }];
const CHAOS = [["project.zip", 70, 70, -5], ["project_v2.zip", 300, 50, 4], ["final.zip", 440, 130, -3], ["final_v2.zip", 120, 175, 6], ["final_v2_REAL.zip", 260, 235, -4], ["final_USE_THIS.zip", 90, 310, 3], ["final_v2_REAL (1).zip", 340, 330, -6]] as const;

function History({ x, y, color, show }: { x: number; y: number; color: string; show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.g initial={{ opacity: 0, x, y: y - 14 }} animate={{ opacity: 1, x, y }} exit={{ opacity: 0 }} transition={spring}>
          <path d="M-44 0H44" stroke={color} strokeWidth={6} strokeLinecap="round" />
          {[-44, 0, 44].map((dx) => <circle key={dx} cx={dx} r={9} fill="var(--platform)" stroke={color} strokeWidth={4} />)}
        </motion.g>
      )}
    </AnimatePresence>
  );
}

function Machine({ x, y, name, note, dead, w = 168 }: { x: number; y: number; name: string; note: string; dead?: boolean; w?: number }) {
  return (
    <motion.g initial={{ opacity: 0, x, y: y + 16 }} animate={{ opacity: 1, x, y, rotate: dead ? -4 : 0 }} exit={{ opacity: 0 }} transition={spring}>
      <rect x={-w / 2} y={-52} width={w} height={104} rx={10} fill={dead ? "var(--paper)" : "var(--platform)"} stroke={dead ? "var(--line-1)" : "var(--rail-strong)"} strokeWidth={2} strokeDasharray={dead ? "7 6" : undefined} />
      <text y={-30} textAnchor="middle" className="fill-ink text-[14px] font-bold">{name}</text>
      <text y={38} textAnchor="middle" className="text-[12px]" fill={dead ? "var(--line-1)" : "var(--ink-3)"}>{note}</text>
      {dead && <path d="M-16 -16L16 16M16 -16L-16 16" stroke="var(--line-1)" strokeWidth={6} strokeLinecap="round" />}
    </motion.g>
  );
}

export function Generations({ step }: { step: number }) {
  const central = step === 2 || step === 3;
  const spread = step >= 4;
  const dead = step === 3 || step === 5;
  const captions = ["No history. Seven guesses.", "One machine, one history.", "One history, on the server.", "The only history is gone. Work stops.", "Four complete histories.", "Three complete histories remain. Work goes on."];
  return (
    <Panel className="p-2">
      <svg viewBox="0 0 640 430" className="block h-auto w-full" role="img" aria-label={captions[step]}>
        <AnimatePresence>
          {step === 0 && CHAOS.map(([name, x, y, r], i) => (
            <motion.g key={name} initial={{ opacity: 0, x, y: y - 40, rotate: 0 }} animate={{ opacity: 1, x, y, rotate: r }} exit={{ opacity: 0, scale: 0.9 }} transition={{ ...spring, delay: i * 0.09 }}>
              <rect width={name.length * 8.2 + 28} height={42} rx={6} fill="var(--inset)" stroke="var(--rail-strong)" />
              <text x={14} y={26} className="fill-ink font-mono text-[13px]">{name}</text>
            </motion.g>
          ))}
          {step === 1 && <Machine key="solo" x={320} y={200} name="Your computer" note="history beside the files" w={220} />}
          {(central || spread) && DEVS.map((d) => (
            <motion.path key={`l-${d.n}`} d={`M${d.x} 270V205H320V140`} fill="none" strokeWidth={5} strokeLinejoin="round" initial={{ pathLength: 0 }}
              animate={{ pathLength: 1, stroke: dead ? "var(--rail-strong)" : "var(--line-3)", opacity: dead ? 0.6 : 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} />
          ))}
          {(central || spread) && <Machine key="server" x={320} y={90} name="Server" note={dead ? "offline" : "shared history"} dead={dead} w={200} />}
          {(central || spread) && DEVS.map((d) => <Machine key={d.n} x={d.x} y={322} name={d.n} note={spread ? "full history" : dead ? "cannot commit" : "working files only"} />)}
        </AnimatePresence>
        <History x={320} y={200} color="var(--line-2)" show={step === 1} />
        <History x={320} y={90} color="var(--line-3)" show={(central || spread) && !dead} />
        {DEVS.map((d) => <History key={d.n} x={d.x} y={322} color="var(--line-3)" show={spread} />)}
        <text x={320} y={415} textAnchor="middle" className="fill-ink text-[15px] font-bold">{captions[step]}</text>
      </svg>
    </Panel>
  );
}
