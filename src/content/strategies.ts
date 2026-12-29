/** Commands behind each animated branching strategy. */
let serial = 0;
const work = (msg: string) => [`echo x > f${++serial}.txt`, "git add .", `git commit -m "${msg}"`];
const START = ["git init", ...work("Start"), 'git tag -a v1.0 -m "v1.0"'];

export const PLAYS: { note: string; cmds: string[] }[][] = [
  [
    { note: "main is live in production.", cmds: START },
    { note: "Branch for one small task.", cmds: ["git switch -c feature/navbar", ...work("Add navbar")] },
    { note: "Push, open a pull request, polish.", cmds: work("Fix spacing") },
    { note: "Merge. main deploys straight away.", cmds: ["git switch main", "git merge --no-ff feature/navbar", "git branch -d feature/navbar"] },
    { note: "Next task, next short branch.", cmds: ["git switch -c bugfix/typo", ...work("Fix typo")] },
    { note: "Merge and deploy again.", cmds: ["git switch main", "git merge --no-ff bugfix/typo", "git branch -d bugfix/typo"] },
  ],
  [
    { note: "One trunk, always green.", cmds: START },
    { note: "Asha adds a slice of search, behind a flag.", cmds: work("Search, flag off") },
    { note: "Ravi integrates the same morning.", cmds: work("Speed up list") },
    { note: "Another slice. Still invisible to users.", cmds: work("Search results") },
    { note: "A branch may exist, but only for hours.", cmds: ["git switch -c quick", ...work("Rank results"), "git switch main", "git merge quick", "git branch -d quick"] },
    { note: "Turn the flag on. The feature is released.", cmds: work("Search, flag on") },
  ],
  [
    { note: "main holds releases only.", cmds: START },
    { note: "develop collects finished work.", cmds: ["git switch -c develop", ...work("Setup")] },
    { note: "Features branch from develop, and return to it.", cmds: ["git switch -c feature/login", ...work("Add login"), "git switch develop", "git merge --no-ff feature/login", "git branch -d feature/login"] },
    { note: "Urgent! hotfix branches from main.", cmds: ["git switch -c hotfix/crash main", ...work("Fix crash")] },
    { note: "It merges into main and is tagged…", cmds: ["git switch main", "git merge --no-ff hotfix/crash", 'git tag -a v1.0.1 -m "v1.0.1"'] },
    { note: "…and into develop, so the bug stays fixed.", cmds: ["git switch develop", "git merge --no-ff hotfix/crash", "git branch -d hotfix/crash"] },
    { note: "A release branch gets final polish.", cmds: ["git switch -c release/v1.1", ...work("Polish")] },
    { note: "Released to main, then merged back to develop.", cmds: ["git switch main", "git merge --no-ff release/v1.1", 'git tag -a v1.1 -m "v1.1"', "git switch develop", "git merge --no-ff release/v1.1", "git branch -d release/v1.1"] },
  ],
];
