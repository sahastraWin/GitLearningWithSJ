"use client";
import { AnimatePresence, motion } from "motion/react";
import { FilePlus2, Lightbulb, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { RepoStage } from "@/components/git/repo-stage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CHALLENGES, challengeStart } from "@/content/challenges";
import { framesOf, lessonBySlug } from "@/content/lessons";
import { emptyRepo, headId, run, runAll, seedRemote, status } from "@/lib/git/engine";
import type { Fx, Repo } from "@/lib/git/types";
import { useStored } from "@/hooks/use-stored";
import { cn } from "@/lib/utils";

interface Line { cmd: string; out: string; ok: boolean }
interface Moment { repo: Repo; lines: Line[]; fx?: Fx }

const SCENES: { id: string; label: string; make: () => Repo }[] = [
  { id: "empty", label: "Empty folder", make: emptyRepo },
  { id: "forked", label: "Two branches", make: () => runAll(emptyRepo(), ["git init", 'echo "# Metro" > README.md', "git add .", 'git commit -m "Create project"', "git switch -c feature", 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"', "git switch main", 'echo "Mind the gap" > safety.txt', "git add .", 'git commit -m "Add safety note"']).repo },
  { id: "remote", label: "Cloned from a server", make: () => run(seedRemote(), "git clone git@github.com:you/metro.git").repo },
];

/** The next few commands that make sense from here. */
function suggest(r: Repo): string[] {
  if (!r.initialized) return r.remote ? ["git clone git@github.com:you/metro.git"] : ["git init", 'echo "# Metro" > README.md'];
  if (r.op) return [...(r.op.unresolved.length ? ["git status"] : [r.op.kind === "merge" ? 'git commit -m "Resolve conflict"' : `git ${r.op.kind} --continue`]), `git ${r.op.kind} --abort`];
  const s = status(r);
  const out: string[] = [];
  if (s.staged.length) out.push('git commit -m "Describe the change"');
  if (s.unstaged.length) out.push("git add .");
  if (!headId(r)) return out.length ? out : ['echo "# Metro" > README.md'];
  if (s.unstaged.some((c) => c.kind === "modified")) out.push("git stash");
  if (r.stash.length) out.push("git stash pop");
  if (r.head.type === "detached") out.push("git switch -c rescue");
  const cur = r.head.type === "branch" ? r.head.name : "";
  const other = Object.keys(r.branches).find((b) => b !== cur);
  if (!s.staged.length && !s.unstaged.length) out.push(`echo "line ${Object.keys(r.commits).length}" >> notes.txt`);
  if (other) out.push(`git switch ${other}`, `git merge ${other}`, `git rebase ${other}`);
  else out.push("git switch -c feature");
  if (r.remote) out.push(r.upstream[cur] ? "git push" : `git push -u origin ${cur}`, "git fetch", 'teammate push "Update docs" DOCS.md "more docs"');
  if (r.commits[headId(r)!].parents.length) out.push("git reset --hard HEAD~1");
  return [...out, "git reflog"].slice(0, 9);
}

export function Playground() {
  const [history, setHistory] = useState<Moment[]>(() => [{ repo: emptyRepo(), lines: [] }]);
  const [origin, setOrigin] = useState("empty");
  const [input, setInput] = useState("");
  const [recall, setRecall] = useState(-1);
  const [file, setFile] = useState<{ path: string; text: string; fresh: boolean } | null>(null);
  const [hint, setHint] = useState(0);
  const [solvedRaw, setSolved] = useStored("sj-challenges");
  const solved = useMemo(() => new Set((solvedRaw ?? "").split(",").filter(Boolean)), [solvedRaw]);
  const term = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const now = history[history.length - 1];
  const challenge = CHALLENGES.find((c) => c.id === origin);
  const won = !!challenge && challenge.goal(now.repo);

  const load = (repo: Repo, id: string) => {
    setHistory([{ repo, lines: [] }]);
    setOrigin(id);
    setHint(0);
    setInput("");
  };
  const reload = () => {
    if (challenge) return load(challengeStart(challenge), challenge.id);
    load((SCENES.find((s) => s.id === origin) ?? SCENES[0]).make(), SCENES.some((s) => s.id === origin) ? origin : "empty");
  };

  // Arriving from a lesson: pick up exactly where the reader was.
  useEffect(() => {
    const [slug, step] = (new URLSearchParams(location.search).get("from") ?? "").split(".");
    const lesson = lessonBySlug(slug);
    const frame = lesson?.visual === "repo" ? framesOf(lesson)[+step || 0] : undefined;
    if (frame) load(frame.repo, "lesson");
  }, []);

  useEffect(() => {
    if (won && challenge && !solved.has(challenge.id)) setSolved([...solved, challenge.id].join(","));
  }, [won, challenge, solved, setSolved]);

  useEffect(() => {
    term.current?.scrollTo({ top: term.current.scrollHeight, behavior: "smooth" });
  }, [history.length]);

  const exec = (cmds: string[]) => {
    setHistory((h) => {
      const next = [...h];
      for (const cmd of cmds) {
        const prev = next[next.length - 1];
        if (cmd.trim() === "clear") {
          next.push({ ...prev, lines: [], fx: undefined });
          continue;
        }
        const r = run(prev.repo, cmd);
        next.push({ repo: r.repo, lines: [...prev.lines, { cmd, out: r.out, ok: r.ok }], fx: r.fx });
      }
      return next.slice(-200);
    });
    setRecall(-1);
  };
  const past = now.lines.map((l) => l.cmd).reverse();
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const n = Math.max(-1, Math.min(past.length - 1, recall + (e.key === "ArrowUp" ? 1 : -1)));
    setRecall(n);
    setInput(past[n] ?? "");
  };
  const saveFile = () => {
    if (!file?.path.trim()) return;
    const { path, text } = file;
    setHistory((h) => {
      const prev = h[h.length - 1];
      const repo = structuredClone(prev.repo);
      repo.work[path.trim()] = text && !text.endsWith("\n") ? text + "\n" : text;
      return [...h, { repo, lines: [...prev.lines, { cmd: `# saved ${path.trim()} in the editor`, out: "", ok: true }] }];
    });
    setFile(null);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-x-10 gap-y-4">
        <div>
          <h2 className="mb-2 text-sm font-bold">Start from</h2>
          <div className="flex flex-wrap gap-1.5">
            {SCENES.map((s) => <Button key={s.id} size="sm" className="h-9" variant={origin === s.id ? "default" : "outline"} aria-pressed={origin === s.id} onClick={() => load(s.make(), s.id)}>{s.label}</Button>)}
          </div>
        </div>
        <div>
          <h2 className="mb-2 flex justify-between text-sm font-bold">Challenges <span className="font-normal text-ink-3 tabular-nums">{solved.size} of {CHALLENGES.length} solved</span></h2>
          <div className="flex flex-wrap gap-1.5">
            {CHALLENGES.map((c) => (
              <Button key={c.id} size="sm" className="h-9" variant={origin === c.id ? "default" : "outline"} aria-pressed={origin === c.id} onClick={() => load(challengeStart(c), c.id)}>
                {solved.has(c.id) && <span className="size-2.5 rounded-full bg-line-3" role="img" aria-label="Solved" />}{c.title}
              </Button>
            ))}
          </div>
        </div>
      </div>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:gap-7">
      <div className="grid min-w-0 gap-4 lg:sticky lg:top-20">
        <AnimatePresence mode="wait">
          {challenge && (
            <motion.div key={challenge.id + won} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn("rounded-lg p-4 text-[15px]", won ? "bg-line-3/18 ring-2 ring-line-3" : "bg-train/20")} aria-live="polite">
              <p>{won ? <><strong>Solved.</strong> The graph is exactly where it should be.</> : challenge.brief}</p>
              {!won && (
                <div className="mt-2">
                  {hint > 0 && <p className="text-ink-2">{challenge.hint}</p>}
                  {hint > 1 && <pre className="mt-2 overflow-x-auto rounded-md bg-card p-2 font-mono text-xs leading-5">{challenge.solution.join("\n")}</pre>}
                  {hint < 2 && <Button variant="link" size="sm" className="h-9 px-0" onClick={() => setHint(hint + 1)}><Lightbulb />{hint ? "Show one solution" : "Give me a hint"}</Button>}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="overflow-hidden rounded-xl bg-[#10181e] text-[#eaf0f3] ring-1 ring-border" onClick={() => !getSelection()?.toString() && field.current?.focus({ preventScroll: true })}>
          <div ref={term} className="h-64 overflow-y-auto p-3.5 font-mono text-[13px] leading-6 lg:h-[clamp(14rem,calc(100dvh-36rem),26rem)]" tabIndex={0} role="log" aria-label="Terminal output">
            {!now.lines.length && <p className="text-[#a9b8c3]">Type a Git command, or press a suggestion below. Nothing here touches your computer.</p>}
            {now.lines.map((l, i) => (
              <div key={i}>
                <p className="break-words whitespace-pre-wrap"><span className="mr-2 text-[#3fcf9b] select-none">$</span>{l.cmd}</p>
                {l.out && <pre className={cn("whitespace-pre-wrap", l.ok ? "text-[#a9b8c3]" : "text-[#ff9aa3]")}>{l.out}</pre>}
              </div>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (input.trim()) exec([input]); setInput(""); }} className="flex items-center gap-2 border-t border-white/10 px-3.5 font-mono">
            <span className="text-[#3fcf9b]" aria-hidden>$</span>
            <input ref={field} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} aria-label="Command" placeholder="git status" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none! placeholder:text-[#7d8d98] sm:text-sm" />
            <Button type="submit" size="sm" className="bg-[#ffd21f] text-[#14212b] hover:bg-[#ffdc4d]">Run</Button>
          </form>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Suggested commands">
          {suggest(now.repo).map((c) => <button key={c} onClick={() => exec([c])} className="min-h-9 max-w-full truncate rounded-md bg-inset px-2.5 font-mono text-xs font-medium transition-[transform,background-color] hover:bg-input active:scale-97">{c}</button>)}
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-sm text-ink-3">Select a file to edit it, or a commit to look inside.</p>
          <Button variant="outline" size="sm" className="h-9" onClick={() => setFile({ path: "", text: "", fresh: true })}><FilePlus2 />New file</Button>
          <Button variant="outline" size="sm" className="h-9" disabled={history.length < 2} onClick={() => setHistory((h) => h.slice(0, -1))}><Undo2 />Undo</Button>
          <Button variant="outline" size="sm" className="h-9" onClick={reload}><RotateCcw />Restart</Button>
        </div>
        <RepoStage repo={now.repo} fx={now.fx} nonce={history.length} onRun={exec} onOpenFile={(path) => setFile({ path, text: now.repo.work[path] ?? "", fresh: false })} />
      </div>

      <Sheet open={!!file} onOpenChange={(o) => !o && setFile(null)}>
        <SheetContent className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{file?.fresh ? "New file" : file?.path}</SheetTitle>
            <SheetDescription>Saving changes your working directory only. Nothing is staged.</SheetDescription>
          </SheetHeader>
          {file && (
            <form id="file" onSubmit={(e) => { e.preventDefault(); saveFile(); }} className="grid flex-1 grid-rows-[auto_1fr] gap-4 px-4">
              {file.fresh ? <label className="grid gap-1.5 text-sm font-semibold">File name<Input required pattern="[\w.\-\/]+" title="Letters, numbers, dots, dashes and slashes" value={file.path} onChange={(e) => setFile({ ...file, path: e.target.value })} placeholder="fares.txt" className="h-11 font-mono" /></label> : <span />}
              <label className="grid grid-rows-[auto_1fr] gap-1.5 text-sm font-semibold">Content<textarea value={file.text} onChange={(e) => setFile({ ...file, text: e.target.value })} spellCheck={false} className="min-h-60 w-full resize-none rounded-md border border-input bg-inset p-3 font-mono text-sm font-normal" /></label>
            </form>
          )}
          <SheetFooter><Button form="file" type="submit" className="h-11">Save file</Button></SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
    </>
  );
}
