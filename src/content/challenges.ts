import { ancestors, emptyRepo, headId, mergeBase, runAll, seedRemote } from "@/lib/git/engine";
import type { Repo } from "@/lib/git/types";

export interface Challenge {
  id: string;
  title: string;
  brief: string;
  hint: string;
  seeded?: boolean;
  setup: string[];
  goal: (r: Repo) => boolean;
  solution: string[];
}

const base = ["git init", 'echo "# Metro" > README.md', "git add .", 'git commit -m "Create project"', 'echo "08:00 first train" > times.txt', "git add .", 'git commit -m "Add timetable"'];
const commitMsg = (r: Repo, id?: string) => (id ? r.commits[id]?.message.split("\n")[0] : undefined);
const clean = (r: Repo) => !r.op && Object.keys(r.index).every((p) => r.index[p] === r.work[p] && r.index[p] === r.commits[headId(r) ?? ""]?.files[p]);
const linear = (r: Repo, id?: string) => !!id && [...ancestors(r, [id])].every((c) => r.commits[c].parents.length < 2);

export const CHALLENGES: Challenge[] = [
  {
    id: "wrong-branch", title: "Wrong branch", brief: "You committed “Add login” to main by mistake. Move it to a branch called login, and put main back on “Add timetable”.",
    hint: "Label the commit first with git branch, then move main back with git reset.",
    setup: [...base, 'echo "form" > login.txt', "git add .", 'git commit -m "Add login"'],
    goal: (r) => commitMsg(r, r.branches.login) === "Add login" && commitMsg(r, r.branches.main) === "Add timetable",
    solution: ["git branch login", "git reset --hard HEAD~1"],
  },
  {
    id: "lost-commit", title: "Lost and found", brief: "A hard reset lost the commit “Add fares”. Get it back on any branch.",
    hint: "git reflog shows where HEAD used to be.",
    setup: [...base, 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"', "git reset --hard HEAD~1"],
    goal: (r) => Object.values(r.branches).some((b) => [...ancestors(r, [b])].some((c) => commitMsg(r, c) === "Add fares")),
    solution: ["git reflog", "git branch rescued HEAD@{1}"],
  },
  {
    id: "straight-line", title: "Straight line", brief: "Bring map into main with no merge commit, keeping main's own commit too.",
    hint: "Rebase map onto main first. Then main can fast-forward.",
    setup: [...base, "git switch -c map", 'echo "Red, Blue" > map.txt', "git add .", 'git commit -m "Add map"', "git switch main", 'echo "Mind the gap" > safety.txt', "git add .", 'git commit -m "Add safety note"'],
    goal: (r) => linear(r, r.branches.main) && [...ancestors(r, [r.branches.main])].filter((c) => ["Add map", "Add safety note"].includes(commitMsg(r, c)!)).length === 2,
    solution: ["git switch map", "git rebase main", "git switch main", "git merge map"],
  },
  {
    id: "settle-it", title: "Settle the argument", brief: "Merge early-train into main and resolve the conflict however you like.",
    hint: "After git merge, use the buttons in the conflict panel or write the file yourself. Then git commit.",
    setup: [...base, "git switch -c early-train", 'echo "07:30 first train" > times.txt', 'git commit -am "Start at 07:30"', "git switch main", 'echo "08:15 first train" > times.txt', 'git commit -am "Start at 08:15"'],
    goal: (r) => clean(r) && mergeBase(r, r.branches.main, r.branches["early-train"]) === r.branches["early-train"] && !Object.values(r.work).some((t) => t.includes("<<<<<<<")),
    solution: ["git merge early-train", "git checkout --theirs times.txt", "git add times.txt", 'git commit -m "Merge early-train"'],
  },
  {
    id: "rejected", title: "Rejected at the gate", brief: "Your push is refused because Asha pushed first. Get both commits onto the server's main without force.",
    hint: "Integrate the server's work with git pull --rebase (or --no-rebase), then push.",
    seeded: true, setup: ["git clone metro", 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"', 'teammate push "Add night bus" bus.txt "N1 every hour"'],
    goal: (r) => ["Add fares", "Add night bus"].every((m) => [...ancestors(r, [r.remote?.branches.main])].some((c) => commitMsg(r, c) === m)),
    solution: ["git pull --rebase", "git push"],
  },
  {
    id: "public-undo", title: "Undo in public", brief: "“Make rides free” is already on the server. Undo only that change on the server's main, keeping history intact.",
    hint: "git revert adds an opposite commit. The bad one is HEAD~1.",
    seeded: true, setup: ["git clone metro", 'echo "All rides free" > fares.txt', "git add .", 'git commit -m "Make rides free"', 'echo "N1 every hour" > bus.txt', "git add .", 'git commit -m "Add night bus"', "git push"],
    goal: (r) => {
      const tip = r.remote?.branches.main;
      return !!tip && !r.commits[tip].files["fares.txt"] && !!r.commits[tip].files["bus.txt"] && [...ancestors(r, [tip])].some((c) => commitMsg(r, c) === "Make rides free");
    },
    solution: ["git revert HEAD~1", "git push"],
  },
  {
    id: "squash-it", title: "Three into one", brief: "Turn the last three commits on main into a single commit with the same files.",
    hint: "git reset --soft moves the branch back but keeps everything staged.",
    setup: [...base, 'echo "a" > app.txt', "git add .", 'git commit -m "wip"', 'echo "b" >> app.txt', 'git commit -am "wip 2"', 'echo "c" >> app.txt', 'git commit -am "really done"'],
    goal: (r) => r.commits[r.branches.main]?.files["app.txt"] === "a\nb\nc\n" && ancestors(r, [r.branches.main]).size === 3 && clean(r),
    solution: ["git reset --soft HEAD~3", 'git commit -m "Add app"'],
  },
];

export const challengeStart = (c: Challenge) => runAll(c.seeded ? seedRemote() : emptyRepo(), c.setup).repo;
