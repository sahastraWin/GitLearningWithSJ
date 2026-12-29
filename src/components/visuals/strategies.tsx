"use client";
import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CommitGraph } from "@/components/git/commit-graph";
import { Button } from "@/components/ui/button";
import { PLAYS } from "@/content/strategies";
import { emptyRepo, runAll } from "@/lib/git/engine";
import { Panel } from "./frame";

export function Strategies({ step }: { step: number }) {
  return <Play key={step} play={PLAYS[step]} />;
}

function Play({ play }: { play: (typeof PLAYS)[number] }) {
  const [at, setAt] = useState(0);
  const frames = useMemo(() => {
    let repo = emptyRepo();
    return play.map((p) => (repo = runAll(repo, p.cmds).repo));
  }, [play]);
  const last = at === play.length - 1;
  useEffect(() => {
    if (last) return;
    const t = setTimeout(() => setAt((x) => x + 1), 2200);
    return () => clearTimeout(t);
  }, [at, last]);
  return (
    <Panel>
      <div className="flex min-h-16 items-center justify-between gap-3 border-b px-4 py-2">
        <p className="font-bold" aria-live="polite">{play[at].note}</p>
        <Button variant="outline" size="sm" onClick={() => setAt(0)}><RotateCcw />Replay</Button>
      </div>
      <CommitGraph repo={frames[at]} className="min-h-72 px-2 py-2" />
    </Panel>
  );
}
