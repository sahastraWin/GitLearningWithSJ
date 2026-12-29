"use client";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ArchiveRestore, Cloud, FileText, FolderGit2, X } from "lucide-react";
import { useId, useState } from "react";
import { status, short, type Change } from "@/lib/git/engine";
import { diffLines } from "@/lib/git/merge";
import type { Fx, Repo } from "@/lib/git/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CommitGraph } from "./commit-graph";

const MARK: Record<Change["kind"], { letter: string; word: string; tone: string }> = {
  new: { letter: "A", word: "added", tone: "bg-line-3 text-on-line" },
  modified: { letter: "M", word: "modified", tone: "bg-line-4 text-on-line" },
  deleted: { letter: "D", word: "deleted", tone: "bg-line-1 text-on-line" },
  untracked: { letter: "?", word: "untracked", tone: "bg-ink-3 text-platform" },
  conflict: { letter: "!", word: "in conflict", tone: "bg-line-1 text-on-line" },
};

function Chip({ change, id, onClick, leave }: { change: Change; id: string; onClick?: () => void; leave: number }) {
  const m = MARK[change.kind];
  const Tag = onClick ? motion.button : motion.span;
  return (
    <Tag
      layoutId={id}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, y: leave, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      onClick={onClick}
      className="inline-flex min-h-8 items-center gap-2 rounded-md bg-card py-1 pr-2.5 pl-1.5 font-mono text-[13px] shadow-lift ring-1 ring-border"
    >
      <span className={cn("grid size-5 place-items-center rounded-[3px] text-[11px] font-bold", m.tone)} aria-hidden>{m.letter}</span>
      <span className={cn(change.kind === "deleted" && "line-through")}>{change.path}</span>
      <span className="sr-only">{m.word}</span>
    </Tag>
  );
}

function Zone({ title, hint, children, empty, className }: { title: string; hint: string; children: React.ReactNode; empty: string | null; className?: string }) {
  return (
    <section className={cn("min-h-[104px] p-3 sm:p-4", className)} aria-label={title}>
      <header className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="text-sm font-bold">{title}</h3>
        <code className="text-xs text-ink-3">{hint}</code>
      </header>
      <div className="flex flex-wrap gap-2">
        {children}
        {empty && <p className="text-[13px] text-ink-3">{empty}</p>}
      </div>
    </section>
  );
}

function CommitDetails({ repo, id, onClose }: { repo: Repo; id: string; onClose: () => void }) {
  const c = repo.commits[id];
  if (!c) return null;
  const before = repo.commits[c.parents[0]]?.files ?? {};
  const changed = [...new Set([...Object.keys(before), ...Object.keys(c.files)])].filter((p) => before[p] !== c.files[p]);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="relative border-t bg-inset/60 p-4 text-[13px]">
      <Button variant="ghost" size="icon" className="absolute top-1.5 right-1.5" onClick={onClose} aria-label="Close commit details"><X /></Button>
      <p className="pr-10 text-sm font-bold whitespace-pre-line">{c.message}</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 font-mono text-xs break-all text-ink-2">
        <dt className="text-ink-3">commit</dt><dd>{c.id}</dd>
        <dt className="text-ink-3">parent</dt><dd>{c.parents.map(short).join(" + ") || "none (first commit)"}</dd>
        <dt className="text-ink-3">tree</dt><dd>{short(c.tree)}</dd>
        <dt className="text-ink-3">author</dt><dd>{c.author.split(" <")[0]}</dd>
      </dl>
      <div className="mt-3 max-h-44 space-y-2 overflow-auto">
        {changed.length ? changed.map((p) => <FileDiff key={p} path={p} before={before[p]} after={c.files[p]} />) : <p className="text-ink-3">Same files as its first parent.</p>}
      </div>
    </motion.div>
  );
}

export function FileDiff({ path, before, after }: { path: string; before?: string; after?: string }) {
  return (
    <div className="overflow-hidden rounded-md bg-card ring-1 ring-border">
      <p className="border-b px-2.5 py-1 font-mono text-xs font-semibold">{path}</p>
      <pre className="overflow-x-auto py-1 font-mono text-xs leading-5">
        {diffLines(before, after).map((l, i) => (
          <div key={i} className={cn("px-2.5", l.kind === "add" && "bg-line-3/15", l.kind === "del" && "bg-line-1/15")}>
            <span className="mr-2 inline-block w-2 text-ink-3">{{ add: "+", del: "-", same: " " }[l.kind]}</span>{l.text || " "}
          </div>
        ))}
      </pre>
    </div>
  );
}

function Conflict({ repo, path, onRun }: { repo: Repo; path: string; onRun?: (c: string[]) => void }) {
  let side: "ours" | "theirs" | null = null;
  const lines = (repo.work[path] ?? "").replace(/\n$/, "").split("\n").map((t) => {
    if (t.startsWith("<<<<<<<")) return (side = "ours"), { t, tone: "bg-line-2/25 font-bold" };
    if (t.startsWith(">>>>>>>")) return (side = null), { t, tone: "bg-line-1/25 font-bold" };
    if (t === "=======" && side) return (side = "theirs"), { t, tone: "bg-inset font-bold" };
    return { t, tone: side === "ours" ? "bg-line-2/12" : side === "theirs" ? "bg-line-1/12" : "" };
  });
  const both = lines.map((l) => l.t).filter((t) => !/^(<{7}|={7}|>{7})/.test(t)).join("\\n");
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="border-t border-line-1/40 bg-line-1/8 p-3 sm:p-4">
      <p className="mb-2 text-sm font-bold">Git needs you: two versions of <code>{path}</code></p>
      <pre className="overflow-x-auto rounded-md bg-card py-1.5 font-mono text-xs leading-5 ring-1 ring-border">
        {lines.map((l, i) => <div key={i} className={cn("px-3", l.tone)}>{l.t || " "}</div>)}
      </pre>
      {onRun && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => onRun([`git checkout --ours ${path}`, `git add ${path}`])}>Keep ours</Button>
          <Button size="sm" variant="outline" onClick={() => onRun([`git checkout --theirs ${path}`, `git add ${path}`])}>Keep theirs</Button>
          <Button size="sm" variant="outline" onClick={() => onRun([`echo "${both.replace(/"/g, '\\"')}" > ${path}`, `git add ${path}`])}>Keep both lines</Button>
        </div>
      )}
    </motion.div>
  );
}

/** Commits travelling between the two repositories. */
function Beam({ fx, nonce }: { fx?: Fx; nonce: number }) {
  const active = fx?.kind === "push" || fx?.kind === "fetch" ? fx : null;
  const down = active?.kind === "push";
  return (
    <div className="relative flex h-9 items-center justify-center border-y bg-inset/50 text-xs text-ink-3" aria-hidden>
      <div className="absolute inset-y-0 left-1/2 w-px bg-input" />
      <span className="relative bg-transparent pl-28">{active ? (down ? "push" : "fetch") : "network"}</span>
      {active && Array.from({ length: Math.min(active.count, 5) || 1 }, (_, i) => (
        <motion.span
          key={`${nonce}-${i}`}
          className="absolute left-1/2 -ml-2 size-4 rounded-full border-4 border-line-3 bg-card"
          initial={{ y: down ? -44 : 44, opacity: 0 }}
          animate={{ y: down ? 44 : -44, opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1, delay: i * 0.18, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

interface Props {
  repo: Repo;
  fx?: Fx;
  nonce?: number;
  onRun?: (cmds: string[]) => void;
  onOpenFile?: (path: string) => void;
  className?: string;
}

export function RepoStage({ repo, fx, nonce = 0, onRun, onOpenFile, className }: Props) {
  const uid = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const s = status(repo);
  const loud = new Set(s.unstaged.map((c) => c.path));
  const quiet = Object.keys(repo.work).filter((p) => !loud.has(p)).sort();
  const files: Change[] = repo.initialized ? s.unstaged : Object.keys(repo.work).map((path) => ({ path, kind: "untracked" }));
  const chipId = (p: string, zone: string) => `${uid}-${p}${loud.has(p) && s.staged.some((c) => c.path === p) ? zone : ""}`;

  return (
    <LayoutGroup id={uid}>
      <div className={cn("overflow-hidden rounded-xl bg-card shadow-lift ring-1 ring-border", className)}>
        <div className="grid bg-inset/50 sm:grid-cols-2">
          <Zone title="Working directory" hint="git add" empty={!files.length && !quiet.length ? "No files yet." : null}>
            <AnimatePresence mode="popLayout" initial={false}>
              {files.map((c) => <Chip key={c.path} change={c} id={chipId(c.path, "w")} leave={20} onClick={onOpenFile && (() => onOpenFile(c.path))} />)}
              {repo.initialized && quiet.map((p) => {
                const Tag = onOpenFile ? motion.button : motion.span;
                return (
                  <Tag key={`q-${p}`} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onOpenFile && (() => onOpenFile(p))}
                    className={cn("inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 font-mono text-[13px] text-ink-3", s.ignored.includes(p) && "italic opacity-80")}>
                    <FileText className="size-3.5" aria-hidden />{p}{s.ignored.includes(p) && <span className="font-sans text-xs not-italic">ignored</span>}
                  </Tag>
                );
              })}
            </AnimatePresence>
          </Zone>
          <Zone title="Staging area" hint="git commit" empty={s.staged.length ? null : "Nothing staged."} className="border-t sm:border-t-0 sm:border-l">
            <AnimatePresence mode="popLayout" initial={false}>
              {s.staged.map((c) => <Chip key={c.path} change={c} id={chipId(c.path, "s")} leave={70} />)}
            </AnimatePresence>
          </Zone>
        </div>

        <AnimatePresence>
          {repo.stash.length > 0 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2 border-t bg-train/20 px-4 py-2 text-[13px]">
              <ArchiveRestore className="size-4" aria-hidden /><strong>Stash shelf</strong>
              {repo.stash.map((e, i) => <code key={i} className="rounded bg-card px-1.5 py-0.5 text-xs ring-1 ring-border">{`{${i}} ${e.message}`}</code>)}
            </motion.div>
          )}
          {repo.op?.unresolved.map((p) => <Conflict key={p} repo={repo} path={p} onRun={onRun} />)}
        </AnimatePresence>

        <section className="border-t" aria-label="Local repository">
          <h3 className="flex items-center gap-2 px-4 pt-3 text-sm font-bold"><FolderGit2 className="size-4" aria-hidden />Local repository <code className="font-normal text-ink-3">.git</code>
            {repo.op && !repo.op.unresolved.length && <span className="ml-auto rounded bg-train px-2 py-0.5 text-xs text-on-train">{repo.op.kind} ready to continue</span>}
          </h3>
          <CommitGraph repo={repo} selected={selected} onSelect={setSelected} className="px-2 pb-1" label="Local commit graph" />
        </section>
        <AnimatePresence mode="wait">{selected && repo.commits[selected] && <CommitDetails key={selected} repo={repo} id={selected} onClose={() => setSelected(null)} />}</AnimatePresence>

        {repo.remote && (
          <>
            <Beam fx={fx} nonce={nonce} />
            <section className="bg-inset/40" aria-label="Remote repository">
              <h3 className="flex items-center gap-2 px-4 pt-3 text-sm font-bold"><Cloud className="size-4" aria-hidden />Remote <code className="font-normal text-ink-3">origin</code></h3>
              <CommitGraph repo={repo} view="remote" className="px-2 pb-1" label="Remote commit graph" />
            </section>
          </>
        )}
      </div>
    </LayoutGroup>
  );
}
