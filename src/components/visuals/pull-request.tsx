"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, CircleDot, GitMerge, GitPullRequest, LoaderCircle, MessageSquare } from "lucide-react";
import { useMemo, useState } from "react";
import { CommitGraph } from "@/components/git/commit-graph";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { emptyRepo, runAll } from "@/lib/git/engine";
import { cn } from "@/lib/utils";
import { Panel } from "./frame";

const BASE = runAll(emptyRepo(), ["git init", "echo a > README.md", "git add .", 'git commit -m "Create project"', "git switch -c feature/hero", "echo h > hero.html", "git add .", 'git commit -m "Add hero"', "echo i >> hero.html", 'git commit -am "Style hero"', "git switch main", "echo n > nav.html", "git add .", 'git commit -m "Add navbar"', "git switch feature/hero"]).repo;
const FIXED = runAll(BASE, ["echo alt >> hero.html", 'git commit -am "Add alt text"']).repo;
const MERGES = {
  merge: { label: "Merge commit", cmds: ["git switch main", "git merge --no-ff feature/hero", "git branch -d feature/hero"], note: "Every commit is kept, joined by a merge commit. You can see the branch existed." },
  squash: { label: "Squash", cmds: ["git switch main", "git merge --squash feature/hero", 'git commit -m "Add hero section"', "git branch -D feature/hero"], note: "Three commits become one on main. The originals fade away with the branch." },
  rebase: { label: "Rebase", cmds: ["git rebase main", "git switch main", "git merge feature/hero", "git branch -d feature/hero"], note: "Each commit is replayed on main with a new hash. A straight line, no merge commit." },
};
type Way = keyof typeof MERGES;

export function PullRequest({ step }: { step: number }) {
  const [way, setWay] = useState<Way>("merge");
  const merged = useMemo(() => Object.fromEntries(Object.entries(MERGES).map(([k, m]) => [k, runAll(FIXED, m.cmds).repo])), []);
  const repo = step < 3 ? BASE : step === 3 ? FIXED : merged[way];
  const events = [
    { at: 1, Icon: GitPullRequest, text: "You opened this: feature/hero into main", tone: "text-line-3" },
    { at: 2, Icon: step === 2 ? LoaderCircle : Check, text: step === 2 ? "Checks running: lint, test, build" : "Checks passed", tone: "text-line-3", spin: step === 2 },
    { at: 3, Icon: MessageSquare, text: "Asha: images need alt text, please", tone: "text-line-4" },
    { at: 3, Icon: CircleDot, text: "You pushed “Add alt text”. Checks run again", tone: "text-line-2" },
    { at: 4, Icon: Check, text: "Asha approved", tone: "text-line-3" },
    { at: 4, Icon: GitMerge, text: "Merged into main, branch deleted", tone: "text-line-5" },
  ].filter((e) => step >= e.at);
  return (
    <Panel>
      <div className="min-h-56 border-b p-4">
        {step === 0 ? <p className="text-sm text-ink-2">No pull request yet. Two commits are waiting on <code>feature/hero</code>.</p> : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-on-line", step === 4 ? "bg-line-5" : "bg-line-3")}>{step === 4 ? <GitMerge className="size-3.5" /> : <GitPullRequest className="size-3.5" />}{step === 4 ? "Merged" : "Open"}</span>
              <h3 className="font-bold">Add hero section</h3>
            </div>
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {events.map((e, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.1 * (i % 2) }} className="flex items-center gap-2.5 text-sm">
                    <e.Icon className={cn("size-4 shrink-0", e.tone, e.spin && "motion-safe:animate-spin")} aria-hidden />{e.text}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </>
        )}
      </div>
      {step === 4 && (
        <div className="border-b bg-inset/50 p-4">
          <ToggleGroup type="single" value={way} onValueChange={(v) => v && setWay(v as Way)} aria-label="Merge method" className="flex-wrap gap-1">
            {Object.entries(MERGES).map(([k, m]) => <ToggleGroupItem key={k} value={k} className="rounded-md! px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{m.label}</ToggleGroupItem>)}
          </ToggleGroup>
          <p className="mt-2 text-sm text-ink-2">{MERGES[way].note}</p>
        </div>
      )}
      <CommitGraph repo={repo} className="px-2 pb-1" />
    </Panel>
  );
}

