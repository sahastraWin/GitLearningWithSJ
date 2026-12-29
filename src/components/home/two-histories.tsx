"use client";
import { useMemo, useState } from "react";
import { CommitGraph } from "@/components/git/commit-graph";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { emptyRepo, runAll } from "@/lib/git/engine";

const FORK = ["git init", "echo a > a", "git add .", 'git commit -m "Start"', "git switch -c feature", "echo b > b", "git add .", 'git commit -m "Add fares"', "echo c > c", "git add .", 'git commit -m "Add zones"', "git switch main", "echo d > d", "git add .", 'git commit -m "Fix clock"', "git switch feature"];
const VIEWS = {
  before: { label: "Before", cmds: [], note: "Two people worked at the same time, so history split." },
  merge: { label: "git merge", cmds: ["git switch main", "git merge feature"], note: "Merge ties the lines together with a new commit. The split stays visible." },
  rebase: { label: "git rebase", cmds: ["git rebase main", "git switch main", "git merge feature"], note: "Rebase lifts your commits and replays them after main. Same changes, new hashes. Then main slides forward in a straight line." },
};
type View = keyof typeof VIEWS;

export function TwoHistories() {
  const [view, setView] = useState<View>("before");
  const repos = useMemo(() => {
    const base = runAll(emptyRepo(), FORK).repo;
    return Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, runAll(base, v.cmds).repo]));
  }, []);
  return (
    <section className="mx-auto mt-28 grid max-w-[1320px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16" aria-labelledby="two">
      <div>
        <h2 id="two" className="text-4xl font-extrabold tracking-[-0.025em]">Same work, two histories</h2>
        <p className="mt-4 min-h-20 max-w-[44ch] text-lg text-ink-2" aria-live="polite">{VIEWS[view].note}</p>
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as View)} className="mt-5 gap-1 rounded-lg bg-inset p-1" aria-label="How to combine the branches">
          {Object.entries(VIEWS).map(([k, v]) => <ToggleGroupItem key={k} value={k} className="h-11 rounded-md! px-4 font-mono text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{v.label}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>
      <div className="flex min-h-80 items-center rounded-xl bg-card p-3 shadow-lift ring-1 ring-border"><CommitGraph repo={repos[view]} className="w-full" /></div>
    </section>
  );
}
