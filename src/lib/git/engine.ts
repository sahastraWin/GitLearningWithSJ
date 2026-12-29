import { diffLines, mergeTrees } from "./merge";
import { concat, fromHex, gitHash, utf8 } from "./sha1";
import type { Commit, Files, Fx, Head, PendingOp, Repo, Result } from "./types";

export const EPOCH = 1767225600; // 2026-01-01T00:00:00Z
export const YOU = "You <you@example.com>";
export const MATE = "Asha <asha@example.com>";
export const REMOTE_URL = "git@github.com:you/metro.git";

/** Raised for anything Git would print as an error. */
class GitError extends Error {}
const fail = (m: string): never => {
  throw new GitError(m);
};

export const emptyRepo = (): Repo => ({
  initialized: false, commits: {}, branches: {}, tags: {}, head: { type: "branch", name: "main" },
  index: {}, work: {}, reflog: [], stash: [], remote: null, tracking: {}, upstream: {}, op: null, tick: 0,
});

/* ---------- objects ---------- */

export const blobId = (content: string) => gitHash("blob", utf8(content));

export function treeId(files: Files): string {
  const entries: { name: string; sort: string; mode: string; id: string }[] = [];
  const dirs: Record<string, Files> = {};
  for (const [p, c] of Object.entries(files)) {
    const cut = p.indexOf("/");
    if (cut < 0) entries.push({ name: p, sort: p, mode: "100644", id: blobId(c) });
    else (dirs[p.slice(0, cut)] ??= {})[p.slice(cut + 1)] = c;
  }
  for (const [d, f] of Object.entries(dirs)) entries.push({ name: d, sort: d + "/", mode: "40000", id: treeId(f) });
  entries.sort((a, b) => (a.sort < b.sort ? -1 : 1));
  return gitHash("tree", concat(...entries.map((e) => concat(utf8(`${e.mode} ${e.name}\0`), fromHex(e.id)))));
}

export function makeCommit(files: Files, parents: string[], message: string, author: string, time: number): Commit {
  const tree = treeId(files);
  const body = `tree ${tree}\n${parents.map((p) => `parent ${p}\n`).join("")}author ${author} ${time} +0000\ncommitter ${author} ${time} +0000\n\n${message}\n`;
  return { id: gitHash("commit", utf8(body)), tree, parents, message, author, time, files };
}

/* ---------- queries ---------- */

export const short = (id: string) => id.slice(0, 7);
export const headId = (r: Repo): string | undefined => (r.head.type === "detached" ? r.head.id : r.branches[r.head.name]);
const headFiles = (r: Repo): Files => r.commits[headId(r) ?? ""]?.files ?? {};
const title = (c: Commit) => c.message.split("\n")[0];
const same = (a: Files, b: Files) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every((p) => a[p] === b[p]);

/** Every commit reachable from `from`, itself included. */
export function ancestors(r: Repo, from: (string | undefined)[]): Set<string> {
  const seen = new Set<string>();
  const queue = from.filter((x): x is string => !!x);
  while (queue.length) {
    const id = queue.pop()!;
    if (seen.has(id) || !r.commits[id]) continue;
    seen.add(id);
    queue.push(...r.commits[id].parents);
  }
  return seen;
}
const isAncestor = (r: Repo, a: string, b: string) => ancestors(r, [b]).has(a);

export function mergeBase(r: Repo, a: string, b: string): string | undefined {
  const common = [...ancestors(r, [a])].filter((x) => ancestors(r, [b]).has(x));
  return common.find((x) => !common.some((y) => y !== x && isAncestor(r, x, y)));
}

/** Newest first, children always before parents. */
export function logOrder(r: Repo, ids: Iterable<string>): string[] {
  return [...ids].sort((a, b) => r.commits[b].time - r.commits[a].time);
}

export function ignored(r: Repo, path: string): boolean {
  let hit = false;
  for (const raw of (r.work[".gitignore"] ?? "").split("\n")) {
    let rule = raw.trim();
    if (!rule || rule.startsWith("#")) continue;
    const negate = rule.startsWith("!");
    if (negate) rule = rule.slice(1);
    const dirOnly = rule.endsWith("/");
    rule = rule.replace(/\/$/, "");
    const anchored = rule.includes("/");
    const re = new RegExp("^" + rule.replace(/^\//, "").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]") + "$");
    const parts = path.split("/");
    const candidates = parts.map((_, i) => ({ full: parts.slice(0, i + 1).join("/"), name: parts[i], dir: i < parts.length - 1 }));
    if (candidates.some((c) => (!dirOnly || c.dir) && re.test(anchored ? c.full : c.name))) hit = !negate;
  }
  return hit;
}

export type ChangeKind = "new" | "modified" | "deleted" | "untracked" | "conflict";
export interface Change {
  path: string;
  kind: ChangeKind;
}

export function status(r: Repo) {
  const base = headFiles(r);
  const staged: Change[] = [];
  const unstaged: Change[] = [];
  const ignoredFiles: string[] = [];
  const paths = [...new Set([...Object.keys(base), ...Object.keys(r.index), ...Object.keys(r.work)])].sort();
  for (const path of paths) {
    const [h, i, w] = [base[path], r.index[path], r.work[path]];
    if (r.op?.unresolved.includes(path)) {
      unstaged.push({ path, kind: "conflict" });
      continue;
    }
    if (h !== i) staged.push({ path, kind: h === undefined ? "new" : i === undefined ? "deleted" : "modified" });
    if (i === undefined) {
      if (w !== undefined) {
        if (ignored(r, path)) ignoredFiles.push(path);
        else unstaged.push({ path, kind: "untracked" });
      }
    } else if (i !== w) unstaged.push({ path, kind: w === undefined ? "deleted" : "modified" });
  }
  return { staged, unstaged, ignored: ignoredFiles };
}

export function resolveRev(r: Repo, rev: string): string {
  const bad = () => fail(`fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.`);
  const m = /^(.*?)((?:[~^]\d*|@\{\d+\})*)$/.exec(rev)!;
  let id: string | undefined;
  const name = m[1] || "HEAD";
  if (name === "HEAD" || name === "@") id = headId(r);
  else if (name === "ORIG_HEAD") id = r.op?.origId ?? r.reflog[1]?.id;
  else
    id = r.tags[name] ?? r.branches[name] ?? r.tracking[name] ??
      (/^[0-9a-f]{4,40}$/.test(name) ? Object.keys(r.commits).find((c) => c.startsWith(name)) : undefined);
  for (const [, op, n, at] of m[2].matchAll(/([~^])(\d*)|@\{(\d+)\}/g)) {
    if (at !== undefined) id = r.reflog[+at]?.id;
    else if (op === "~") for (let k = n === "" ? 1 : +n; k > 0 && id; k--) id = r.commits[id]?.parents[0];
    else if (n !== "0") id = id && r.commits[id]?.parents[n === "" ? 0 : +n - 1];
  }
  return id ?? bad();
}

/* ---------- mutations (always on a private clone) ---------- */

const log = (r: Repo, note: string) => {
  const id = headId(r);
  if (id) r.reflog.unshift({ id, note });
};
const moveHead = (r: Repo, id: string) => {
  if (r.head.type === "detached") r.head = { type: "detached", id };
  else r.branches[r.head.name] = id;
};
const setTree = (r: Repo, files: Files) => {
  // Untracked files survive; everything tracked is replaced.
  const next: Files = {};
  for (const p of Object.keys(r.work)) if (r.index[p] === undefined && files[p] === undefined) next[p] = r.work[p];
  r.work = { ...next, ...files };
  r.index = { ...files };
};
const record = (r: Repo, files: Files, parents: string[], message: string, author = YOU) => {
  const c = makeCommit(files, parents, message, author, EPOCH + ++r.tick * 60);
  r.commits[c.id] = c;
  return c;
};
const dirty = (r: Repo) => !same(r.index, headFiles(r)) || Object.keys(r.index).some((p) => r.index[p] !== r.work[p]);
const needClean = (r: Repo, verb: string) => {
  if (dirty(r)) fail(`error: cannot ${verb}: You have unstaged or uncommitted changes.\nPlease commit or stash them.`);
};
const branchLabel = (r: Repo) => (r.head.type === "branch" ? r.head.name : `detached HEAD ${short(r.head.id)}`);

/** Switch files to `target`, carrying local edits when safe, exactly when Git would. */
function checkoutTree(r: Repo, target: Files, verb = "checkout") {
  const base = headFiles(r);
  const blocked: string[] = [];
  const work = { ...r.work };
  const index = { ...r.index };
  for (const p of new Set([...Object.keys(base), ...Object.keys(target)])) {
    if (base[p] === target[p]) continue;
    const clean = r.index[p] === base[p] && r.work[p] === base[p];
    const already = r.index[p] === target[p] && r.work[p] === target[p];
    if (!clean && !already) {
      blocked.push(p);
      continue;
    }
    if (target[p] === undefined) {
      delete work[p];
      delete index[p];
    } else work[p] = index[p] = target[p];
  }
  if (blocked.length)
    fail(`error: Your local changes to the following files would be overwritten by ${verb}:\n${blocked.map((p) => `\t${p}`).join("\n")}\nPlease commit your changes or stash them before you switch branches.\nAborting`);
  r.work = work;
  r.index = index;
}

function switchTo(r: Repo, head: Head, id: string | undefined, label: string) {
  const from = branchLabel(r);
  if (id) checkoutTree(r, r.commits[id].files);
  r.head = head;
  log(r, `checkout: moving from ${from} to ${label}`);
}

const conflictText = (paths: string[]) => paths.map((p) => `CONFLICT (content): Merge conflict in ${p}`).join("\n");

function stop(r: Repo, op: PendingOp, files: Files, clean: Files) {
  r.op = op;
  const untracked = Object.fromEntries(Object.entries(r.work).filter(([p]) => r.index[p] === undefined));
  r.work = { ...untracked, ...files };
  r.index = { ...clean };
}

/** Replays commits one at a time on top of HEAD. Shared by rebase, cherry-pick and revert. */
function replay(r: Repo, op: PendingOp, note: (c: Commit) => string, mainline = 0): { made: string[]; stopped?: string } {
  const made: string[] = [];
  while (op.todo.length) {
    const c = r.commits[op.todo[0]];
    const parent = r.commits[c.parents[mainline]]?.files ?? {};
    const ours = headFiles(r);
    const [base, theirs] = op.kind === "revert" ? [c.files, parent] : [parent, c.files];
    const label = op.kind === "revert" ? `parent of ${short(c.id)} (${title(c)})` : `${short(c.id)} (${title(c)})`;
    const m = mergeTrees(base, ours, theirs, ["HEAD", label]);
    const message = op.kind === "revert" ? `Revert "${title(c)}"\n\nThis reverts commit ${c.id}.` : op.message.replace("%s", c.message).replace("%h", c.id);
    op.todo = op.todo.slice(1);
    if (m.conflicts.length) {
      const index = { ...m.files };
      for (const p of m.conflicts) if (ours[p] !== undefined) index[p] = ours[p];
      stop(r, { ...op, sides: m.sides, unresolved: m.conflicts, message: op.kind === "rebase" ? c.message : message }, m.files, index);
      return { made, stopped: `${conflictText(m.conflicts)}\nerror: could not ${op.kind === "revert" ? "revert" : "apply"} ${short(c.id)}... ${title(c)}` };
    }
    if (same(m.files, ours)) continue; // the change is already there
    const id = record(r, m.files, headId(r) ? [headId(r)!] : [], message, op.kind === "revert" ? YOU : c.author).id;
    setTree(r, m.files);
    moveHead(r, id);
    log(r, note(c));
    made.push(id);
  }
  return { made };
}

/* ---------- commands ---------- */

interface Args {
  flags: Record<string, string | true>;
  rest: string[];
  /** Everything after `--`. */
  paths: string[] | null;
}

function parse(tokens: string[], valued: string[] = []): Args {
  const a: Args = { flags: {}, rest: [], paths: null };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "--") {
      a.paths = tokens.slice(i + 1);
      break;
    }
    const eqAt = t.indexOf("=");
    if (t.startsWith("--") && eqAt > 0) a.flags[t.slice(0, eqAt)] = t.slice(eqAt + 1);
    else if (valued.includes(t)) a.flags[t] = tokens[++i] ?? fail(`error: option '${t}' requires a value`);
    else if (/^-[a-zA-Z]{2,}$/.test(t)) {
      // Bundled short flags such as -am
      const chars = [...t.slice(1)];
      chars.forEach((c, k) => {
        a.flags[`-${c}`] = k === chars.length - 1 && valued.includes(`-${c}`) ? tokens[++i] ?? fail(`error: switch '${c}' requires a value`) : true;
      });
    } else if (t.startsWith("-") && t !== "-") a.flags[t] = true;
    else a.rest.push(t);
  }
  return a;
}

const matchPaths = (all: string[], specs: string[]) =>
  all.filter((p) => specs.some((s) => s === "." || p === s || p.startsWith(s.replace(/\/$/, "") + "/") || (s.includes("*") && new RegExp("^" + s.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$").test(p))));

const validName = (n: string) => (/^[\w][\w./-]*$/.test(n) && !n.endsWith("/") ? n : fail(`fatal: '${n}' is not a valid branch name`));

type Out = string | { out: string; fx?: Fx };
type Handler = (r: Repo, argv: string[]) => Out;

function createBranch(r: Repo, name: string, start?: string, force = false) {
  validName(name);
  if (r.branches[name] && !force) fail(`fatal: a branch named '${name}' already exists`);
  const id = start ? resolveRev(r, start) : headId(r);
  if (start && r.tracking[start]) r.upstream[name] = start;
  return id;
}

function doSwitch(r: Repo, argv: string[], cmd: "switch" | "checkout"): Out {
  const a = parse(argv, ["-c", "-C", "-b", "-B"]);
  if (r.op) fail(`fatal: cannot switch branch while ${r.op.kind === "merge" ? "merging" : r.op.kind + "ing"}`);
  const fresh = a.flags["-c"] ?? a.flags["-C"] ?? a.flags["-b"] ?? a.flags["-B"];
  if (typeof fresh === "string") {
    const id = createBranch(r, fresh, a.rest[0], !!(a.flags["-C"] ?? a.flags["-B"]));
    switchTo(r, { type: "branch", name: fresh }, id && id !== headId(r) ? id : undefined, fresh);
    if (id) r.branches[fresh] = id;
    if (r.reflog[0] && id) r.reflog[0].id = id;
    return `Switched to a new branch '${fresh}'`;
  }
  let target = a.rest[0] ?? fail(`fatal: missing branch or commit argument`);
  if (target === "-") target = /moving from (\S+) to/.exec(r.reflog.find((e) => e.note.startsWith("checkout"))?.note ?? "")?.[1] ?? fail("fatal: invalid reference: @{-1}");
  if (r.branches[target] && !a.flags["--detach"]) {
    if (r.head.type === "branch" && r.head.name === target) return `Already on '${target}'`;
    switchTo(r, { type: "branch", name: target }, r.branches[target], target);
    return `Switched to branch '${target}'`;
  }
  const remote = r.tracking[`origin/${target}`];
  if (remote && !a.flags["--detach"]) {
    r.upstream[target] = `origin/${target}`;
    const from = branchLabel(r);
    checkoutTree(r, r.commits[remote].files);
    r.branches[target] = remote;
    r.head = { type: "branch", name: target };
    log(r, `checkout: moving from ${from} to ${target}`);
    return `branch '${target}' set up to track 'origin/${target}'.\nSwitched to a new branch '${target}'`;
  }
  let id: string;
  try {
    id = resolveRev(r, target);
  } catch {
    return fail(cmd === "switch" ? `fatal: invalid reference: ${target}` : `error: pathspec '${target}' did not match any file(s) known to git`);
  }
  if (cmd === "switch" && !a.flags["--detach"] && !a.flags["-d"]) fail(`fatal: a branch is expected, got commit '${target}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`);
  switchTo(r, { type: "detached", id }, id, target);
  return `Note: switching to '${target}'.\nYou are in 'detached HEAD' state.\nHEAD is now at ${short(id)} ${title(r.commits[id])}`;
}

function restoreFiles(r: Repo, specs: string[], from: Files, into: { index: boolean; work: boolean }) {
  const hits = matchPaths([...new Set([...Object.keys(from), ...Object.keys(r.index)])], specs);
  if (!hits.length) fail(`error: pathspec '${specs[0]}' did not match any file(s) known to git`);
  for (const p of hits) {
    if (into.index) if (from[p] === undefined) delete r.index[p]; else r.index[p] = from[p];
    if (into.work) if (from[p] === undefined) delete r.work[p]; else r.work[p] = from[p];
  }
  return hits.length;
}

function doMerge(r: Repo, rev: string, flags: Args["flags"], note = `merge ${rev}`): Out {
  const id = resolveRev(r, rev);
  const cur = headId(r);
  if (!cur) {
    checkoutTree(r, r.commits[id].files, "merge");
    moveHead(r, id);
    log(r, `${note}: Fast-forward`);
    return "Fast-forward";
  }
  if (isAncestor(r, id, cur)) return "Already up to date.";
  const ff = isAncestor(r, cur, id);
  if (flags["--ff-only"] && !ff) fail("fatal: Not possible to fast-forward, aborting.");
  if (ff && !flags["--no-ff"] && !flags["--squash"]) {
    checkoutTree(r, r.commits[id].files, "merge");
    moveHead(r, id);
    log(r, `${note}: Fast-forward`);
    return `Updating ${short(cur)}..${short(id)}\nFast-forward`;
  }
  needClean(r, "merge");
  const base = mergeBase(r, cur, id);
  if (!base) fail("fatal: refusing to merge unrelated histories");
  const m = mergeTrees(r.commits[base!].files, headFiles(r), r.commits[id].files, ["HEAD", rev]);
  const into = r.head.type === "branch" && !["main", "master"].includes(r.head.name) ? ` into ${r.head.name}` : "";
  const what = rev.startsWith("origin/") ? "remote-tracking branch" : r.tags[rev] ? "tag" : r.branches[rev] ? "branch" : "commit";
  const message = typeof flags["-m"] === "string" ? flags["-m"] : `Merge ${what} '${rev}'${into}`;
  if (m.conflicts.length) {
    const index = { ...m.files };
    for (const p of m.conflicts) if (headFiles(r)[p] !== undefined) index[p] = headFiles(r)[p];
    stop(r, { kind: "merge", message, mergeParent: flags["--squash"] ? undefined : id, todo: [], origHead: r.head, origId: cur, sides: m.sides, unresolved: m.conflicts }, m.files, index);
    return { out: `${conflictText(m.conflicts)}\nAutomatic merge failed; fix conflicts and then commit the result.`, fx: { kind: "conflict" } };
  }
  setTree(r, m.files);
  if (flags["--squash"]) return "Squash commit -- not updating HEAD\nAutomatic merge went well; stopped before committing as requested";
  const c = record(r, m.files, [cur, id], message);
  moveHead(r, c.id);
  log(r, `${note}: Merge made by the 'ort' strategy.`);
  return { out: "Merge made by the 'ort' strategy.", fx: { kind: "commit", ids: [c.id] } };
}

function doRebase(r: Repo, rev: string): Out {
  const onto = resolveRev(r, rev);
  const cur = headId(r) ?? fail("fatal: no commit to rebase");
  needClean(r, "rebase");
  if (isAncestor(r, onto, cur) && !logOrder(r, ancestors(r, [cur])).some((c) => r.commits[c].parents.length > 1 && !isAncestor(r, c, onto)))
    return `Current branch ${branchLabel(r)} is up to date.`;
  const upstream = ancestors(r, [onto]);
  const todo = logOrder(r, [...ancestors(r, [cur])].filter((c) => !upstream.has(c) && r.commits[c].parents.length < 2)).reverse();
  const origHead = r.head;
  setTree(r, r.commits[onto].files);
  r.head = { type: "detached", id: onto };
  log(r, `rebase (start): checkout ${rev}`);
  return finishRebase(r, { kind: "rebase", message: "%s", todo, origHead, origId: cur, sides: {}, unresolved: [] });
}

function finishRebase(r: Repo, op: PendingOp): Out {
  const { made, stopped } = replay(r, op, (c) => `rebase (pick): ${title(c)}`);
  if (stopped) return { out: `${stopped}\nhint: Resolve all conflicts, mark them with "git add", then run "git rebase --continue".\nhint: To go back, run "git rebase --abort".`, fx: { kind: "conflict" } };
  const tip = headId(r)!;
  r.op = null;
  r.head = op.origHead;
  moveHead(r, tip);
  log(r, `rebase (finish): returning to refs/heads/${op.origHead.type === "branch" ? op.origHead.name : "HEAD"}`);
  return { out: `Successfully rebased and updated ${op.origHead.type === "branch" ? `refs/heads/${op.origHead.name}` : "detached HEAD"}.`, fx: { kind: "commit", ids: made } };
}

function continueOp(r: Repo, message?: string): Out {
  const op = r.op ?? fail("fatal: no operation in progress");
  if (op.unresolved.length) fail(`error: Committing is not possible because you have unmerged files.\n${op.unresolved.map((p) => `\t${p}`).join("\n")}\nhint: Fix them up in the work tree, and then use 'git add <file>'.`);
  const cur = headId(r)!;
  const changed = !same(r.index, headFiles(r)) || op.mergeParent;
  let id = cur;
  if (changed) {
    id = record(r, { ...r.index }, [cur, ...(op.mergeParent ? [op.mergeParent] : [])], message ?? op.message).id;
    moveHead(r, id);
    log(r, `${op.kind === "merge" ? "commit (merge)" : op.kind}: ${(message ?? op.message).split("\n")[0]}`);
  }
  if (op.kind === "rebase") return finishRebase(r, { ...op, message: "%s", unresolved: [], sides: {} });
  if (op.todo.length) return pickAll(r, { ...op, message: "%s", unresolved: [], sides: {} });
  r.op = null;
  return { out: `[${branchLabel(r)} ${short(id)}] ${(message ?? op.message).split("\n")[0]}`, fx: { kind: "commit", ids: [id] } };
}

function abortOp(r: Repo, kind: PendingOp["kind"]): Out {
  const op = r.op?.kind === kind ? r.op : fail(`fatal: no ${kind} in progress`);
  setTree(r, r.commits[op.origId].files);
  r.head = op.origHead;
  moveHead(r, op.origId);
  r.op = null;
  return `${kind} aborted. Back at ${short(op.origId)}.`;
}

function pickAll(r: Repo, op: PendingOp, mainline = 0): Out {
  const { made, stopped } = replay(r, op, (c) => `${op.kind}: ${op.kind === "revert" ? "Revert " : ""}${title(c)}`, mainline);
  if (stopped) return { out: `${stopped}\nhint: After resolving the conflicts, mark them with "git add", then run "git ${op.kind} --continue".`, fx: { kind: "conflict" } };
  r.op = null;
  if (!made.length) return `The change is already present on this branch; nothing to commit.`;
  return { out: made.map((id) => `[${branchLabel(r)} ${short(id)}] ${title(r.commits[id])}`).join("\n"), fx: { kind: "commit", ids: made } };
}

function sequencer(kind: "cherry-pick" | "revert"): Handler {
  return (r, argv) => {
    const a = parse(argv, ["-m"]);
    if (a.flags["--continue"]) return continueOp(r);
    if (a.flags["--abort"]) return abortOp(r, kind);
    if (!a.rest.length) fail(`usage: git ${kind} <commit>...`);
    needClean(r, kind);
    const ids = a.rest.map((x) => resolveRev(r, x));
    const mainline = a.flags["-m"] ? +a.flags["-m"] - 1 : 0;
    for (const id of ids)
      if (r.commits[id].parents.length > 1 && !a.flags["-m"]) fail(`error: commit ${short(id)} is a merge but no -m option was given.`);
    const message = a.flags["-x"] ? "%s\n\n(cherry picked from commit %h)" : "%s";
    return pickAll(r, { kind, message, todo: ids, origHead: r.head, origId: headId(r)!, sides: {}, unresolved: [] }, mainline);
  };
}

const needRemote = (r: Repo) => r.remote ?? fail("fatal: 'origin' does not appear to be a git repository\nhint: add one with: git remote add origin <url>");

function doFetch(r: Repo): { out: string; fx?: Fx } {
  const remote = needRemote(r);
  const before = ancestors(r, [...Object.values(r.branches), ...Object.values(r.tracking)]);
  const news: string[] = [];
  for (const [b, id] of Object.entries(remote.branches)) {
    const key = `origin/${b}`;
    if (r.tracking[key] === id) continue;
    news.push(r.tracking[key] ? `   ${short(r.tracking[key])}..${short(id)}  ${b} -> ${key}` : ` * [new branch]      ${b} -> ${key}`);
    r.tracking[key] = id;
  }
  Object.assign(r.tags, { ...remote.tags, ...r.tags });
  const count = [...ancestors(r, Object.values(remote.branches))].filter((c) => !before.has(c)).length;
  return news.length ? { out: `From ${remote.url}\n${news.join("\n")}`, fx: { kind: "fetch", count } } : { out: "" };
}

const upstreamOf = (r: Repo) => {
  if (r.head.type !== "branch") return fail("fatal: You are not currently on a branch.");
  return r.upstream[r.head.name] ?? fail(`There is no tracking information for the current branch.\nTry: git push -u origin ${r.head.name}`);
};

const list = (cs: Change[]) => cs.map((c) => `\t${{ new: "new file:   ", modified: "modified:   ", deleted: "deleted:    ", untracked: "", conflict: "both modified:   " }[c.kind]}${c.path}`).join("\n");

function refsAt(r: Repo, id: string) {
  const out: string[] = [];
  if (r.head.type === "detached" && r.head.id === id) out.push("HEAD");
  for (const [b, c] of Object.entries(r.branches)) if (c === id) out.push(r.head.type === "branch" && r.head.name === b ? `HEAD -> ${b}` : b);
  for (const [t, c] of Object.entries(r.tracking)) if (c === id) out.push(t);
  for (const [t, c] of Object.entries(r.tags)) if (c === id) out.push(`tag: ${t}`);
  return out.sort((a, b) => +b.startsWith("HEAD") - +a.startsWith("HEAD"));
}

function patch(before: Files, after: Files, only?: string[]) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((p) => before[p] !== after[p] && (!only?.length || matchPaths([p], only).length))
    .map((p) => `diff --git a/${p} b/${p}\n${diffLines(before[p], after[p]).map((l) => ({ add: "+", del: "-", same: " " })[l.kind] + l.text).join("\n")}`)
    .join("\n");
}

const git: Record<string, Handler> = {
  init: (r) => {
    if (r.initialized) return "Reinitialized existing Git repository in /metro/.git/";
    r.initialized = true;
    return "Initialized empty Git repository in /metro/.git/";
  },
  clone: (r) => {
    if (r.initialized) fail("fatal: destination path 'metro' already exists and is not an empty directory.");
    const remote = needRemote(r);
    r.initialized = true;
    const { fx } = doFetch(r);
    const main = remote.branches.main ? "main" : Object.keys(remote.branches)[0];
    if (main) {
      r.branches[main] = remote.branches[main];
      r.head = { type: "branch", name: main };
      r.upstream[main] = `origin/${main}`;
      setTree(r, r.commits[remote.branches[main]].files);
      log(r, `clone: from ${remote.url}`);
    }
    return { out: "Cloning into 'metro'...\ndone.", fx };
  },
  config: () => "",
  status: (r) => {
    const s = status(r);
    const lines = [r.head.type === "branch" ? `On branch ${r.head.name}` : `HEAD detached at ${short(r.head.id)}`];
    const up = r.head.type === "branch" ? r.upstream[r.head.name] : undefined;
    if (up && r.tracking[up] && headId(r)) {
      const [mine, theirs] = [ancestors(r, [headId(r)]), ancestors(r, [r.tracking[up]])];
      const ahead = [...mine].filter((x) => !theirs.has(x)).length;
      const behind = [...theirs].filter((x) => !mine.has(x)).length;
      lines.push(!ahead && !behind ? `Your branch is up to date with '${up}'.`
        : ahead && behind ? `Your branch and '${up}' have diverged,\nand have ${ahead} and ${behind} different commits each, respectively.`
        : ahead ? `Your branch is ahead of '${up}' by ${ahead} commit${ahead > 1 ? "s" : ""}.`
        : `Your branch is behind '${up}' by ${behind} commit${behind > 1 ? "s" : ""}, and can be fast-forwarded.`);
    }
    if (r.op) lines.push(`${r.op.kind} in progress${r.op.unresolved.length ? "; you have unmerged paths." : "; all conflicts fixed, ready to continue."}`);
    if (!headId(r)) lines.push("\nNo commits yet");
    const by = (k: ChangeKind[]) => s.unstaged.filter((c) => k.includes(c.kind));
    if (s.staged.length) lines.push(`\nChanges to be committed:\n${list(s.staged)}`);
    if (by(["conflict"]).length) lines.push(`\nUnmerged paths:\n${list(by(["conflict"]))}`);
    if (by(["modified", "deleted"]).length) lines.push(`\nChanges not staged for commit:\n${list(by(["modified", "deleted"]))}`);
    if (by(["untracked"]).length) lines.push(`\nUntracked files:\n${list(by(["untracked"]))}`);
    if (!s.staged.length && !s.unstaged.length) lines.push("nothing to commit, working tree clean");
    return lines.join("\n");
  },
  add: (r, argv) => {
    const a = parse(argv);
    const specs = a.flags["-A"] || a.flags["-u"] ? ["."] : [...a.rest, ...(a.paths ?? [])];
    if (!specs.length) fail("Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?");
    for (const s of specs) {
      const hits = matchPaths([...new Set([...Object.keys(r.work), ...Object.keys(r.index)])], [s]);
      if (!hits.length && s !== ".") fail(`fatal: pathspec '${s}' did not match any files`);
      const usable = hits.filter((p) => r.index[p] !== undefined || (!ignored(r, p) && !a.flags["-u"]));
      if (!usable.length && hits.includes(s)) fail(`The following paths are ignored by one of your .gitignore files:\n${s}`);
      for (const p of usable) {
        if (r.work[p] === undefined) delete r.index[p];
        else r.index[p] = r.work[p];
        if (r.op) r.op.unresolved = r.op.unresolved.filter((x) => x !== p);
      }
    }
    return "";
  },
  rm: (r, argv) => {
    const a = parse(argv);
    const hits = matchPaths(Object.keys(r.index), [...a.rest, ...(a.paths ?? [])]);
    if (!hits.length) fail(`fatal: pathspec '${a.rest[0] ?? ""}' did not match any files`);
    for (const p of hits) {
      delete r.index[p];
      if (!a.flags["--cached"]) delete r.work[p];
    }
    return hits.map((p) => `rm '${p}'`).join("\n");
  },
  commit: (r, argv) => {
    const a = parse(argv, ["-m", "--message"]);
    const msg = (a.flags["-m"] ?? a.flags["--message"]) as string | undefined;
    if (a.flags["-a"]) for (const p of Object.keys(r.index)) if (r.work[p] === undefined) delete r.index[p]; else r.index[p] = r.work[p];
    if (r.op) {
      if (r.op.kind === "rebase") fail("fatal: a rebase is in progress; use git rebase --continue");
      return continueOp(r, msg);
    }
    const cur = headId(r);
    if (a.flags["--amend"]) {
      const old = r.commits[cur ?? fail("fatal: You have nothing to amend.")];
      const c = record(r, { ...r.index }, old.parents, msg ?? old.message);
      moveHead(r, c.id);
      log(r, `commit (amend): ${title(c)}`);
      return { out: `[${branchLabel(r)} ${short(c.id)}] ${title(c)}`, fx: { kind: "commit", ids: [c.id] } };
    }
    if (same(r.index, headFiles(r)) && !a.flags["--allow-empty"]) {
      const s = status(r);
      fail(s.unstaged.length ? `no changes added to commit (use "git add")\n${list(s.unstaged)}` : "nothing to commit, working tree clean");
    }
    if (!msg) fail("Aborting commit due to empty commit message.\nhint: this simulator has no editor, so pass -m \"your message\"");
    const c = record(r, { ...r.index }, cur ? [cur] : [], msg!);
    moveHead(r, c.id);
    log(r, `commit${cur ? "" : " (initial)"}: ${title(c)}`);
    return { out: `[${branchLabel(r)}${cur ? "" : " (root-commit)"} ${short(c.id)}] ${title(c)}`, fx: { kind: "commit", ids: [c.id] } };
  },
  log: (r, argv) => {
    const a = parse(argv, ["-n"]);
    if (!headId(r)) fail(`fatal: your current branch '${branchLabel(r)}' does not have any commits yet`);
    let ids: Set<string>;
    const range = a.rest[0]?.split("..");
    if (range?.length === 2) {
      const not = ancestors(r, [resolveRev(r, range[0] || "HEAD")]);
      ids = new Set([...ancestors(r, [resolveRev(r, range[1] || "HEAD")])].filter((x) => !not.has(x)));
    } else ids = ancestors(r, a.flags["--all"] ? [headId(r), ...Object.values(r.branches), ...Object.values(r.tracking), ...Object.values(r.tags)] : [a.rest[0] ? resolveRev(r, a.rest[0]) : headId(r)]);
    const n = +(a.flags["-n"] ?? Object.keys(a.flags).find((f) => /^-\d+$/.test(f))?.slice(1) ?? 99);
    return logOrder(r, ids).slice(0, n).map((id) => {
      const c = r.commits[id];
      const refs = refsAt(r, id);
      const deco = refs.length ? ` (${refs.join(", ")})` : "";
      return a.flags["--oneline"] ? `${a.flags["--graph"] ? "* " : ""}${short(id)}${deco} ${title(c)}`
        : `commit ${id}${deco}\nAuthor: ${c.author}\n\n    ${c.message.replace(/\n/g, "\n    ")}\n`;
    }).join("\n");
  },
  show: (r, argv) => {
    const c = r.commits[resolveRev(r, parse(argv).rest[0] ?? "HEAD")];
    return `commit ${c.id}\nAuthor: ${c.author}\n\n    ${c.message}\n\n${patch(r.commits[c.parents[0]]?.files ?? {}, c.files)}`;
  },
  diff: (r, argv) => {
    const a = parse(argv);
    if (a.flags["--staged"] || a.flags["--cached"]) return patch(headFiles(r), r.index, a.rest);
    if (a.rest.length && !matchPaths(Object.keys(r.index), a.rest).length) {
      const [x, y] = a.rest[0].includes("..") ? a.rest[0].split(/\.{2,3}/) : a.rest;
      let from = resolveRev(r, x || "HEAD");
      const to = resolveRev(r, y || "HEAD");
      if (a.rest[0].includes("...")) from = mergeBase(r, from, to)!;
      return patch(r.commits[from].files, y === undefined ? r.work : r.commits[to].files);
    }
    return patch(r.index, Object.fromEntries(Object.entries(r.work).filter(([p]) => r.index[p] !== undefined)), a.rest);
  },
  branch: (r, argv) => {
    const a = parse(argv);
    if (a.flags["-d"] || a.flags["-D"]) {
      return a.rest.map((b) => {
        const id = r.branches[b] ?? fail(`error: branch '${b}' not found`);
        if (r.head.type === "branch" && r.head.name === b) fail(`error: cannot delete branch '${b}' used by worktree at '/metro'`);
        const against = r.tracking[r.upstream[b]] ?? headId(r)!;
        if (!a.flags["-D"] && !isAncestor(r, id, against)) fail(`error: the branch '${b}' is not fully merged\nhint: If you are sure you want to delete it, run 'git branch -D ${b}'`);
        delete r.branches[b];
        delete r.upstream[b];
        return `Deleted branch ${b} (was ${short(id)}).`;
      }).join("\n");
    }
    if (a.flags["-m"] || a.flags["-M"]) {
      const cur = r.head.type === "branch" ? r.head.name : "";
      const [from, to] = a.rest.length > 1 ? a.rest : [cur, a.rest[0]];
      validName(to ?? "");
      if (r.branches[to]) fail(`fatal: a branch named '${to}' already exists`);
      r.branches = Object.fromEntries(Object.entries(r.branches).map(([k, v]) => [k === from ? to : k, v]));
      if (r.upstream[from]) r.upstream[to] = r.upstream[from];
      delete r.upstream[from];
      if (cur === from) r.head = { type: "branch", name: to };
      return "";
    }
    if (a.rest[0]) {
      const id = createBranch(r, a.rest[0], a.rest[1], !!a.flags["-f"]);
      r.branches[a.rest[0]] = id ?? fail("fatal: not a valid object name: 'main'");
      return "";
    }
    const local = a.flags["-r"] ? [] : Object.keys(r.branches).sort().map((b) => (r.head.type === "branch" && r.head.name === b ? `* ${b}` : `  ${b}`));
    if (r.head.type === "detached" && !a.flags["-r"]) local.unshift(`* (HEAD detached at ${short(r.head.id)})`);
    return [...local, ...(a.flags["-r"] || a.flags["-a"] ? Object.keys(r.tracking).map((t) => `  remotes/${t}`) : [])].join("\n");
  },
  switch: (r, argv) => doSwitch(r, argv, "switch"),
  checkout: (r, argv) => {
    const a = parse(argv, ["-b", "-B"]);
    const side = a.flags["--ours"] ? "ours" : a.flags["--theirs"] ? "theirs" : null;
    const paths = a.paths ?? (side || (a.rest[0] && !r.branches[a.rest[0]] && r.index[a.rest[0]] !== undefined) ? a.rest : null);
    if (side) {
      for (const p of paths ?? []) {
        const s = r.op?.sides[p] ?? fail(`error: path '${p}' does not have our or their version`);
        if (s[side] === undefined) delete r.work[p];
        else r.work[p] = s[side]!;
      }
      return `Updated ${paths?.length ?? 0} path from the index`;
    }
    if (paths) {
      const src = a.paths && a.rest[0] ? r.commits[resolveRev(r, a.rest[0])].files : r.index;
      return `Updated ${restoreFiles(r, paths, src, { index: src !== r.index, work: true })} path from the index`;
    }
    return doSwitch(r, argv, "checkout");
  },
  restore: (r, argv) => {
    const a = parse(argv, ["-s", "--source"]);
    const src = (a.flags["-s"] ?? a.flags["--source"]) as string | undefined;
    const staged = !!(a.flags["--staged"] || a.flags["-S"]);
    const from = src ? r.commits[resolveRev(r, src)].files : staged ? headFiles(r) : r.index;
    restoreFiles(r, [...a.rest, ...(a.paths ?? [])], from, { index: staged, work: !staged || !!a.flags["--worktree"] });
    return "";
  },
  merge: (r, argv) => {
    const a = parse(argv, ["-m"]);
    if (a.flags["--abort"]) return abortOp(r, "merge");
    if (a.flags["--continue"]) return continueOp(r);
    if (r.op) fail("fatal: You have not concluded your merge (MERGE_HEAD exists).");
    return doMerge(r, a.rest[0] ?? r.upstream[branchLabel(r)] ?? fail("fatal: No remote for the current branch."), a.flags);
  },
  rebase: (r, argv) => {
    const a = parse(argv);
    if (a.flags["-i"]) fail("hint: interactive rebase has its own station: open the \"Interactive rebase\" lesson to try it visually.");
    if (a.flags["--abort"]) return abortOp(r, "rebase");
    if (a.flags["--continue"]) return continueOp(r);
    if (a.flags["--skip"]) {
      const op = r.op ?? fail("fatal: no rebase in progress");
      setTree(r, headFiles(r));
      return finishRebase(r, { ...op, message: "%s", unresolved: [], sides: {} });
    }
    if (r.op) fail("fatal: another operation is already in progress");
    if (a.rest[1]) doSwitch(r, [a.rest[1]], "switch");
    return doRebase(r, a.rest[0] ?? upstreamOf(r));
  },
  "cherry-pick": sequencer("cherry-pick"),
  revert: sequencer("revert"),
  reset: (r, argv) => {
    const a = parse(argv);
    const mode = a.flags["--hard"] ? "hard" : a.flags["--soft"] ? "soft" : "mixed";
    const paths = a.paths ?? (a.rest[0] && (r.index[a.rest[0]] !== undefined || a.rest[0] === ".") ? a.rest : a.rest[0] === "HEAD" && a.rest[1] ? a.rest.slice(1) : null);
    if (paths) {
      restoreFiles(r, paths, headFiles(r), { index: true, work: false });
      return "";
    }
    const id = resolveRev(r, a.rest[0] ?? "HEAD");
    const files = r.commits[id].files;
    if (mode === "hard") setTree(r, files);
    else if (mode === "mixed") r.index = { ...files };
    r.op = null;
    moveHead(r, id);
    log(r, `reset: moving to ${a.rest[0] ?? "HEAD"}`);
    if (mode === "hard") return `HEAD is now at ${short(id)} ${title(r.commits[id])}`;
    const un = status(r).unstaged.filter((c) => c.kind !== "untracked");
    return mode === "mixed" && un.length ? `Unstaged changes after reset:\n${un.map((c) => `${c.kind[0].toUpperCase()}\t${c.path}`).join("\n")}` : "";
  },
  stash: (r, argv) => {
    const [sub, ...rest] = argv[0] && !argv[0].startsWith("-") ? argv : ["push", ...argv];
    const a = parse(rest, ["-m"]);
    const at = +(/\d+/.exec(a.rest[0] ?? "")?.[0] ?? 0);
    const entry = () => r.stash[at] ?? fail("error: No stash entries found.");
    if (sub === "list") return r.stash.map((s, i) => `stash@{${i}}: ${s.message}`).join("\n");
    if (sub === "drop") {
      entry();
      r.stash.splice(at, 1);
      return `Dropped stash@{${at}}`;
    }
    if (sub === "push") {
      const all = a.flags["-u"] || a.flags["--include-untracked"];
      const untracked = Object.fromEntries(status(r).unstaged.filter((c) => c.kind === "untracked").map((c) => [c.path, r.work[c.path]]));
      if (!headId(r)) fail("fatal: You do not have the initial commit yet");
      if (!dirty(r) && !(all && Object.keys(untracked).length)) return "No local changes to save";
      const on = `${r.head.type === "branch" ? r.head.name : "(no branch)"}`;
      const message = typeof a.flags["-m"] === "string" ? `On ${on}: ${a.flags["-m"]}` : `WIP on ${on}: ${short(headId(r)!)} ${title(r.commits[headId(r)!])}`;
      const work = Object.fromEntries(Object.entries(r.work).filter(([p]) => r.index[p] !== undefined));
      r.stash.unshift({ message, base: headId(r)!, index: { ...r.index }, work, untracked: all ? untracked : {} });
      setTree(r, headFiles(r));
      if (all) for (const p of Object.keys(untracked)) delete r.work[p];
      return { out: `Saved working directory and index state ${message}`, fx: { kind: "stash" } };
    }
    if (sub === "pop" || sub === "apply") {
      const s = entry();
      if (dirty(r)) fail("error: Your local changes would be overwritten by merge. Commit or stash them first.");
      if (Object.keys(s.untracked).some((p) => r.work[p] !== undefined)) fail("error: could not restore untracked files from stash");
      const m = mergeTrees(r.commits[s.base].files, headFiles(r), s.work, ["Updated upstream", "Stashed changes"]);
      if (m.conflicts.length) fail(`${conflictText(m.conflicts)}\nThe stash entry is kept in case you need it again.\nhint: the simulator leaves your files untouched here; real Git would write conflict markers.`);
      // Existing files come back unstaged; brand new ones come back staged.
      const index = { ...r.index };
      for (const p of Object.keys(m.files)) if (index[p] === undefined) index[p] = m.files[p];
      const others = Object.fromEntries(Object.entries(r.work).filter(([p]) => r.index[p] === undefined));
      r.work = { ...others, ...m.files, ...s.untracked };
      r.index = index;
      if (sub === "pop") r.stash.splice(at, 1);
      return { out: sub === "pop" ? `Dropped stash@{${at}}. Your changes are back.` : "Your changes are back. The stash entry was kept.", fx: { kind: "unstash" } };
    }
    return fail(`fatal: unknown subcommand: ${sub}`);
  },
  tag: (r, argv) => {
    const a = parse(argv, ["-m"]);
    if (a.flags["-d"]) {
      for (const t of a.rest) delete r.tags[r.tags[t] ? t : fail(`error: tag '${t}' not found.`)];
      return `Deleted tag '${a.rest[0]}'`;
    }
    if (!a.rest[0]) return Object.keys(r.tags).sort().join("\n");
    if (r.tags[a.rest[0]]) fail(`fatal: tag '${a.rest[0]}' already exists`);
    r.tags[validName(a.rest[0])] = resolveRev(r, a.rest[1] ?? "HEAD");
    return "";
  },
  reflog: (r) => r.reflog.map((e, i) => `${short(e.id)} HEAD@{${i}}: ${e.note}`).join("\n"),
  remote: (r, argv) => {
    if (argv[0] === "add") {
      if (r.remote) fail("error: remote origin already exists.");
      if (argv[1] !== "origin" || !argv[2]) fail("usage: git remote add origin <url>");
      r.remote = { url: argv[2], branches: {}, tags: {} };
      return "";
    }
    return r.remote ? (argv[0] === "-v" ? `origin\t${r.remote.url} (fetch)\norigin\t${r.remote.url} (push)` : "origin") : "";
  },
  fetch: (r) => doFetch(r),
  pull: (r, argv) => {
    const a = parse(argv);
    if (r.op) fail("error: Pulling is not possible because you have unmerged files.");
    const got = doFetch(r);
    const up = a.rest[1] ? `origin/${a.rest[1]}` : upstreamOf(r);
    const [cur, theirs] = [headId(r), r.tracking[up] ?? fail(`fatal: couldn't find remote ref ${up}`)];
    const diverged = cur && !isAncestor(r, cur, theirs) && !isAncestor(r, theirs, cur);
    if (diverged && !a.flags["--rebase"] && !a.flags["-r"] && !a.flags["--no-rebase"] && !a.flags["--ff-only"])
      return { out: `${got.out}\nhint: You have divergent branches and need to specify how to reconcile them.\nhint:   git pull --no-rebase  # merge\nhint:   git pull --rebase     # rebase\nhint:   git pull --ff-only    # fast-forward only\nfatal: Need to specify how to reconcile divergent branches.`.trim(), fx: got.fx };
    const res = diverged && (a.flags["--rebase"] || a.flags["-r"]) ? doRebase(r, up) : doMerge(r, up, a.flags, "pull");
    const done = typeof res === "string" ? { out: res } : res;
    return { out: [got.out, done.out].filter(Boolean).join("\n"), fx: "fx" in done && done.fx?.kind === "conflict" ? done.fx : got.fx };
  },
  push: (r, argv) => {
    const a = parse(argv);
    const remote = needRemote(r);
    if (a.flags["--delete"] || a.flags["-d"]) {
      const b = a.rest[1] ?? "";
      if (!remote.branches[b]) fail(`error: unable to delete '${b}': remote ref does not exist`);
      delete remote.branches[b];
      delete r.tracking[`origin/${b}`];
      return ` - [deleted]         ${b}`;
    }
    if (a.flags["--tags"] || (a.rest[1] && r.tags[a.rest[1]])) {
      const tags = a.flags["--tags"] ? Object.keys(r.tags) : [a.rest[1]];
      for (const t of tags) remote.tags[t] = r.tags[t];
      return { out: tags.map((t) => ` * [new tag]         ${t} -> ${t}`).join("\n"), fx: { kind: "push", count: 1 } };
    }
    const cur = r.head.type === "branch" ? r.head.name : a.rest[1] ? "" : fail("fatal: You are not currently on a branch.");
    const [src, dst] = a.rest[1] ? [a.rest[1].split(":")[0], a.rest[1].split(":").pop()!] : [cur, r.upstream[cur]?.replace("origin/", "") ?? cur];
    if (!a.rest[1] && !r.upstream[cur] && !a.flags["-u"]) fail(`fatal: The current branch ${cur} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push -u origin ${cur}`);
    const id = r.branches[src] ?? (src ? resolveRev(r, src) : undefined) ?? fail(`error: src refspec ${src} does not match any`);
    const there = remote.branches[dst];
    if (a.flags["-u"] || a.flags["--set-upstream"]) r.upstream[src] = `origin/${dst}`;
    if (there === id) return "Everything up-to-date";
    const force = a.flags["--force"] || a.flags["-f"];
    const lease = a.flags["--force-with-lease"];
    if (lease && there && there !== r.tracking[`origin/${dst}`]) fail(`To ${remote.url}\n ! [rejected]        ${src} -> ${dst} (stale info)\nerror: failed to push some refs`);
    if (there && !force && !lease && !isAncestor(r, there, id)) {
      const known = ancestors(r, Object.values(r.tracking)).has(there);
      fail(`To ${remote.url}\n ! [rejected]        ${src} -> ${dst} (${known ? "non-fast-forward" : "fetch first"})\nerror: failed to push some refs\nhint: the remote contains work that you do not have locally.\nhint: integrate it first, for example with 'git pull --rebase'.`);
    }
    const had = ancestors(r, Object.values(remote.branches));
    const count = [...ancestors(r, [id])].filter((c) => !had.has(c)).length;
    remote.branches[dst] = id;
    r.tracking[`origin/${dst}`] = id;
    const line = !there ? ` * [new branch]      ${src} -> ${dst}` : isAncestor(r, there, id) ? `   ${short(there)}..${short(id)}  ${src} -> ${dst}` : ` + ${short(there)}...${short(id)} ${src} -> ${dst} (forced update)`;
    return { out: `To ${remote.url}\n${line}`, fx: { kind: "push", count } };
  },
};

/** Not Git: things that happen around you, used to stage realistic situations. */
const world: Record<string, Handler> = {
  /** teammate push "message" file "content" [branch] */
  teammate: (r, [, message = "Update docs", file = "TEAM.md", content = "team notes", branch = "main"]) => {
    const remote = needRemote(r);
    const tip = remote.branches[branch] ?? remote.branches.main;
    const old = r.commits[tip]?.files ?? {};
    const c = record(r, { ...old, [file]: (old[file] ?? "") + content + "\n" }, tip ? [tip] : [], message, MATE);
    remote.branches[branch] = c.id;
    return `Asha pushed "${message}" to ${branch} on the server.`;
  },
  touch: (r, argv) => {
    if (!argv.length) fail("touch: missing file operand");
    for (const f of argv) r.work[f] ??= "";
    return "";
  },
  rm: (r, argv) => {
    for (const f of argv.filter((x) => !x.startsWith("-"))) {
      if (r.work[f] === undefined) fail(`rm: cannot remove '${f}': No such file or directory`);
      delete r.work[f];
    }
    return "";
  },
  ls: (r) => Object.keys(r.work).sort().join("  "),
  cat: (r, [f]) => r.work[f]?.replace(/\n$/, "") ?? fail(`cat: ${f}: No such file or directory`),
  echo: (r, argv) => {
    const at = argv.findIndex((x) => x === ">" || x === ">>");
    if (at < 0) return argv.join(" ");
    const file = argv[at + 1] ?? fail("syntax error near unexpected token `newline'");
    const text = argv.slice(0, at).join(" ").replace(/\\n/g, "\n") + "\n";
    r.work[file] = argv[at] === ">>" ? (r.work[file] ?? "") + text : text;
    return "";
  },
};

export const GIT_COMMANDS = Object.keys(git);
export const SHELL_COMMANDS = Object.keys(world);

export function tokenize(line: string): string[] {
  const out: string[] = [];
  const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(>>?)|([^\s"'>]+)/g;
  let end = -1;
  for (const m of line.matchAll(re)) {
    const v = m[1]?.replace(/\\(["\\])/g, "$1") ?? m[2] ?? m[3] ?? m[4];
    // `--source="x"` style: glue onto the previous token when there was no space.
    if (m.index === end && !m[3] && out.length && ![">", ">>"].includes(out[out.length - 1])) out[out.length - 1] += v;
    else out.push(v);
    end = m.index + m[0].length;
  }
  return out;
}

/** Runs one command. Never mutates `repo`; a failed command returns it unchanged. */
export function run(repo: Repo, line: string): Result {
  const [cmd, ...argv] = tokenize(line.trim());
  if (!cmd) return { repo, out: "", ok: true };
  const next = structuredClone(repo);
  try {
    let res: Out;
    if (cmd === "git") {
      const [sub, ...rest] = argv;
      if (!sub || sub === "help" || sub === "--help") return { repo, ok: true, out: `Commands you can use here:\n${GIT_COMMANDS.map((c) => `git ${c}`).join(", ")}` };
      if (sub === "--version") return { repo, ok: true, out: "git version 2.x (GitLearningWithSJ simulator)" };
      const h = Object.hasOwn(git, sub) ? git[sub] : fail(`git: '${sub}' is not available in this simulator. Try: git help`);
      if (!next.initialized && !["init", "clone", "config"].includes(sub)) fail("fatal: not a git repository (or any of the parent directories): .git");
      res = h(next, rest);
    } else res = (Object.hasOwn(world, cmd) ? world[cmd] : fail(`${cmd}: command not found. Try git, touch, echo, cat, ls or rm.`))(next, argv);
    return typeof res === "string" ? { repo: next, out: res, ok: true } : { repo: next, ok: true, ...res };
  } catch (e) {
    if (e instanceof GitError) return { repo, out: e.message, ok: false };
    throw e;
  }
}

export function runAll(repo: Repo, lines: string[]): Result {
  let res: Result = { repo, out: "", ok: true };
  const outs: string[] = [];
  for (const l of lines) {
    const next = run(res.repo, l);
    if (next.out) outs.push(next.out);
    res = { ...next, fx: next.fx ?? res.fx, ok: res.ok && next.ok };
  }
  return { ...res, out: outs.join("\n") };
}

/** A server that already holds a small project, ready to be cloned. */
export function seedRemote(): Repo {
  const r = emptyRepo();
  r.remote = { url: REMOTE_URL, branches: {}, tags: {} };
  for (const [msg, file, text] of [["Create project", "README.md", "# Metro"], ["Add timetable", "times.txt", "08:00 first train"]]) {
    Object.assign(r, run(r, `teammate push "${msg}" ${file} "${text}"`).repo);
  }
  return r;
}
