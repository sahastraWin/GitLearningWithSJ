/** path -> full text content */
export type Files = Record<string, string>;

export interface Commit {
  id: string;
  tree: string;
  parents: string[];
  message: string;
  author: string;
  time: number;
  files: Files;
}

export type Head = { type: "branch"; name: string } | { type: "detached"; id: string };

export interface StashEntry {
  message: string;
  base: string;
  index: Files;
  work: Files;
  untracked: Files;
}

/** A merge, rebase, cherry-pick or revert that stopped on a conflict. */
export interface PendingOp {
  kind: "merge" | "rebase" | "cherry-pick" | "revert";
  message: string;
  /** Extra parent for the commit that finishes a merge. */
  mergeParent?: string;
  /** Commits still to replay after the current one. */
  todo: string[];
  origHead: Head;
  origId: string;
  sides: Record<string, { ours?: string; theirs?: string }>;
  unresolved: string[];
}

export interface Remote {
  url: string;
  branches: Record<string, string>;
  tags: Record<string, string>;
}

export interface Repo {
  initialized: boolean;
  /** Object pool shared by the local repository and the simulated server. */
  commits: Record<string, Commit>;
  branches: Record<string, string>;
  tags: Record<string, string>;
  head: Head;
  index: Files;
  work: Files;
  reflog: { id: string; note: string }[];
  stash: StashEntry[];
  /** Server side copy. */
  remote: Remote | null;
  /** origin/x as last seen by this machine. */
  tracking: Record<string, string>;
  upstream: Record<string, string>;
  op: PendingOp | null;
  tick: number;
}

/** What just happened, so the stage can animate it. */
export type Fx =
  | { kind: "push" | "fetch"; count: number }
  | { kind: "commit"; ids: string[] }
  | { kind: "stash" | "unstash" }
  | { kind: "conflict" };

export interface Result {
  repo: Repo;
  out: string;
  ok: boolean;
  fx?: Fx;
}
