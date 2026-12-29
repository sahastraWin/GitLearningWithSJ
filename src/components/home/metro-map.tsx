"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LESSONS } from "@/content/lessons";
import { LINES, type LineId } from "@/content/types";
import { useProgress } from "@/hooks/use-stored";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, MotionPathPlugin);
// If a busy page load drops frames, resume from the same place instead of jumping ahead.
gsap.ticker.lagSmoothing(60, 16);

type Pt = [number, number];
const HUB: Pt = [520, 300];
const END: Pt = [1225, 300];
const TRACK: Record<LineId, Pt[]> = {
  foundations: [[70, 300], HUB],
  branching: [HUB, [700, 120], [1045, 120], END],
  remotes: [HUB, [855, 300]],
  rescue: [HUB, [700, 480], [1045, 480], END],
  teams: [[855, 300], END],
};
const STOPS: Record<LineId, { y: number; from: number; to: number }> = {
  foundations: { y: 300, from: 70, to: 415 },
  branching: { y: 120, from: 700, to: 1045 },
  remotes: { y: 300, from: 632, to: 805 },
  rescue: { y: 480, from: 700, to: 1005 },
  teams: { y: 300, from: 905, to: 1115 },
};
const d = (pts: Pt[]) => "M" + pts.map((p) => p.join(" ")).join("L");

/** Which stations carry their label above, chosen so no label sits on a diagonal. */
const UP_FIRST: Record<LineId, 0 | 1> = { foundations: 0, branching: 0, remotes: 0, rescue: 1, teams: 1 };

const STATIONS = LESSONS.map((l) => {
  const mates = LESSONS.filter((x) => x.line === l.line);
  const i = mates.indexOf(l);
  const { y, from, to } = STOPS[l.line];
  return { ...l, x: from + ((to - from) * i) / (mates.length - 1), y, up: l.line !== "foundations" && i % 2 === UP_FIRST[l.line] };
});

/** The rail a train follows from the first station to `s`. */
const routeTo = (s: (typeof STATIONS)[number]): Pt[] => {
  const pre: Pt[] = s.line === "foundations" ? [TRACK.foundations[0]] : [TRACK.foundations[0], HUB];
  if (s.line === "branching" || s.line === "rescue") pre.push(TRACK[s.line][1]);
  return [...pre, [s.x, s.y]];
};

const length = (pts: Pt[]) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const TRUNK = length(TRACK.foundations);
const LOOP = length(TRACK.branching);
const MIDDLE = length([HUB, END]);
const INTRO = 2.4;

/** When the colour reaches a point `dist` past the hub. The straight middle line runs slower, so all three meet at the end. */
const arrival = (line: LineId, dist: number) => TRUNK + (line === "remotes" || line === "teams" ? (dist / MIDDLE) * LOOP : dist);

/** Tracks and stations timed by distance, so each station appears exactly as its line gets there. autoRound would snap 0..1 offsets to whole pixels. */
function drawNetwork(root: HTMLElement) {
  const q = gsap.utils.selector(root);
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  const draw = (id: LineId, from: number, to: number) => tl.fromTo(q(`.track-${id}`), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: to - from, autoRound: false }, from);
  const pop = (el: Element, [x, y]: Pt, at: number) => tl.fromTo(el, { scale: 0.3, opacity: 0, svgOrigin: `${x} ${y}` }, { scale: 1, opacity: 1, duration: 170, ease: "back.out(1.8)" }, Math.max(0, at - 25));
  const split = arrival("teams", TRACK.teams[0][0] - HUB[0]);
  draw("foundations", 0, TRUNK);
  draw("branching", TRUNK, TRUNK + LOOP);
  draw("rescue", TRUNK, TRUNK + LOOP);
  draw("remotes", TRUNK, split);
  draw("teams", split, TRUNK + LOOP);
  q(".stop").forEach((el, i) => {
    const s = STATIONS[i];
    const at = s.line === "foundations" ? s.x - TRACK.foundations[0][0] : arrival(s.line, length(routeTo(s).slice(1)));
    pop(el, [s.x, s.y], at);
  });
  pop(q(".hub")[0], HUB, TRUNK);
  pop(q(".terminus")[0], END, TRUNK + LOOP);
  return gsap.to(tl, { progress: 1, duration: INTRO, delay: 0.1, ease: "sine.inOut" });
}

export function MetroMap() {
  const { done, ready, reset } = useProgress();
  const scope = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const next = STATIONS.find((s) => !done.has(s.slug)) ?? STATIONS[STATIONS.length - 1];
  const finished = LESSONS.every((l) => done.has(l.slug));
  const focus = STATIONS.find((s) => s.slug === hover) ?? next;

  const intro = useRef(true);

  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => void drawNetwork(scope.current!));
  }, { scope });

  useGSAP(() => {
    if (!ready) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const path = routeTo(next);
    const [x, y] = path[0];
    if (still) return void gsap.set(".train", { x: next.x, y: next.y, autoAlpha: 1 });
    // On load HEAD boards at the first station, then follows the colour to the next stop.
    const first = intro.current;
    const tl = gsap.timeline({ onStart: () => void (intro.current = false) });
    tl.fromTo(".train", { x, y, scale: first ? 0.3 : 1, autoAlpha: first ? 0 : 1, transformOrigin: "50% 50%" }, { scale: 1, autoAlpha: 1, duration: first ? 0.4 : 0.01, ease: "back.out(1.8)" }, first ? 0.2 : 0);
    if (next.x !== x || next.y !== y) tl.to(".train", { motionPath: { path: d(path) }, duration: Math.min(2.6, 0.9 + path.length * 0.5), ease: "power2.inOut" }, first ? 1.1 : 0);
  }, { scope, dependencies: [ready, next.slug], revertOnUpdate: true });

  return (
    <div ref={scope} className="mx-auto max-w-[1320px] px-5 sm:px-8">
      <div className="relative">
        <div className="pt-10 xl:absolute xl:top-0 xl:left-0 xl:max-w-[570px] xl:pt-12">
          <h1 className="text-[clamp(2.6rem,4.6vw,4rem)] leading-[1.02] font-extrabold tracking-[-0.03em]">Learn Git by watching it move</h1>
          <p className="mt-4 max-w-[46ch] text-lg text-ink-2">Branches are lines, commits are stations and HEAD is the train. Pick a stop and see what every command really does.</p>
        </div>

        <svg viewBox="0 0 1290 590" className="mt-4 hidden w-full lg:block" role="group" aria-label="Course map with five lines">
          <path d={Object.values(TRACK).map(d).join("")} fill="none" stroke="var(--inset)" strokeWidth={13} strokeLinejoin="round" />
          {(Object.keys(TRACK) as LineId[]).map((id) => (
            <path key={id} className={`map-track track-${id}`} d={d(TRACK[id])} pathLength={1} strokeDasharray="1 1" strokeDashoffset={0} fill="none" stroke={`var(--line-${LINES[id].color})`} strokeWidth={13} strokeLinejoin="round"
              opacity={hover && focus.line !== id ? 0.35 : 1} style={{ transition: "opacity 200ms" }} />
          ))}
          <circle className="map-stop hub" cx={HUB[0]} cy={HUB[1]} r={19} fill="var(--platform)" stroke="var(--ink)" strokeWidth={6} />
          <g className="map-stop terminus">
            <circle cx={END[0]} cy={END[1]} r={19} fill="var(--platform)" stroke="var(--ink)" strokeWidth={6} />
            <text x={END[0]} y={END[1] + 46} textAnchor="middle" className="fill-ink text-[16px] font-extrabold">Ship it</text>
          </g>
          {STATIONS.map((s) => {
            const ok = ready && done.has(s.slug);
            const color = `var(--line-${LINES[s.line].color})`;
            return (
              <Link key={s.slug} href={`/learn/${s.slug}`} aria-label={`${s.title}, ${LINES[s.line].name} line${ok ? ", finished" : ""}`} onMouseEnter={() => setHover(s.slug)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(s.slug)} onBlur={() => setHover(null)} className="group outline-none">
                <g className="map-stop stop">
                  <rect x={s.x - 34} y={s.y - (s.up ? 58 : 24)} width={68} height={82} fill="transparent" />
                  <circle cx={s.x} cy={s.y} r={13} fill={ok ? color : "var(--platform)"} stroke="var(--ink)" strokeWidth={4.5} className="origin-center transition-transform duration-200 [transform-box:fill-box] group-hover:scale-130 group-focus-visible:scale-130" />
                  {ok && <path d={`M${s.x - 5} ${s.y}l4 4 7-8`} fill="none" stroke="var(--on-line)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
                  <text x={s.x} y={s.y + (s.up ? -30 : 43)} textAnchor="middle" className="fill-ink text-[15px] font-semibold group-hover:underline group-focus-visible:underline">{s.station}</text>
                </g>
              </Link>
            );
          })}
          <g className="train pointer-events-none" style={{ visibility: "hidden" }}>
            <rect x={-28} y={-13} width={56} height={26} rx={13} fill="var(--train)" stroke="var(--on-train)" strokeWidth={2.5} />
            <text y={5} textAnchor="middle" fill="var(--on-train)" className="font-mono text-[14px] font-bold">HEAD</text>
          </g>
        </svg>

        <div className="mt-6 xl:absolute xl:bottom-2 xl:left-0 xl:mt-0 xl:w-[480px]">
          <p className="text-sm font-semibold text-ink-3">{hover ? `${LINES[focus.line].name} line` : finished ? "You have visited every station" : ready && done.size ? `${done.size} of ${LESSONS.length} stations visited. Next stop` : "First stop"}</p>
          <p className="mt-0.5 text-2xl font-bold tracking-tight">{focus.title}</p>
          <p className="mt-1 min-h-12 max-w-[44ch] text-[15px] text-ink-2">{focus.summary}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button asChild className="h-12 px-6 text-base"><Link href={`/learn/${next.slug}`}>{ready && done.size ? "Continue" : "Start learning"}<ArrowRight /></Link></Button>
            <Button asChild variant="outline" className="h-12 px-5 text-base"><Link href="/playground">Open the playground</Link></Button>
            {ready && done.size > 0 && <Button variant="link" className="h-12 px-1 text-ink-3" onClick={reset}>Reset progress</Button>}
          </div>
        </div>
      </div>

      {/* Small screens get the same network as a vertical line diagram. */}
      <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:hidden">
        {(Object.keys(LINES) as LineId[]).map((id) => (
          <section key={id} aria-label={`${LINES[id].name} line`}>
            <h2 className="inline-block rounded px-2 py-1 text-lg font-bold text-on-line" style={{ background: `var(--line-${LINES[id].color})` }}>{LINES[id].name}</h2>
            <p className="mt-2 text-sm text-ink-3">{LINES[id].blurb}</p>
            <ol className="relative mt-3">
              <span className="absolute top-6 bottom-6 left-[11px] w-2 rounded-full" style={{ background: `var(--line-${LINES[id].color})` }} aria-hidden />
              {STATIONS.filter((s) => s.line === id).map((s) => {
                const ok = ready && done.has(s.slug);
                const here = ready && s.slug === next.slug;
                return (
                  <li key={s.slug}>
                    <Link href={`/learn/${s.slug}`} className="relative flex min-h-12 items-center gap-3 font-semibold">
                      <span className={cn("z-10 grid size-7.5 shrink-0 place-items-center rounded-full border-4 border-ink bg-card", here && "bg-train")}>{ok && <Check className="size-4" aria-label="Finished" />}</span>
                      {s.title}{here && <span className="rounded-full bg-train px-2 font-mono text-xs leading-5 font-bold text-on-train">HEAD</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
