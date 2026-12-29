"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PHRASEBOOK, SYSTEMS, type SystemId } from "@/content/systems";
import { cn } from "@/lib/utils";

const FACTS = [["Revision ID", "revision"], ["Working offline", "offline"], ["A branch is", "branch"], ["Large binaries", "binaries"], ["Choose it when", "pickWhen"]] as const;
const XS = [110, 320, 530];

export function Compare() {
  const [id, setId] = useState<SystemId>("git");
  const [saved, setSaved] = useState(0);
  const [shared, setShared] = useState(0);
  const [online, setOnline] = useState(true);
  const sys = SYSTEMS.find((s) => s.id === id)!;
  const central = sys.model === "Centralised";
  const color = `var(--line-${sys.line})`;
  const say = (want: string) => PHRASEBOOK.find((p) => p.want === want)!.cmds[id];
  const pick = (v: string) => {
    if (!v) return;
    setId(v as SystemId);
    setSaved(0);
    setShared(0);
    setOnline(true);
  };
  const blocked = central && !online;
  const caption = blocked ? "The server is unreachable, so there is nowhere to record a change."
    : central ? (shared ? `${say("Record a change")} went straight to the server. Everyone can update to it.` : "Your computer has files. The server has the history.")
    : saved > shared ? `${say("Record a change")} worked ${online ? "locally" : "with no network"}. ${saved - shared} waiting to be shared.`
    : shared ? "Shared. Every machine now holds the same full history." : "Every machine has the full history from the start.";
  const dots = (n: number, x: number, y: number, key: string) => (
    <motion.g key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.line x1={x - 48} y1={y} y2={y} initial={false} animate={{ x2: x - 48 + (n - 1) * 24 }} stroke={color} strokeWidth={6} strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => <motion.circle key={i} cx={x - 48 + i * 24} cy={y} r={8} fill="var(--platform)" stroke={color} strokeWidth={4} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 240, damping: 18 }} />)}
    </motion.g>
  );
  return (
    <>
      <ToggleGroup type="single" value={id} onValueChange={pick} aria-label="Version control system" className="flex-wrap gap-1 rounded-lg bg-inset p-1">
        {SYSTEMS.map((s) => <ToggleGroupItem key={s.id} value={s.id} className="h-11 rounded-md! px-4 text-base font-semibold data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{s.name}</ToggleGroupItem>)}
      </ToggleGroup>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
        <div className="overflow-hidden rounded-xl bg-card shadow-lift ring-1 ring-border">
          <svg viewBox="0 0 640 350" className="block h-auto w-full" role="img" aria-label={`${sys.name}: ${caption}`}>
            {XS.map((x) => <motion.path key={x} d={`M${x} 240V170H320V110`} fill="none" strokeWidth={5} strokeLinejoin="round" animate={{ stroke: online ? color : "var(--rail-strong)", opacity: online ? 1 : 0.5 }} />)}
            {!online && <g><rect x={262} y={150} width={116} height={30} rx={5} fill="var(--line-1)" /><text x={320} y={170} textAnchor="middle" fill="var(--on-line)" className="text-[14px] font-bold">no network</text></g>}
            <rect x={220} y={24} width={200} height={92} rx={10} fill="var(--platform)" stroke="var(--rail-strong)" strokeWidth={2} />
            <text x={320} y={50} textAnchor="middle" className="fill-ink text-[15px] font-bold">Server</text>
            {["Asha", "You", "Ravi"].map((n, i) => (
              <g key={n}>
                <rect x={XS[i] - 88} y={232} width={176} height={92} rx={10} fill="var(--platform)" stroke={i === 1 ? "var(--ink)" : "var(--rail-strong)"} strokeWidth={2} />
                <text x={XS[i]} y={258} textAnchor="middle" className="fill-ink text-[15px] font-bold">{n}</text>
              </g>
            ))}
            <AnimatePresence>
              {dots(3 + shared, 320, 86, `srv-${id}`)}
              {!central && XS.map((x, i) => dots(3 + (i === 1 ? saved : shared), x, 292, `dev-${id}-${i}`))}
            </AnimatePresence>
            {central && XS.map((x) => <text key={x} x={x} y={296} textAnchor="middle" className="fill-ink-3 text-[14px]">working files</text>)}
          </svg>
          <div className="border-t p-4">
            <p className="min-h-12 font-semibold" aria-live="polite">{caption}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="outline" className="h-11 font-mono text-[13px]" disabled={blocked || (central ? shared : saved) >= 2} onClick={() => { setSaved(saved + 1); if (central) setShared(shared + 1); }}>{say("Record a change")}</Button>
              {!central && <Button variant="outline" className="h-11 font-mono text-[13px]" disabled={!online || saved === shared} onClick={() => setShared(saved)}>{say("Share it")}</Button>}
              <Button variant="outline" className="h-11" aria-pressed={!online} onClick={() => setOnline(!online)}>{online ? "Cut the network" : "Reconnect"}</Button>
            </div>
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <h2 className="text-3xl font-extrabold tracking-tight">{sys.name}</h2>
            <p className="mt-1 text-sm text-ink-3">{sys.model}, first released in {sys.since}</p>
            <p className="mt-3 text-lg text-ink-2">{sys.pitch}</p>
            <dl className="mt-5">{FACTS.map(([label, key]) => <div key={key} className="border-t py-2.5"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="font-semibold">{sys[key]}</dd></div>)}</dl>
          </motion.div>
        </AnimatePresence>
      </div>

      <section className="mt-20" aria-labelledby="phrases">
        <h2 id="phrases" className="text-3xl font-extrabold tracking-tight">Phrasebook</h2>
        <p className="mt-2 text-ink-2">The same intention in five systems.</p>
        <div className="mt-5 overflow-x-auto rounded-xl bg-card shadow-lift ring-1 ring-border" tabIndex={0} role="group" aria-label="Command translations">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead><tr className="border-b">{["You want to", ...SYSTEMS.map((s) => s.name)].map((h, i) => <th key={h} scope="col" className={cn("px-4 py-3 font-bold", i > 0 && SYSTEMS[i - 1].id === id && "bg-inset")}>{h}</th>)}</tr></thead>
            <tbody>
              {PHRASEBOOK.map((p) => (
                <tr key={p.want} className="border-b last:border-0">
                  <th scope="row" className="px-4 py-3 font-semibold">{p.want}</th>
                  {SYSTEMS.map((s) => <td key={s.id} className={cn("px-4 py-3 font-mono text-[13px] whitespace-nowrap transition-colors", s.id === id && "bg-inset")}>{p.cmds[s.id]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
