import { describe, expect, it } from "vitest";
import { emptyRepo, run, runAll, seedRemote } from "@/lib/git/engine";
import { layoutGraph } from "@/lib/git/layout";
import type { Repo } from "@/lib/git/types";
import { PLAYS } from "./strategies";
import { CHALLENGES, challengeStart } from "./challenges";
import { SHEET } from "./commands";
import { LESSONS, framesOf, lessonBySlug, startOf } from "./lessons";

/** Stations never overlap, and no line runs through a commit it does not belong to. */
function expectReadable(repo: Repo, view: "local" | "remote") {
  const { nodes, edges } = layoutGraph(repo, view);
  expect(new Set(nodes.map((n) => `${n.x},${n.y}`)).size).toBe(nodes.length);
  for (const e of edges) {
    const pts = e.d.slice(1).split("L").map((p) => p.split(" ").map(Number));
    for (let i = 1; i < pts.length; i++) {
      const [[x1, y1], [x2, y2]] = [pts[i - 1], pts[i]];
      if (y1 !== y2) continue;
      const hit = nodes.filter((n) => !e.key.includes(n.id) && n.y === y1 && n.x > Math.min(x1, x2) - 13 && n.x < Math.max(x1, x2) + 13);
      expect(hit.map((n) => n.label)).toEqual([]);
    }
  }
}

it("branching strategies draw readable graphs", () => {
  for (const play of PLAYS) {
    let repo = emptyRepo();
    for (const p of play) {
      const r = runAll(repo, p.cmds);
      expect(r.ok).toBe(true);
      expectReadable((repo = r.repo), "local");
    }
  }
});

describe("lessons", () => {
  for (const l of LESSONS)
    it(l.slug, () => {
      expect(runAll(l.seeded ? seedRemote() : emptyRepo(), l.setup ?? []).ok).toBe(true);
      let repo = startOf(l);
      for (const s of l.steps) {
        const results = (s.cmds ?? []).map((c) => {
          const r = run(repo, c);
          repo = r.repo;
          return { c, ok: r.ok, out: r.ok ? "" : r.out };
        });
        if (s.fails) expect(results.at(-1)!.ok).toBe(false);
        else expect(results.filter((r) => !r.ok)).toEqual([]);
      }
      expect(l.quiz.options[l.quiz.answer]).toBeTruthy();
      for (const f of framesOf(l))
        for (const view of ["local", "remote"] as const) expectReadable(f.repo, view);
    });
});

describe("challenges", () => {
  for (const c of CHALLENGES)
    it(c.id, () => {
      const start = challengeStart(c);
      expect(c.goal(start)).toBe(false);
      const end = runAll(start, c.solution);
      expect(end.ok).toBe(true);
      expect(c.goal(end.repo)).toBe(true);
    });
});

it("cheat sheet links to real lessons", () => {
  for (const g of SHEET) for (const i of g.items) if (i.lesson) expect(lessonBySlug(i.lesson), i.lesson).toBeTruthy();
});
