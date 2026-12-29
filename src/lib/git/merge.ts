import type { Files } from "./types";

const lines = (s: string | undefined) => (s ? s.replace(/\n$/, "").split("\n") : []);
const text = (l: string[]) => (l.length ? l.join("\n") + "\n" : "");

/** For every line of `a`, the matching line index in `b`, or -1 (longest common subsequence). */
export function matchLines(a: string[], b: string[]): number[] {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const m = new Array<number>(a.length).fill(-1);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) m[i++] = j++;
    else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  return m;
}

export interface DiffLine {
  kind: "same" | "add" | "del";
  text: string;
}

export function diffLines(before: string | undefined, after: string | undefined): DiffLine[] {
  const a = lines(before);
  const b = lines(after);
  const m = matchLines(a, b);
  const out: DiffLine[] = [];
  let j = 0;
  a.forEach((line, i) => {
    if (m[i] < 0) return void out.push({ kind: "del", text: line });
    while (j < m[i]) out.push({ kind: "add", text: b[j++] });
    out.push({ kind: "same", text: line });
    j++;
  });
  while (j < b.length) out.push({ kind: "add", text: b[j++] });
  return out;
}

const eq = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Three-way merge of one file, line based, with Git style conflict markers. */
export function mergeText(base: string | undefined, ours: string, theirs: string, labels: [string, string]) {
  const [o, a, b] = [lines(base), lines(ours), lines(theirs)];
  const ma = matchLines(o, a);
  const mb = matchLines(o, b);
  const out: string[] = [];
  let conflict = false;
  let [io, ia, ib] = [0, 0, 0];
  const flush = (eo: number, ea: number, eb: number) => {
    const [co, ca, cb] = [o.slice(io, eo), a.slice(ia, ea), b.slice(ib, eb)];
    if (eq(ca, cb) || eq(cb, co)) out.push(...ca);
    else if (eq(ca, co)) out.push(...cb);
    else {
      conflict = true;
      // Shared head and tail lines stay outside the markers, as Git does.
      let h = 0;
      while (h < ca.length && h < cb.length && ca[h] === cb[h]) h++;
      let t = 0;
      while (t < ca.length - h && t < cb.length - h && ca[ca.length - 1 - t] === cb[cb.length - 1 - t]) t++;
      out.push(
        ...ca.slice(0, h),
        `<<<<<<< ${labels[0]}`, ...ca.slice(h, ca.length - t),
        "=======", ...cb.slice(h, cb.length - t),
        `>>>>>>> ${labels[1]}`,
        ...ca.slice(ca.length - t),
      );
    }
  };
  for (let i = 0; i < o.length; i++) {
    if (ma[i] < 0 || mb[i] < 0) continue;
    flush(i, ma[i], mb[i]);
    out.push(o[i]);
    [io, ia, ib] = [i + 1, ma[i] + 1, mb[i] + 1];
  }
  flush(o.length, a.length, b.length);
  return { text: text(out), conflict };
}

export function mergeTrees(base: Files, ours: Files, theirs: Files, labels: [string, string]) {
  const files: Files = {};
  const conflicts: string[] = [];
  const sides: Record<string, { ours?: string; theirs?: string }> = {};
  for (const p of new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)])) {
    const [o, a, b] = [base[p], ours[p], theirs[p]];
    let result: string | undefined;
    if (a === b || b === o) result = a;
    else if (a === o) result = b;
    else {
      sides[p] = { ours: a, theirs: b };
      if (a === undefined || b === undefined) {
        conflicts.push(p);
        result = a ?? b;
      } else {
        const m = mergeText(o, a, b, labels);
        result = m.text;
        if (m.conflict) conflicts.push(p);
      }
    }
    if (result !== undefined) files[p] = result;
  }
  return { files, conflicts, sides };
}
