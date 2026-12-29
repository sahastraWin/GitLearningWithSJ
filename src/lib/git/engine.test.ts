import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EPOCH, ancestors, emptyRepo, headId, logOrder, run, seedRemote, status, tokenize } from "./engine";
import type { Repo } from "./types";

/**
 * Differential tests: every scenario runs in the simulator and in the real git binary,
 * and both must agree on history, tree hashes, refs, status and files on disk.
 */
async function realGit(dir: string, args: string[], tick: number) {
  const date = `${EPOCH + tick * 60} +0000`;
  return new Promise<{ ok: boolean; out: string }>((done) =>
    execFile("git", args, {
      cwd: dir,
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(dir, ".git", "none"), GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_EDITOR: "true",
        GIT_AUTHOR_NAME: "You", GIT_AUTHOR_EMAIL: "you@example.com", GIT_COMMITTER_NAME: "You", GIT_COMMITTER_EMAIL: "you@example.com" },
    }, (err, stdout, stderr) => done({ ok: !err, out: stdout + stderr })));
}

const snapshot = (r: Repo) => ({
  files: r.work,
  head: r.head.type === "branch" ? r.head.name : "detached",
  refs: Object.fromEntries([...Object.entries(r.branches), ...Object.entries(r.tags)].sort().map(([n, id]) => [n, r.commits[id].tree])),
  history: Object.fromEntries(Object.entries(r.branches).map(([b, id]) => [b, logOrder(r, ancestors(r, [id])).map((c) => `${r.commits[c].tree} ${r.commits[c].parents.length} ${r.commits[c].message.split("\n")[0]}`).sort()])),
  staged: status(r).staged.map((c) => c.path).sort(),
  unstaged: status(r).unstaged.map((c) => c.path).sort(),
});

async function realSnapshot(dir: string): Promise<ReturnType<typeof snapshot>> {
  const g = async (...a: string[]) => (await realGit(dir, a, 0)).out.replace(/\n$/, "");
  const [names, headRef, porcelain, entries] = await Promise.all([
    g("for-each-ref", "--format=%(refname)", "refs/heads", "refs/tags"),
    g("symbolic-ref", "-q", "--short", "HEAD"),
    g("status", "--porcelain", "-uall"),
    readdir(dir),
  ]);
  const refNames = names.split("\n").filter(Boolean);
  const refs = await Promise.all(refNames.map(async (n) => [n.split("/").slice(2).join("/"), await g("rev-parse", `${n}^{tree}`)] as const));
  const history = await Promise.all(refNames.filter((n) => n.startsWith("refs/heads/")).map(async (n) => [n.slice(11), (await g("log", "--format=%T|%P|%s", n)).split("\n").map((l) => {
    const [t, p, ...s] = l.split("|");
    return `${t} ${p ? p.split(" ").length : 0} ${s.join("|")}`;
  }).sort()] as const));
  const st = porcelain.split("\n").filter(Boolean).map((l) => ({ x: l[0], y: l[1], p: l.slice(3) }));
  const unmerged = (s: { x: string; y: string }) => s.x === "U" || s.y === "U" || (s.x === "A" && s.y === "A");
  return {
    files: Object.fromEntries(await Promise.all(entries.filter((f) => f !== ".git").map(async (f) => [f, await readFile(path.join(dir, f), "utf8")]))),
    head: headRef || "detached",
    refs: Object.fromEntries(refs.sort(([a], [b]) => (a < b ? -1 : 1))),
    history: Object.fromEntries(history),
    staged: st.filter((s) => !unmerged(s) && s.x !== " " && s.x !== "?").map((s) => s.p).sort(),
    unstaged: st.filter((s) => unmerged(s) || s.y !== " ").map((s) => s.p).sort(),
  };
}

const base = ["git init", "echo one > a.txt", "echo two >> a.txt", "echo three >> a.txt", "git add .", 'git commit -m "c1"'];
const fork = [...base, "git switch -c feature", "echo f > f.txt", "git add .", 'git commit -m "f1"', "echo f2 >> f.txt", 'git commit -am "f2"', "git switch main", "echo m > m.txt", "git add .", 'git commit -m "m1"'];
const clash = [...base, "git switch -c feature", 'echo "one\\nFEATURE\\nthree" > a.txt', 'git commit -am "f1"', "echo x > x.txt", "git add .", 'git commit -m "f2"', "git switch main", 'echo "one\\nMAIN\\nthree" > a.txt', 'git commit -am "m1"'];

const scenarios: Record<string, string[]> = {
  "stage, edit again, commit": ["git init", "echo a > a.txt", "git add a.txt", "echo b >> a.txt", "touch b.txt", 'git commit -m "first"'],
  "unstage and discard": [...base, "echo x >> a.txt", "git add .", "echo y >> a.txt", "git restore a.txt", "git restore --staged a.txt"],
  "gitignore": ["git init", "echo k > .env", "echo n > note.log", 'echo ".env\\n*.log\\n!keep.log" > .gitignore', "touch keep.log", "git add .", 'git commit -m "x"', "echo z >> keep.log"],
  "ignored but tracked, then rm --cached": [...base, "echo a.txt > .gitignore", "echo z >> a.txt", "git add .gitignore", "git rm --cached a.txt", 'git commit -m "untrack"'],
  "commit -am skips new files": [...base, "echo q >> a.txt", "touch new.txt", 'git commit -am "c2"'],
  "amend": [...base, "echo q > q.txt", "git add .", 'git commit --amend -m "better"'],
  "fast-forward": [...base, "git switch -c feature", "echo f > f.txt", "git add .", 'git commit -m "f1"', "git switch main", "git merge feature", "git branch -d feature"],
  "no-ff": [...base, "git switch -c feature", "echo f > f.txt", "git add .", 'git commit -m "f1"', "git switch main", "git merge --no-ff feature"],
  "three-way merge": [...fork, "git merge feature"],
  "ff-only refuses": [...fork, "git merge --ff-only feature"],
  "squash merge": [...fork, "git merge --squash feature", 'git commit -m "all"', "git branch -d feature"],
  "merge into feature names the branch": [...fork, "git switch feature", "git merge main"],
  "both sides edit different lines": [...base, "git switch -c feature", 'echo "ONE\\ntwo\\nthree" > a.txt', 'git commit -am "f1"', "git switch main", 'echo "one\\ntwo\\nTHREE" > a.txt', 'git commit -am "m1"', "git merge feature"],
  "conflict markers": [...clash, "git merge feature"],
  "conflict then commit refused": [...clash, "git merge feature", 'git commit -m "no"'],
  "conflict resolved": [...clash, "git merge feature", 'echo "one\\nBOTH\\nthree" > a.txt', "git add a.txt", 'git commit -m "resolved"'],
  "conflict take theirs": [...clash, "git merge feature", "git checkout --theirs a.txt", "git add a.txt", 'git commit -m "resolved"'],
  "conflict aborted": [...clash, "git merge feature", "git merge --abort"],
  "modify vs delete": [...base, "git switch -c feature", "git rm a.txt", 'git commit -m "gone"', "git switch main", "echo z >> a.txt", 'git commit -am "m1"', "git merge feature"],
  "rebase": [...fork, "git switch feature", "git rebase main"],
  "rebase then fast-forward": [...fork, "git switch feature", "git rebase main", "git switch main", "git merge feature"],
  "rebase conflict continue": [...clash, "git switch feature", "git rebase main", 'echo "one\\nBOTH\\nthree" > a.txt', "git add a.txt", "git rebase --continue"],
  "rebase conflict skip": [...clash, "git switch feature", "git rebase main", "git rebase --skip"],
  "rebase conflict abort": [...clash, "git switch feature", "git rebase main", "git rebase --abort"],
  "rebase refuses dirty tree": [...fork, "git switch feature", "echo d >> f.txt", "git rebase main"],
  "rebase flattens merges": [...fork, "git switch feature", "git merge main", "git switch main", "echo k > k.txt", "git add .", 'git commit -m "m2"', "git switch feature", "git rebase main"],
  "cherry-pick": [...fork, "git cherry-pick feature~1"],
  "cherry-pick conflict": [...clash, "git cherry-pick feature~1", 'echo "one\\nBOTH\\nthree" > a.txt', "git add .", "git cherry-pick --continue"],
  "revert": [...base, "echo q > q.txt", "git add .", 'git commit -m "c2"', "echo r > r.txt", "git add .", 'git commit -m "c3"', "git revert --no-edit HEAD~1"],
  "revert a merge": [...fork, "git merge feature", "git revert --no-edit -m 1 HEAD"],
  "reset soft": [...fork, "git reset --soft HEAD~1"],
  "reset mixed": [...fork, "git reset HEAD~1"],
  "reset hard keeps untracked": [...fork, "touch u.txt", "git reset --hard HEAD~1"],
  "reflog rescue": [...fork, "git reset --hard HEAD~1", "git branch saved HEAD@{1}"],
  "switch carries edits": [...fork, "echo z >> a.txt", "git switch feature"],
  "switch refuses to overwrite": [...clash, "echo z >> a.txt", "git switch feature"],
  "switch refuses untracked overwrite": [...fork, "echo mine > f.txt", "git switch feature"],
  "switch dash": [...fork, "git switch feature", "git switch -"],
  "detached work rescued": [...fork, "git switch --detach HEAD~1", "echo d > d.txt", "git add .", 'git commit -m "loose"', "git switch -c rescue"],
  "switch to a hash needs --detach": [...fork, "git switch HEAD~1"],
  "stash round trip": [...fork, "echo z >> a.txt", "git add a.txt", "touch u.txt", "git stash", "git switch feature", "git stash pop"],
  "stash untracked and new staged": [...fork, "touch u.txt", "echo s > s.txt", "git add s.txt", "git stash push -u -m wip", "git stash apply"],
  "tags": [...fork, 'git tag -a v1.0 -m "one"', "git switch feature", "git tag light", "git tag -d light"],
  "branch -d refuses unmerged": [...fork, "git branch -d feature"],
  "branch -D and rename": [...fork, "git branch -D feature", "git branch -m trunk"],
  "nothing to commit": [...base, 'git commit -m "again"'],
};

async function compare(cmds: string[]) {
  const dir = await mkdtemp(path.join(tmpdir(), "gitsim-"));
  try {
    let r = emptyRepo();
    for (const cmd of cmds) {
      const res = run(r, cmd);
      const [bin, ...argv] = tokenize(cmd);
      let real = { ok: true, out: "" };
      if (bin === "git") {
        real = await realGit(dir, argv[0] === "init" ? ["init", "-b", "main"] : argv, r.tick + 1);
        // Real git signals a conflict through its exit code; the simulator reports it as a completed step.
        const expected = res.fx?.kind === "conflict" ? false : res.ok;
        expect({ cmd, ok: real.ok, out: real.ok === expected ? "" : real.out }).toEqual({ cmd, ok: expected, out: "" });
      } else {
        const at = argv.findIndex((x) => x.startsWith(">"));
        if (bin === "touch") await appendFile(path.join(dir, argv[0]), "");
        else await (argv[at] === ">" ? writeFile : appendFile)(path.join(dir, argv[at + 1]), argv.slice(0, at).join(" ").replace(/\\n/g, "\n") + "\n");
      }
      r = res.repo;
    }
    expect(snapshot(r)).toEqual(await realSnapshot(dir));
    return { r, dir, head: (await realGit(dir, ["rev-parse", "HEAD"], 0)).out.trim() };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe.concurrent("matches real git", () => {
  for (const [name, cmds] of Object.entries(scenarios)) it(name, () => compare(cmds), 60_000);
  it("produces byte-identical commit hashes", async () => {
    const { r, head } = await compare([...fork, "git merge feature"]);
    expect(headId(r)).toBe(head);
  }, 60_000);
});

describe("remotes", () => {
  const go = (r: Repo, ...cmds: string[]) => cmds.reduce((acc, c) => { const x = run(acc.repo, c); return { ...x }; }, { repo: r, out: "", ok: true } as ReturnType<typeof run>);

  it("fetch moves origin/main only, pull moves the branch too", () => {
    const cloned = go(seedRemote(), "git clone x", 'teammate push "Fix" fix.txt "ok"').repo;
    const before = cloned.branches.main;
    const fetched = go(cloned, "git fetch").repo;
    expect(fetched.branches.main).toBe(before);
    expect(fetched.tracking["origin/main"]).toBe(fetched.remote!.branches.main);
    expect(go(fetched, "git pull").repo.branches.main).toBe(fetched.tracking["origin/main"]);
  });

  it("rejects a non fast-forward push, then accepts after pull --rebase", () => {
    const r = go(seedRemote(), "git clone x", 'teammate push "Fix" fix.txt "ok"', "echo z > z.txt", "git add .", 'git commit -m "mine"').repo;
    const push = run(r, "git push");
    expect(push.ok).toBe(false);
    expect(push.out).toContain("fetch first");
    expect(run(r, "git pull").out).toContain("divergent");
    expect(go(r, "git pull --rebase", "git push").ok).toBe(true);
  });

  it("--force-with-lease refuses when the remote moved", () => {
    const r = go(seedRemote(), "git clone x", "echo z > z.txt", "git add .", 'git commit -m "mine"', "git push", "git commit --amend -m better").repo;
    expect(run(r, "git push").ok).toBe(false);
    expect(run(r, "git push --force-with-lease").ok).toBe(true);
    expect(run(go(r, 'teammate push "Fix" fix.txt "ok"').repo, "git push --force-with-lease").ok).toBe(false);
  });

  it("never mutates its input", () => {
    const r = seedRemote();
    const copy = structuredClone(r);
    run(r, "git clone x");
    expect(r).toEqual(copy);
  });
});
