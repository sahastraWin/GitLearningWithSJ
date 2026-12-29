"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { layoutGraph } from "@/lib/git/layout";
import { short } from "@/lib/git/engine";
import type { Repo } from "@/lib/git/types";
import { cn } from "@/lib/utils";

export const lineVar = (lane: number) => `var(--line-${[2, 1, 3, 5, 4, 6][lane % 6]})`;
const spring = { type: "spring", stiffness: 170, damping: 24 } as const;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

interface Props {
  repo: Repo;
  view?: "local" | "remote";
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  highlight?: string[];
  className?: string;
  label?: string;
}

export function CommitGraph({ repo, view = "local", selected, onSelect, highlight, className, label }: Props) {
  const g = useMemo(() => layoutGraph(repo, view), [repo, view]);
  const box = useRef<HTMLDivElement>(null);

  // Keep HEAD in sight when history grows past the edge.
  useEffect(() => {
    const el = box.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const scale = el.scrollWidth / g.width;
    el.scrollTo({ left: (view === "local" ? g.headX : g.width) * scale - el.clientWidth * 0.6, behavior: "smooth" });
  }, [g, view]);

  if (!g.nodes.length)
    return (
      <p className={cn("flex min-h-28 items-center justify-center px-6 text-center text-sm text-ink-3", className)}>
        {view === "remote" ? "The server has no commits yet." : repo.initialized ? "The track is empty. Your first commit builds the first station." : "No repository here yet."}
      </p>
    );

  return (
    <div ref={box} className={cn("overflow-x-auto overflow-y-hidden", className)} tabIndex={0} role="group" aria-label={label ?? "Commit graph"}>
      <motion.svg
        viewBox={`0 0 ${g.width} ${g.height}`}
        className="mx-auto block h-auto"
        style={{ width: "100%", minWidth: g.width * 0.8, maxWidth: g.width }}
      >
        <AnimatePresence>
          {g.edges.map((e) => (
            <motion.path
              key={e.key}
              fill="none"
              strokeWidth={7}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ d: e.d, pathLength: 0, opacity: 0, stroke: lineVar(e.lane) }}
              animate={{ d: e.d, pathLength: 1, opacity: e.ghost ? 0.22 : 1, stroke: e.ghost ? "var(--ink-3)" : lineVar(e.lane) }}
              exit={{ opacity: 0 }}
              transition={{ d: spring, pathLength: { duration: 0.5, ease: [0.23, 1, 0.32, 1] }, opacity: { duration: 0.2 }, stroke: { duration: 0.3 } }}
            />
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {g.nodes.map((n) => {
            const color = n.ghost ? "var(--ink-3)" : lineVar(n.lane);
            const on = selected === n.id;
            return (
              <motion.g
                key={n.id}
                initial={{ x: n.x, y: n.y, opacity: 0, scale: 0.6 }}
                animate={{ x: n.x, y: n.y, opacity: n.ghost ? 0.5 : highlight && !highlight.includes(n.id) ? 0.35 : 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ ...spring, opacity: { duration: 0.25 }, delay: 0.05 }}
                {...(onSelect && {
                  role: "button",
                  tabIndex: 0,
                  "aria-label": `Commit ${short(n.id)}: ${n.label}${n.ghost ? " (unreachable)" : ""}`,
                  "aria-pressed": on,
                  onClick: () => onSelect(on ? null : n.id),
                  onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(on ? null : n.id)),
                  className: "cursor-pointer",
                })}
              >
                <circle r={24} fill="transparent" />
                {on && <circle r={19} fill="none" stroke="var(--ink)" strokeWidth={2} />}
                <circle r={13} fill="var(--platform)" stroke={color} strokeWidth={5} strokeDasharray={n.ghost ? "5 4" : undefined} />
                {n.merge && <circle r={5} fill={color} />}
                <g style={{ paintOrder: "stroke" }} stroke="var(--platform)" strokeWidth={5} strokeLinejoin="round" textAnchor="middle">
                  <text y={31} className="fill-ink text-[11.5px] font-semibold">{clip(n.label, 16)}</text>
                  <text y={45} className="fill-ink-3 font-mono text-[10.5px]">{short(n.id)}</text>
                </g>
              </motion.g>
            );
          })}
        </AnimatePresence>
        <AnimatePresence>
          {g.refs.map((ref) => (
            <motion.g
              key={ref.key}
              initial={{ x: ref.x, y: ref.y - 14, opacity: 0 }}
              animate={{ x: ref.x, y: ref.y, opacity: 1 }}
              exit={{ opacity: 0, y: ref.y - 10 }}
              transition={{ ...spring, stiffness: ref.kind === "head" ? 120 : 170, damping: ref.kind === "head" ? 17 : 24, opacity: { duration: 0.2 } }}
              className="pointer-events-none"
            >
              <motion.rect
                x={-ref.w / 2} y={-10} width={ref.w} height={20} rx={ref.kind === "head" ? 10 : ref.kind === "tag" ? 2 : 5}
                strokeWidth={1.75}
                animate={{
                  fill: ref.kind === "head" ? "var(--train)" : ref.kind === "branch" ? lineVar(ref.lane) : "var(--platform)",
                  stroke: ref.kind === "head" ? "var(--train)" : ref.kind === "tag" ? "var(--ink)" : lineVar(ref.lane),
                }}
                strokeDasharray={ref.kind === "remote" ? "4 3" : undefined}
              />
              {ref.kind === "tag" && <circle cx={-ref.w / 2 + 9} r={2.5} fill="var(--ink)" />}
              <text
                x={ref.kind === "tag" ? 4 : 0} y={4} textAnchor="middle" className="font-mono text-[11px] font-semibold"
                fill={ref.kind === "head" ? "var(--on-train)" : ref.kind === "branch" ? "var(--on-line)" : "var(--ink)"}
              >
                {ref.name}
              </text>
            </motion.g>
          ))}
        </AnimatePresence>
      </motion.svg>
    </div>
  );
}
