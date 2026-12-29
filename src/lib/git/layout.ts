import { ancestors, headId, short } from "./engine";
import type { Repo } from "./types";

export type RefKind = "head" | "branch" | "remote" | "tag";
export interface GNode { id: string; x: number; y: number; lane: number; ghost: boolean; merge: boolean; label: string; mine: boolean }
export interface GEdge { key: string; d: string; lane: number; ghost: boolean }
export interface GRef { key: string; name: string; kind: RefKind; x: number; y: number; w: number; lane: number; current: boolean }
export interface GraphLayout { nodes: GNode[]; edges: GEdge[]; refs: GRef[]; width: number; height: number; headX: number }

const ROW = 24;
const R = 13;
const pill = (name: string, kind: RefKind) => Math.round(name.length * 7 + (kind === "tag" ? 26 : 18));

/** Turns a repository into metro geometry: columns are depth in history, lanes are lines. */
export function layoutGraph(r: Repo, view: "local" | "remote"): GraphLayout {
  const local = view === "local";
  const heads = local ? r.branches : r.remote?.branches ?? {};
  const tags = local ? r.tags : r.remote?.tags ?? {};
  const tracking = local ? r.tracking : {};
  const head = local ? headId(r) : undefined;
  const trunk = heads.main ? "main" : heads.master ? "master" : Object.keys(heads)[0];
  const others = Object.keys(heads).filter((b) => b !== trunk);

  const live = ancestors(r, [...Object.values(heads), ...Object.values(tags), ...Object.values(tracking), head]);
  const all = local ? ancestors(r, [...live, ...r.reflog.map((e) => e.id)]) : live;

  const depth = new Map<string, number>();
  const measure = (id: string): number => {
    if (!depth.has(id)) depth.set(id, Math.max(-1, ...r.commits[id].parents.filter((p) => all.has(p)).map(measure)) + 1);
    return depth.get(id)!;
  };
  all.forEach(measure);

  // A merged commit keeps its lane busy until the merge that uses it.
  const joinedAt = new Map<string, number>();
  for (const id of all) for (const p of r.commits[id].parents.slice(1)) joinedAt.set(p, Math.max(joinedAt.get(p) ?? 0, depth.get(id)!));

  /* Lanes: each seed claims its unclaimed first-parent chain. */
  const lane = new Map<string, number>();
  const taken: [number, number][][] = [];
  const free = (l: number, a: number, b: number) => !(taken[l] ?? []).some(([x, y]) => a <= y && x <= b);
  const claim = (tip: string | undefined, own: boolean) => {
    const chain: string[] = [];
    for (let id = tip; id && all.has(id) && !lane.has(id); id = r.commits[id].parents[0]) chain.push(id);
    if (!chain.length) return;
    const root = r.commits[chain[chain.length - 1]].parents[0];
    const from = root !== undefined && depth.has(root) ? depth.get(root)! + 1 : 0;
    const to = Math.max(depth.get(chain[0])!, ...chain.map((id) => (joinedAt.get(id) ?? 0) - 1));
    let l = root !== undefined && lane.has(root) ? lane.get(root)! : 0;
    if (!(taken.length === 0 || (!own && free(l, from, to)))) {
      l = 1;
      while (!free(l, from, to)) l++;
    }
    (taken[l] ??= []).push([from, to]);
    chain.forEach((id) => lane.set(id, l));
    for (const id of chain) r.commits[id].parents.slice(1).forEach((p) => pending.push(p));
  };
  const pending: string[] = [];
  if (trunk) {
    claim(heads[trunk], true);
    claim(tracking[`origin/${trunk}`], false);
  }
  others.forEach((b) => claim(heads[b], true));
  Object.values(tracking).forEach((id) => claim(id, false));
  Object.values(tags).forEach((id) => claim(id, false));
  claim(head, false);
  while (pending.length) {
    claim(pending.shift(), true);
  }
  if (local) r.reflog.forEach((e) => claim(e.id, true));

  /* Refs stack above their commit. */
  const stack = new Map<string, { name: string; kind: RefKind; current: boolean }[]>();
  const put = (id: string | undefined, name: string, kind: RefKind, current = false) => {
    if (id && all.has(id)) stack.set(id, [...(stack.get(id) ?? []), { name, kind, current }]);
  };
  Object.entries(tags).forEach(([n, id]) => put(id, n, "tag"));
  Object.entries(tracking).forEach(([n, id]) => put(id, n, "remote"));
  Object.entries(heads).forEach(([n, id]) => put(id, n, "branch", local && r.head.type === "branch" && r.head.name === n));
  stack.forEach((s) => s.sort((a, b) => +a.current - +b.current));
  // HEAD always rides on top of what it points at.
  stack.forEach((s, id) => {
    if (id === head) stack.set(id, [...s, { name: "HEAD", kind: "head", current: true }]);
  });
  if (head && !stack.has(head)) put(head, "HEAD", "head", true);

  const lanes = Math.max(0, ...lane.values()) + 1;
  const tall = Array.from({ length: lanes }, () => 0);
  stack.forEach((s, id) => (tall[lane.get(id)!] = Math.max(tall[lane.get(id)!], s.length)));
  const ys: number[] = [];
  for (let l = 0, y = 8; l < lanes; l++) {
    y += tall[l] * ROW + R + 6;
    ys.push(y);
    y += R + 42;
  }

  const widest = Math.max(0, ...[...stack.values()].flat().map((s) => pill(s.name, s.kind)));
  const crowded = [...stack.keys()].some((a) => [...stack.keys()].some((b) => a !== b && lane.get(a) === lane.get(b) && Math.abs(depth.get(a)! - depth.get(b)!) === 1));
  const col = crowded ? Math.min(170, Math.max(96, widest + 10)) : 96;
  const pad = Math.max(56, widest / 2 + 8);
  const X = (id: string) => pad + depth.get(id)! * col;
  const Y = (id: string) => ys[lane.get(id)!];

  const nodes: GNode[] = [...all].map((id) => {
    const c = r.commits[id];
    return { id, x: X(id), y: Y(id), lane: lane.get(id)!, ghost: !live.has(id), merge: c.parents.length > 1, label: c.message.split("\n")[0].replace(/^Merge (?:remote-tracking )?branch '([^']+)'.*/, "Merge $1"), mine: c.author.startsWith("You") };
  });
  const edges: GEdge[] = nodes.flatMap((n) =>
    r.commits[n.id].parents.filter((p) => all.has(p)).map((p, i) => {
      const [px, py, cx, cy] = [X(p), Y(p), n.x, n.y];
      const slope = Math.min(Math.abs(cy - py), col - 36);
      const joining = i > 0;
      const a = joining ? cx - 18 - slope : px + 18;
      const b = joining ? cx - 18 : px + 18 + slope;
      return { key: `${p}-${n.id}`, lane: joining ? lane.get(p)! : n.lane, ghost: n.ghost, d: `M${px} ${py}L${a} ${py}L${b} ${cy}L${cx} ${cy}` };
    }));
  const refs: GRef[] = [...stack].flatMap(([id, s]) =>
    s.map((ref, i) => ({ ...ref, key: `${ref.kind}:${ref.name}`, x: X(id), y: Y(id) - R - 16 - i * ROW, w: pill(ref.name, ref.kind), lane: lane.get(id)! })));

  return {
    nodes, edges, refs,
    width: pad * 2 + Math.max(0, ...depth.values()) * col,
    height: (ys[lanes - 1] ?? 0) + R + 38,
    headX: head ? X(head) : 0,
  };
}

export { short };
