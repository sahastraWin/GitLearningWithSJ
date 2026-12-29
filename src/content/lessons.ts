import { emptyRepo, runAll, seedRemote } from "@/lib/git/engine";
import type { Fx, Repo } from "@/lib/git/types";
import type { Lesson } from "./types";

const START = ["git init", 'echo "# Metro" > README.md', "git add .", 'git commit -m "Create project"'];
const TWO = [...START, 'echo "08:00 first train" > times.txt', "git add .", 'git commit -m "Add timetable"'];
const FORKED = [...TWO, "git switch -c feature", 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"', 'echo "Zone 2: 3.20" >> fares.txt', 'git commit -am "Add zone 2"', "git switch main", 'echo "Doors close fast" > safety.txt', "git add .", 'git commit -m "Add safety note"'];

export const LESSONS: Lesson[] = [
  /* ---------------- Foundations ---------------- */
  {
    slug: "why-version-control", line: "foundations", title: "Why version control exists", station: "Why VCS",
    summary: "Three generations of version control, and what happens to each when the server dies.",
    visual: "generations",
    steps: [
      { title: "Life without it", body: "Copies named `final_v2_REAL.zip`. Nobody knows which one is current, who changed what, or which change broke things. A version control system (VCS) records every change with who, when and why." },
      { title: "Local: history on one machine", body: "Early tools such as **RCS** kept history beside the file. Simple, but there is no collaboration, and one broken disk loses everything." },
      { title: "Centralised: one server knows all", body: "In **SVN** and **Perforce**, the server holds the history. You check out working files and most operations need the network. Control is simple, and files can be locked." },
      { title: "The server goes down", body: "Now nobody can commit, and nobody can browse history. If there is no backup, the history itself is gone. The server is a **single point of failure**." },
      { title: "Distributed: everyone has everything", body: "In **Git** and **Mercurial**, a normal clone contains the full history. Commit, branch, compare and search all work offline." },
      { title: "The same failure, survived", body: "The server dies again, but any up-to-date clone can restore the commits and branches it has. The server was only an agreed meeting point." },
    ],
    takeaways: ["A VCS gives you history, collaboration, safe experiments and accountability.", "Git is the tool on your computer. GitHub, GitLab and Bitbucket are services that host Git repositories."],
    pitfall: "Git is not GitHub. Git was made by Linus Torvalds in 2005 and works with no internet at all. GitHub launched in 2008 and is built around it.",
    quiz: { q: "Your team's Git server is offline for an hour. What can you still do?", options: ["Nothing until it returns", "Read files, but not commit", "Commit, branch and read all history locally", "Only push"], answer: 2, why: "Your clone holds the full history, so everything except syncing keeps working." },
    interview: { q: "Why is Git called distributed, and why does it matter?", a: "A normal clone contains the project's complete history, not just the latest files. I can commit, branch, compare and search locally, which is fast and works offline. It also adds resilience, because an up-to-date clone can restore a lost server. The trade-off is that developers must synchronise deliberately, and histories can diverge." },
  },
  {
    slug: "three-areas", line: "foundations", title: "The three areas", station: "Three areas",
    summary: "Watch a file travel from your folder, through staging, into permanent history.",
    visual: "repo", setup: ['echo "# Metro" > README.md'],
    steps: [
      { title: "A plain folder", body: "You have one file. Git knows nothing about it, so nothing is protected yet." },
      { title: "Start a repository", body: "`git init` creates the hidden `.git` folder. That folder **is** the repository. Your file is still **untracked**: Git sees it but has not been asked to record it.", cmds: ["git init"] },
      { title: "Stage it", body: "`git add` puts the file's exact current content in the **staging area**. Think of it as the platform where the next commit waits to depart.", cmds: ["git add README.md"] },
      { title: "Commit it", body: "`git commit` turns everything staged into a permanent snapshot. A station appears on the track, `main` points at it, and **HEAD** marks where you are.", cmds: ['git commit -m "Create project"'] },
      { title: "Change two things", body: "You edit the README and add a timetable. One file is **modified**, the other is **untracked**.", cmds: ['echo "City transit app" >> README.md', 'echo "08:00 first train" > times.txt'] },
      { title: "Choose what goes in", body: "This is why staging exists. The two changes are unrelated, so stage only the timetable.", cmds: ["git add times.txt"] },
      { title: "Commit only that", body: "The README edit stays behind, untouched. You just made an **atomic commit**: one logical change.", cmds: ['git commit -m "Add timetable"'] },
      { title: "Then commit the rest", body: "`-a` stages files Git already tracks and `-m` supplies the message. It would **not** have picked up a brand new file.", cmds: ['git commit -am "Describe project"'] },
    ],
    takeaways: ["Working directory, then `git add`, then staging area, then `git commit`, then repository.", "A commit contains what was staged, not what is in your folder.", "Write messages as commands: “Add timetable”, not “added stuff”."],
    pitfall: "Edit a file after `git add` and the commit still contains the older staged version. Run `git add` again to include the new edit.",
    quiz: { q: "You run `git add a.js`, edit a.js again, then `git commit`. What is committed?", options: ["The newest content", "The content from when you ran git add", "Nothing", "Both versions"], answer: 1, why: "`git add` stores the content at that moment. The later edit is still only in your working directory." },
    interview: { q: "What happens internally when you run git add and git commit?", a: "git add writes the file's content as a blob and records its path and hash in the index. git commit builds tree objects from the index, creates a commit pointing to the top tree and to the current commit as its parent, then moves the current branch to the new commit. HEAD still points to the branch, so it follows along." },
  },
  {
    slug: "inside-a-commit", line: "foundations", title: "Inside a commit", station: "Inside a commit",
    summary: "Type into a file and watch real SHA-1 hashes ripple from blob to tree to commit.",
    visual: "objects",
    steps: [
      { title: "Blob: just content", body: "Git hashes your file's content into a **blob**. The filename is not part of it. Edit the text on the right: the hash changes completely. These are real Git hashes, the same ones `git hash-object` prints." },
      { title: "Tree: names for blobs", body: "A **tree** is a directory listing. It maps names to blobs and to other trees. Change one blob and the tree's hash changes too." },
      { title: "Commit: tree, parent, who, why", body: "A **commit** points to one tree and to its parent, and adds author, date and message. Git hashes all of it to make the commit ID." },
      { title: "The chain reaction", body: "Each commit contains its parent's hash. Edit the first commit's file and **every** later commit gets a new ID. This is why amend and rebase “rewrite history”." },
    ],
    takeaways: ["Four object types: blob, tree, commit and annotated tag.", "Git's model is snapshots. Unchanged files reuse the same blob, so it stays small.", "A diff is calculated when you ask for it, by comparing two trees."],
    pitfall: "A hash proves the content is intact. It does not prove who wrote it, because anyone can set any `user.name`. For identity you need signed commits.",
    quiz: { q: "Two files with different names hold identical text. How many blobs does Git store?", options: ["One", "Two", "None, only diffs", "It depends on file size"], answer: 0, why: "A blob is addressed by content only. Both names in the tree point at the same blob." },
    interview: { q: "Does Git store snapshots or differences?", a: "Logically it stores snapshots, since every commit points to a tree describing the entire project. It stays efficient because unchanged files reuse the same blobs. Git also delta-compresses objects in packfiles, but that is a storage optimisation beneath the model." },
  },
  {
    slug: "gitignore", line: "foundations", title: "What not to track", station: ".gitignore",
    summary: "Keep secrets and generated files out, and fix the classic “it is still showing up” problem.",
    visual: "repo", setup: START,
    steps: [
      { title: "Clutter arrives", body: "Your app wrote a log, and you created a `.env` holding an API key. Git offers to track both.", cmds: ['echo "API_KEY=abc123" > .env', 'echo "started" > debug.log'] },
      { title: "Write the rules", body: "`.gitignore` lists what Git should leave alone. Both files turn quiet: they exist, but Git no longer offers them.", cmds: ['echo ".env\\n*.log" > .gitignore'] },
      { title: "Commit the rules", body: "The ignore file itself **should** be committed, so the whole team shares it. Even `git add .` now skips the secret.", cmds: ["git add .", 'git commit -m "Add ignore rules"'] },
      { title: "A file already tracked", body: "Suppose `config.local` was committed long ago.", cmds: ['echo "port=3000" > config.local', "git add .", 'git commit -m "Add local config"'] },
      { title: "Ignoring it does nothing", body: "You add a rule, then change the file. It **still** shows as modified. Ignore rules only apply to untracked files.", cmds: ['echo "config.local" >> .gitignore', 'echo "port=4000" > config.local'] },
      { title: "Untrack it", body: "`git rm --cached` removes the file from Git but keeps your copy. The rule now takes effect.", cmds: ["git rm --cached config.local", "git add .gitignore", 'git commit -m "Stop tracking local config"'] },
    ],
    takeaways: ["Ignore what is secret, generated or personal: `.env`, `node_modules/`, `dist/`, logs.", "Do commit `.env.example`, lock files and `.gitignore` itself.", "`git check-ignore -v <file>` shows which rule matches."],
    pitfall: "`git rm --cached` keeps your copy, but the file is removed from teammates' folders when they pull.",
    quiz: { q: "You add app.log to .gitignore, but Git still lists changes to it. Why?", options: ["The pattern needs a slash", "It is already tracked", "Logs cannot be ignored", "You must restart Git"], answer: 1, why: "Ignore rules only affect untracked files. Run `git rm --cached app.log` and commit." },
    interview: { q: "I added a file to .gitignore, but Git still shows changes. Why?", a: "Ignore rules apply only to untracked files, and this one is already in the index. I would run git rm --cached on it, commit the removal and keep the rule. If it contained a secret that is not enough, because old commits still contain it. I would rotate the secret immediately, then consider cleaning history." },
  },

  /* ---------------- Branching ---------------- */
  {
    slug: "branches-and-head", line: "branching", title: "Branches and HEAD", station: "Branches",
    summary: "A branch is a movable label on a commit. HEAD is the train that rides it.",
    visual: "repo", setup: TWO,
    steps: [
      { title: "Two labels, one commit", body: "`main` is a label pointing at the newest commit. **HEAD** points at `main`. That is all a branch is: a name holding one commit ID." },
      { title: "Create a branch", body: "Nothing is copied. A second label appears on the same commit, and HEAD hops onto it.", cmds: ["git switch -c feature"] },
      { title: "Commit on it", body: "Only the branch HEAD rides on moves forward. `main` stays exactly where it was.", cmds: ['echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"'] },
      { title: "Go back to main", body: "HEAD moves, and `fares.txt` disappears from your folder. It is safe inside the `feature` commit.", cmds: ["git switch main"] },
      { title: "The track splits", body: "Commit here as well and history forks. Two lines of work, neither disturbing the other.", cmds: ['echo "Doors close fast" > safety.txt', "git add .", 'git commit -m "Add safety note"'] },
      { title: "And back again", body: "`git switch -` returns to the previous branch, like `cd -` in a shell. Your fares are back.", cmds: ["git switch -"] },
    ],
    takeaways: ["Creating a branch is almost instant because it only writes one commit ID.", "When you commit, the current branch moves. Others do not.", "`main` is not technically special. It is just the usual default name."],
    pitfall: "`git checkout` does two jobs: switching branches and restoring files. The newer `git switch` and `git restore` split them, so you cannot discard edits by accident.",
    quiz: { q: "What does Git actually create when you make a branch?", options: ["A copy of every file", "A new folder", "A reference holding one commit ID", "A new repository"], answer: 2, why: "That is why branches are cheap enough to use for every fix." },
    interview: { q: "Why are Git branches considered cheap?", a: "A branch is only a reference holding a commit ID. Creating one does not duplicate files, and commits share existing objects. That makes it practical to use a separate branch for every feature, fix or experiment." },
  },
  {
    slug: "merging", line: "branching", title: "Merging", station: "Merging",
    summary: "Fast-forward or three-way? See exactly when Git needs a merge commit.",
    visual: "repo", setup: [...TWO, "git switch -c fares", 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"', "git switch main"],
    steps: [
      { title: "Main has not moved", body: "`fares` is one commit ahead, and `main` has nothing new. There is a straight path from one to the other." },
      { title: "Fast-forward", body: "So Git just slides the `main` label forward. No new commit is made, and history stays a straight line.", cmds: ["git merge fares"] },
      { title: "Now let both sides move", body: "A new branch adds a map. Meanwhile `main` gets its own commit. The two have **diverged**.", cmds: ["git branch -d fares", "git switch -c maps", 'echo "Red, Blue, Green" > map.txt', "git add .", 'git commit -m "Add map"', "git switch main", 'echo "Doors close fast" > safety.txt', "git add .", 'git commit -m "Add safety note"'] },
      { title: "Three-way merge", body: "Git finds the **merge base**, the last commit both share, and compares it with both tips. The result is a **merge commit** with two parents.", cmds: ["git merge maps"] },
      { title: "Delete the label", body: "The branch was only a label, so removing it loses nothing. Its commits are part of `main` now. `-d` refuses if the work is not merged.", cmds: ["git branch -d maps"] },
      { title: "Keep the shape on purpose", body: "A fast-forward would be possible here. `--no-ff` makes a merge commit anyway, so the feature stays visible as one group.", cmds: ["git switch -c alerts", 'echo "Delay on Red" > alerts.txt', "git add .", 'git commit -m "Add alerts"', "git switch main", "git merge --no-ff alerts"] },
    ],
    takeaways: ["Stand on the branch that **receives** the work, then merge the other one in.", "Fast-forward: the target has no new commits. Three-way: both sides moved.", "`--squash` stages all the changes as one, and you commit them yourself."],
    pitfall: "A merge without conflicts can still be wrong. One branch may rename a function while another adds a call to its old name. Git only compares text, so run your tests.",
    quiz: { q: "When can Git fast-forward main to feature?", options: ["When main has no commits that feature lacks", "When feature has one commit", "Always", "When there are no conflicts"], answer: 0, why: "If main is a direct ancestor of feature, moving the label is enough." },
    interview: { q: "Explain fast-forward and three-way merges.", a: "In a fast-forward, the target branch is a direct ancestor of the source, so Git simply moves the pointer. If both branches have moved on, Git finds their merge base and compares base, ours and theirs. If only one side changed a section, that change is accepted. If both changed it differently, there is a conflict. The result is a commit with two parents." },
  },
  {
    slug: "conflicts", line: "branching", title: "Merge conflicts", station: "Conflicts",
    summary: "Cause one, read the markers and resolve it calmly.",
    visual: "repo", setup: TWO,
    steps: [
      { title: "One line, one branch", body: "On a branch, someone moves the first train to 07:30.", cmds: ["git switch -c early-train", 'echo "07:30 first train" > times.txt', 'git commit -am "Start at 07:30"'] },
      { title: "Same line, other branch", body: "On `main`, someone else moves it to 08:15. Both edits are reasonable, but they touch the **same line**.", cmds: ["git switch main", 'echo "08:15 first train" > times.txt', 'git commit -am "Start at 08:15"'] },
      { title: "Git stops and asks", body: "Git will not guess. Above `=======` is your current branch (**ours**). Below it is the incoming branch (**theirs**). Nothing is broken; Git is waiting.", cmds: ["git merge early-train"] },
      { title: "Decide what is right", body: "Understand both intentions, then write the correct result and remove the markers. It is often a combination, not simply “accept mine”.", cmds: ['echo "07:45 first train" > times.txt'] },
      { title: "Mark it resolved", body: "`git add` tells Git this file is settled.", cmds: ["git add times.txt"] },
      { title: "Finish the merge", body: "Run your tests, then commit. Changed your mind earlier? `git merge --abort` would have returned everything to how it was.", cmds: ['git commit -m "Merge early-train at 07:45"'] },
    ],
    takeaways: ["Conflicts need the same lines, or an edit on one side and a delete on the other.", "Edit, remove markers, test, `git add`, `git commit`.", "Short branches and small pull requests mean fewer conflicts."],
    pitfall: "During a **rebase**, ours and theirs feel reversed: “ours” is the branch you are rebasing onto, and “theirs” is your own commit. Read the content before choosing.",
    quiz: { q: "Two people edit different, well separated parts of the same file. What usually happens?", options: ["A conflict", "Git merges both cleanly", "The later one wins", "The file is duplicated"], answer: 1, why: "Git merges by region, not by file. Only overlapping changes need you." },
    interview: { q: "How do you resolve a merge conflict in practice?", a: "I start with git status to see the files, then look at both changes and their purpose, asking the author if it is unclear. I edit the file, remove the markers, run the build and tests, git add the files and complete the merge with git commit. If the merge was a bad idea, git merge --abort returns me to the earlier state." },
  },
  {
    slug: "rebase", line: "branching", title: "Rebase", station: "Rebase",
    summary: "Lift your commits off one base, replay them on another, and see why the hashes change.",
    visual: "repo", setup: [...FORKED, "git switch feature"],
    steps: [
      { title: "You are behind", body: "`feature` has two commits, but `main` has moved on since you started. A merge would work. Rebase gives you a straight line instead." },
      { title: "Replay on top", body: "Git takes each of your commits and re-applies it after the latest `main`. The changes are the same, but the **parents** differ, so these are **new commits with new hashes**. The faded ones are the originals.", cmds: ["git rebase main"] },
      { title: "Now a fast-forward works", body: "`main` slides forward with no merge commit. The history reads as if the work happened in order.", cmds: ["git switch main", "git merge feature"] },
      { title: "The originals still exist", body: "Nothing was destroyed. The old commits are unreachable, but the **reflog** remembers them for a while.", cmds: ["git reflog"] },
    ],
    takeaways: ["Merge keeps what really happened. Rebase rewrites it into a straight line.", "Use rebase to tidy your own branch, and merge to join finished work.", "On conflict: fix, `git add`, then `git rebase --continue`, or `--abort` to go back."],
    pitfall: "**Golden rule:** do not rebase commits other people may have based work on. They hold the originals, you push replacements, and the histories diverge.",
    quiz: { q: "Why do rebased commits get new hashes?", options: ["Git picks random IDs", "Their parent changed, and the parent is part of the hash", "The files are recompressed", "The author changes"], answer: 1, why: "The commit ID covers its parent, tree, dates and message. Change the parent and the ID must change." },
    interview: { q: "When do you use merge, and when rebase?", a: "I use rebase to keep my own feature branch current and tidy before review. I use merge to integrate completed work into a shared branch, because it does not rewrite anyone's commits. The key factor is whether others depend on those commits. I also follow the team's policy." },
  },
  {
    slug: "interactive-rebase", line: "branching", title: "Interactive rebase", station: "Interactive",
    summary: "Pick, squash, reword, drop and reorder until your messy commits tell a clean story.",
    visual: "interactive-rebase",
    steps: [
      { title: "Honest but messy", body: "Five local commits: a feature, a “wip”, a typo fix, debug logging and tests. A reviewer should not have to read your diary. The to-do list runs **oldest to newest**, the opposite of `git log`." },
      { title: "Fold in the noise", body: "**squash** joins a commit into the one above it and lets you edit the combined message. **fixup** does the same but throws its message away." },
      { title: "Reword and drop", body: "**reword** keeps the change and edits the message. **drop** removes the commit entirely." },
      { title: "Your turn", body: "Change any action, or move rows up and down. The track on the right shows the result immediately." },
    ],
    takeaways: ["`git rebase -i HEAD~5` opens the last five commits for editing.", "**edit** pauses at a commit so you can amend or split it.", "A quick alternative: `git reset --soft HEAD~5`, then one fresh commit."],
    pitfall: "Only do this to commits you have not shared. If the branch is pushed but yours alone, finish with `git push --force-with-lease`.",
    quiz: { q: "What is the difference between squash and fixup?", options: ["fixup deletes the change", "squash lets you keep the message, fixup discards it", "squash only works on merges", "There is none"], answer: 1, why: "Both keep the change and fold it into the previous commit. Only the message handling differs." },
    interview: { q: "You have five messy commits and want one clean commit before review.", a: "I run git rebase -i HEAD~5, keep the first as pick, change the others to squash or fixup, and write one clear message. git reset --soft HEAD~5 followed by a new commit is a quick alternative. If the branch is already pushed and only I use it, I finish with git push --force-with-lease." },
  },

  /* ---------------- Remotes ---------------- */
  {
    slug: "remotes", line: "remotes", title: "Clone, fetch, pull, push", station: "Fetch and push",
    summary: "Two repositories, one network. Watch commits cross between them.",
    visual: "repo", seeded: true,
    steps: [
      { title: "A project on a server", body: "The repository lives on a server such as GitHub. Your machine has nothing yet." },
      { title: "Clone it", body: "`git clone` copies the whole history and names the server `origin`. The dashed `origin/main` is a **remote-tracking branch**: your record of where the server's `main` was when you last looked.", cmds: ["git clone git@github.com:you/metro.git"] },
      { title: "A teammate pushes", body: "Asha adds a commit to the server. Look at your side: nothing changed. Git never syncs behind your back.", cmds: ['teammate push "Add night bus" bus.txt "N1 every hour"'] },
      { title: "Fetch: look, don't touch", body: "`git fetch` downloads the commit and moves `origin/main`. Your `main` and your files are untouched, so you can inspect first.", cmds: ["git fetch"] },
      { title: "Then integrate", body: "Merging `origin/main` brings the work into your branch. `git pull` is exactly this: fetch, then merge (or rebase) in one step.", cmds: ["git merge origin/main"] },
      { title: "Your turn to share", body: "Commit locally first. The server knows nothing about it, and your `main` is now one ahead of `origin/main`.", cmds: ['echo "N2 every 30 min" >> bus.txt', 'git commit -am "Add second bus"'] },
      { title: "Push", body: "`git push` sends the missing commits and moves the server's `main`. All three labels line up again.", cmds: ["git push"] },
    ],
    takeaways: ["`fetch` is always safe. `pull` changes your branch and files.", "`git push -u origin <branch>` once, then plain `git push`.", "`git log HEAD..origin/main` shows what you would receive."],
    pitfall: "`origin` is only a default name, and so is `upstream` in a fork. But “upstream branch” means something else: the remote branch your local branch tracks.",
    quiz: { q: "What does git fetch change?", options: ["Your files", "Your current branch", "Only remote-tracking branches such as origin/main", "The server"], answer: 2, why: "It downloads and updates your record of the server. Integrating is a separate step." },
    interview: { q: "What is the difference between git fetch and git pull?", a: "Fetch downloads new commits and updates remote-tracking branches without changing my current branch or files. Pull does a fetch and then integrates those commits, using merge or rebase depending on options and configuration. I use fetch when I want to inspect first." },
  },
  {
    slug: "push-rejected", line: "remotes", title: "Push rejected", station: "Push rejected",
    summary: "The error everyone meets, and why force is the wrong fix.",
    visual: "repo", seeded: true, setup: ["git clone git@github.com:you/metro.git", 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"', 'teammate push "Add night bus" bus.txt "N1 every hour"'],
    steps: [
      { title: "Two people, one branch", body: "You have a commit the server lacks. Asha pushed one that **you** lack. You just don't know it yet." },
      { title: "Rejected", body: "Git refuses, because accepting your push would drop Asha's commit from the branch. This is protection, not a fault.", cmds: ["git push"], fails: true },
      { title: "See what you are missing", body: "Fetch, and the picture is clear: the track has split.", cmds: ["git fetch"] },
      { title: "Replay on top", body: "`git pull --rebase` puts your unpushed commit after Asha's. It was never shared, so rewriting it is safe. Plain `git pull` with a merge works too.", cmds: ["git pull --rebase"] },
      { title: "Now it goes through", body: "The server's `main` can simply move forward. Everyone's work is there.", cmds: ["git push"] },
    ],
    takeaways: ["Rejected means: fetch first, integrate, test, push again.", "`git config --global pull.rebase true` makes rebase the default for pull.", "`--force-with-lease` refuses if the server moved since you last fetched."],
    pitfall: "Never “fix” this with `git push --force` on a shared branch. It deletes your teammate's commits from the server.",
    quiz: { q: "A push to main is rejected with “fetch first”. What now?", options: ["git push --force", "Delete the repository and clone again", "git pull --rebase, test, then push", "git reset --hard"], answer: 2, why: "Bring in the commits you are missing, then your push becomes a fast-forward." },
    interview: { q: "Someone force-pushed main and commits disappeared. What do you do?", a: "I ask everyone to pause pushes, and not to pull or clean up. A teammate who has the old commits, in their local branch or in their reflog, can push them back to a rescue branch. We compare, restore main, and then protect the branch so force pushes are blocked." },
  },
  {
    slug: "pull-requests", line: "remotes", title: "Pull requests", station: "Pull requests",
    summary: "Follow one change from branch to review to merge, then compare the three merge buttons.",
    visual: "pull-request",
    steps: [
      { title: "Work on a branch", body: "Create a short branch, commit and push it. `main` is protected, so nobody pushes to it directly." },
      { title: "Open the pull request", body: "A **pull request** asks for one branch to be merged into another. It is a platform feature, not a Git command. GitLab calls it a **merge request**. Say what, why and how you tested it." },
      { title: "Checks run", body: "Automation builds and tests your branch. A red check blocks the merge." },
      { title: "A reviewer asks for changes", body: "Push more commits to the **same branch**. The pull request updates itself and the checks run again." },
      { title: "Approved and merged", body: "Three buttons, three histories. Try each one on the right, then delete the branch." },
    ],
    takeaways: ["Good pull requests are small, do one thing and link their issue with `Closes #42`.", "**Squash** suits messy branches. **Rebase** suits clean ones. **Merge commit** keeps the full story.", "No write access? **Fork** the project, push to your copy, and open the pull request from there."],
    pitfall: "After a squash merge, Git does not recognise the old branch as merged, so `git branch -d` may complain. Delete it and start the next task from an updated `main`.",
    quiz: { q: "Review asks for a fix. What do you do?", options: ["Close it and open a new pull request", "Push another commit to the same branch", "Email a patch", "Commit straight to main"], answer: 1, why: "The pull request follows the branch, so new commits appear automatically." },
    interview: { q: "What is a pull request, and why not push straight to main?", a: "It asks for one branch to be merged into another and gives the team a place to see the diff, discuss it and run automated checks. Direct pushes skip all that, so a mistake reaches everyone immediately. Pull requests also spread knowledge and leave a record of why a change was made." },
  },

  /* ---------------- Rescue ---------------- */
  {
    slug: "undo-before-commit", line: "rescue", title: "Undo before you commit", station: "Restore",
    summary: "Unstage, discard and amend: the small, daily undos.",
    visual: "repo", setup: TWO,
    steps: [
      { title: "Staged too much", body: "You edited two files and staged both with `git add .`, but only one belongs in this commit.", cmds: ['echo "debug" >> README.md', 'echo "09:00 second train" >> times.txt', "git add ."] },
      { title: "Unstage one", body: "`git restore --staged` takes it off the platform. Your edit is **kept** in the working directory.", cmds: ["git restore --staged README.md"] },
      { title: "Discard it", body: "Without `--staged`, `git restore` throws the edit away. There is no copy anywhere, so be sure.", cmds: ["git restore README.md"] },
      { title: "Commit, then notice a typo", body: "The message says “trian”. The commit has not been shared yet.", cmds: ['git commit -m "Add second trian"'] },
      { title: "Amend", body: "`--amend` **replaces** the last commit with a corrected one. The hash is new, and the old commit fades out. You can also stage a forgotten file first and amend it in.", cmds: ['git commit --amend -m "Add second train"'] },
    ],
    takeaways: ["`git restore --staged <file>` unstages and keeps your edit.", "`git restore <file>` discards your edit for good.", "`git commit --amend` fixes the last commit, if you have not pushed it."],
    pitfall: "Git cannot bring back edits that were never staged or committed. Commit early: you can always tidy up later.",
    quiz: { q: "Which command unstages a file without losing your edit?", options: ["git restore file", "git restore --staged file", "git reset --hard", "git rm file"], answer: 1, why: "`--staged` only touches the staging area." },
    interview: { q: "Compare git reset, git revert and git restore.", a: "restore works on files: it discards working changes or unstages them. reset moves the current branch to another commit, and soft, mixed or hard decides whether the index and files follow. revert leaves history alone and creates a new commit with the opposite change. So: restore for uncommitted changes, reset for local commits, revert for anything shared." },
  },
  {
    slug: "reset", line: "rescue", title: "Reset: soft, mixed, hard", station: "Reset",
    summary: "One command, three depths. Watch which areas get rewound.",
    visual: "repo", setup: [...TWO, 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"'],
    steps: [
      { title: "Three commits", body: "You want to take back the last one. `git reset` moves the **branch label** backwards. The mode decides what happens to staging and to your files." },
      { title: "--soft: label only", body: "`main` moves back. The change is still **staged**, ready to be committed again.", cmds: ["git reset --soft HEAD~1"] },
      { title: "Put it back", body: "Commit again so we can compare. It is a new commit with a new hash.", cmds: ['git commit -m "Add fares"'] },
      { title: "--mixed: label and staging", body: "This is the default. The change is back in your **working directory**, no longer staged.", cmds: ["git reset HEAD~1"] },
      { title: "Put it back once more", body: "One last time, for the dangerous one.", cmds: ["git add .", 'git commit -m "Add fares"'] },
      { title: "--hard: everything", body: "Label, staging and files all rewind. `fares.txt` is **gone from your folder**. Any uncommitted edits to tracked files would be gone too.", cmds: ["git reset --hard HEAD~1"] },
    ],
    takeaways: ["Soft keeps it staged. Mixed keeps it in your files. Hard keeps nothing.", "Reset is for commits you have **not** shared.", "Committed work can come back through the reflog, even after `--hard`."],
    pitfall: "`--hard` destroys uncommitted edits, and the reflog cannot restore those. Run `git status` first.",
    quiz: { q: "You want to redo the last commit's message and contents, keeping everything staged.", options: ["git reset --hard HEAD~1", "git reset --soft HEAD~1", "git revert HEAD", "git restore ."], answer: 1, why: "Soft moves only the branch, so everything is still staged for a fresh commit." },
    interview: { q: "You committed to main instead of a feature branch, and have not pushed.", a: "The commit is fine; only the pointers are wrong. I create a branch at the current commit with git branch feature-login, then move main back with git reset --hard origin/main, and switch to the feature branch. I check git status first, because --hard discards uncommitted changes." },
  },
  {
    slug: "revert", line: "rescue", title: "Revert a shared commit", station: "Revert",
    summary: "Undo something everyone already has, without rewriting anyone's history.",
    visual: "repo", seeded: true,
    setup: ["git clone git@github.com:you/metro.git", 'echo "All rides free" > fares.txt', "git add .", 'git commit -m "Make rides free"', 'echo "N1 every hour" > bus.txt', "git add .", 'git commit -m "Add night bus"', "git push"],
    steps: [
      { title: "A bad commit is live", body: "“Make rides free” was a mistake. It is already on the server, and a good commit sits on top of it." },
      { title: "Add the opposite", body: "`git revert` creates a **new** commit that undoes just that one. `fares.txt` is gone and the night bus is untouched.", cmds: ["git revert HEAD~1"] },
      { title: "Push normally", body: "History only moved forward, so there is no force and no surprise for teammates.", cmds: ["git push"] },
      { title: "Compare with reset", body: "Reset moves the label back past **both** commits, so the good one is lost from the branch too.", cmds: ["git reset --hard HEAD~3"] },
      { title: "And the server refuses it", body: "Pushing that would need force, and every teammate would be left with commits the server no longer has.", cmds: ["git push"], fails: true },
    ],
    takeaways: ["Shared history: revert. Private history: reset.", "Revert can target one old commit. Reset drops everything after it.", "For a merge commit, add `-m 1` to keep the first parent's line."],
    pitfall: "After you revert a merge, merging the same branch again does **not** bring the changes back, because Git thinks they are already merged. You normally revert the revert first.",
    quiz: { q: "A bad commit is on a shared main. What is the safest undo?", options: ["git reset --hard and force-push", "git revert <hash>", "Delete the repository", "git commit --amend"], answer: 1, why: "Revert adds a commit and leaves everybody's clone valid." },
    interview: { q: "A bad commit is already on main. How do you undo it?", a: "I use git revert, open a pull request if the branch is protected, let CI run and merge. This keeps a clear audit trail and does not disrupt anyone's clone. If production is affected, I might first roll back the deployment, then revert the code calmly." },
  },
  {
    slug: "reflog", line: "rescue", title: "Reflog and detached HEAD", station: "Reflog",
    summary: "Lose two commits on purpose, then bring them back.",
    visual: "repo", setup: [...TWO, 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"'],
    steps: [
      { title: "Disaster", body: "A careless `--hard` throws away two commits. They fade, because no branch reaches them, but look: they are still there.", cmds: ["git reset --hard HEAD~2"] },
      { title: "Git kept a diary", body: "`git reflog` lists everywhere HEAD has been on this machine. `HEAD@{1}` is where you were just before the reset.", cmds: ["git reflog"] },
      { title: "Put a label on it", body: "A branch at that commit makes it reachable again. Everything is back.", cmds: ["git branch recovered HEAD@{1}"] },
      { title: "Detached HEAD", body: "Now check out a commit directly. HEAD points at the **commit**, not at a branch. Looking around is perfectly safe.", cmds: ["git switch --detach recovered~1"] },
      { title: "Work made here is loose", body: "You can commit, but no branch moves with you. Leave now and only the reflog would remember it.", cmds: ['echo "Trial run" > trial.txt', "git add .", 'git commit -m "Try something"'] },
      { title: "Keep it", body: "Give it a branch before you leave.", cmds: ["git switch -c experiment"] },
    ],
    takeaways: ["The reflog is local. A fresh clone does not contain your old one.", "By default entries last about 90 days, or 30 for unreachable commits.", "Detached HEAD is not an error. Add a branch if you want to keep the work."],
    pitfall: "The reflog only knows about commits. Changes you never committed are not in it.",
    quiz: { q: "You ran git reset --hard and lost two commits. First move?", options: ["Reinstall Git", "git reflog", "git gc", "git pull"], answer: 1, why: "Find the entry before the reset, then put a branch on it." },
    interview: { q: "You ran git reset --hard and lost two commits. What now?", a: "I stop and run git reflog, find the entry just before the reset and create a branch there with git branch recovered <hash>. This works because reset only made the commits unreachable. Changes that were never committed or staged are different: Git has no copy, so I would rely on editor history or backups." },
  },
  {
    slug: "stash-pick-tag", line: "rescue", title: "Stash, cherry-pick, tag", station: "Stash and pick",
    summary: "An urgent bug lands mid-feature. Three power tools, one story.",
    visual: "repo", setup: [...TWO, 'git tag -a v1.0 -m "First release"', "git switch -c feature", 'echo "Zone 1: 2.50" > fares.txt', "git add .", 'git commit -m "Add fares"'],
    steps: [
      { title: "Half finished", body: "You are mid-edit on `feature`. The `v1.0` **tag** marks what customers run. Unlike a branch, a tag is not meant to move.", cmds: ['echo "Zone 2: ???" >> fares.txt'] },
      { title: "Stash it", body: "An urgent bug arrives. `git stash` shelves your edits and leaves a clean folder.", cmds: ['git stash push -m "half-done zones"'] },
      { title: "Fix it on main", body: "Switch, fix and commit as normal.", cmds: ["git switch main", 'echo "08:00 first train (fixed)" > times.txt', 'git commit -am "Fix timetable"'] },
      { title: "Cherry-pick the fix", body: "Customers on 1.0 need it too. Branch from the tag and copy **just that commit** over. It is a new commit with its own hash, and `-x` notes the original.", cmds: ['echo "Beta" > beta.txt', "git add .", 'git commit -m "Add beta page"', "git switch -c release-1.0 v1.0", "git cherry-pick -x main~1"] },
      { title: "Tag the release", body: "Versions follow MAJOR.MINOR.PATCH. A compatible bug fix bumps the last number.", cmds: ['git tag -a v1.0.1 -m "Timetable fix"'] },
      { title: "Back to your work", body: "`git stash pop` restores your edits and clears the shelf. `apply` would keep a copy there.", cmds: ["git switch feature", "git stash pop"] },
    ],
    takeaways: ["`git stash push -u` includes untracked files too.", "Tags are not pushed by a plain `git push`. Use `git push origin v1.0.1`.", "`git worktree add ../hotfix main` checks out a second branch in another folder, with no stashing."],
    pitfall: "Overusing cherry-pick leaves duplicate commits. If you need the whole branch, merge it.",
    quiz: { q: "What is the difference between stash pop and stash apply?", options: ["pop removes the entry after success, apply keeps it", "apply is for tags", "pop only works on main", "None"], answer: 0, why: "If pop hits a conflict, Git also keeps the entry so nothing is lost." },
    interview: { q: "When would you cherry-pick instead of merge?", a: "When I need one specific change without the rest of the branch, such as moving a security fix from main to release/1.x. The copy has a different hash and the same fix now exists as two commits, so I use -x for traceability and test it on the target branch." },
  },
  {
    slug: "bisect", line: "rescue", title: "Hunt a bug with bisect", station: "Bisect",
    summary: "One of 16 commits broke the app. Find it in four tests.",
    visual: "bisect",
    steps: [
      { title: "Somewhere in here", body: "It worked at the first commit and it is broken at the last. One commit in between did it. Checking each one could take fifteen tests." },
      { title: "Cut it in half", body: "`git bisect` checks out the **middle**. If it is broken there, the culprit is that commit or an earlier one. If it works, the culprit is later. Half the suspects vanish each time." },
      { title: "Your turn", body: "Test the commit HEAD is on, then mark it good or bad. Repeat until one suspect is left." },
    ],
    takeaways: ["About 1,000 commits need only around 10 tests.", "`git bisect run npm test` does all of it for you, using the exit code.", "`git bisect reset` returns you to where you started. `git bisect skip` passes over a commit that will not build."],
    pitfall: "Bisect points to a commit, so small commits make the answer useful. “Commit 9, 40 files changed” barely helps.",
    quiz: { q: "Roughly how many tests does bisect need for 1,000 commits?", options: ["1,000", "500", "10", "100"], answer: 2, why: "Each test halves the suspects, and 2 to the power of 10 is 1,024." },
    interview: { q: "A feature worked last month and is broken now. How do you find the cause?", a: "First I find a reliable way to reproduce it, ideally an automated test. Then I start git bisect with the current commit as bad and last month's release as good, marking each midpoint or letting git bisect run do it. Once it names the first bad commit, git show explains the change." },
  },

  /* ---------------- Teams ---------------- */
  {
    slug: "branching-strategies", line: "teams", title: "Branching strategies", station: "Strategies",
    summary: "GitHub Flow, trunk-based and Gitflow, played out commit by commit.",
    visual: "strategies",
    steps: [
      { title: "GitHub Flow", body: "`main` is always deployable. Create a short branch, open a pull request, merge and deploy. The best starting point for most web products." },
      { title: "Trunk-based", body: "Everyone integrates small changes into `main` at least daily. Unfinished work is hidden behind **feature flags**. It needs strong automated tests." },
      { title: "Gitflow", body: "Long-lived `main` holds released code and `develop` holds integration, plus temporary feature, release and hotfix branches. Suits scheduled releases and several supported versions." },
    ],
    takeaways: ["Choose by release style: continuous, or scheduled versions.", "Name branches by purpose: `feature/navbar`, `bugfix/typo`, `hotfix/crash`, `release/v1.0`.", "Open source projects usually add **forking** on top."],
    pitfall: "In Gitflow, a release or hotfix branch must be merged into **both** `main` and `develop`, or the bug comes back in the next release.",
    quiz: { q: "A small team ships a web app several times a day. Which fits best?", options: ["Gitflow", "GitHub Flow", "No branches at all", "One branch per release"], answer: 1, why: "With one live version, develop and release branches add ceremony without much value." },
    interview: { q: "How do you manage a feature that takes several weeks?", a: "I avoid a branch that lives for weeks, because it drifts from main and ends in a painful merge. I split the feature into small pieces that can be merged safely, such as schema, API and then UI, and hide incomplete behaviour behind a feature flag. If a long branch is unavoidable, I integrate main into it frequently." },
  },
  {
    slug: "ci-cd-and-hooks", line: "teams", title: "Hooks and CI/CD", station: "Hooks and CI",
    summary: "Send a commit through the gates, from your laptop to production.",
    visual: "pipeline",
    steps: [
      { title: "Hooks on your machine", body: "**Hooks** are scripts Git runs at certain moments. `pre-commit` lints, `commit-msg` checks the message, `pre-push` runs tests. Fast feedback, but `--no-verify` skips the commit ones." },
      { title: "Push triggers a pipeline", body: "The server reads a file in your repository: `.github/workflows/ci.yml` on GitHub, `.gitlab-ci.yml` on GitLab. Each job runs on a fresh machine called a **runner**." },
      { title: "Red stops the line", body: "A failing test stops everything after it. Broken code never reaches users. Send a broken commit and see." },
      { title: "Green ships it", body: "**Continuous delivery** keeps every passing change ready and a person presses deploy. **Continuous deployment** releases it automatically." },
    ],
    takeaways: ["Workflow, then jobs, then steps. Jobs run in parallel unless linked with `needs`.", "A **cache** speeds jobs up and may be missing. An **artifact** is output that later jobs need.", "Local hooks are not copied by `git clone`. Share them with a tool such as Husky."],
    pitfall: "Hooks cannot guarantee quality, because developers can bypass them. The guarantee comes from required checks on a protected branch.",
    quiz: { q: "Where must a rule live so nobody can skip it?", options: ["A pre-commit hook", "The README", "Required CI checks or a server-side hook", "A chat reminder"], answer: 2, why: "Anything on a developer's machine can be missing or bypassed." },
    interview: { q: "What are a workflow, job, step, action and runner?", a: "A workflow is the YAML automation file, started by an event such as a push. It has jobs, and each runs on a runner, which is a machine. A job consists of ordered steps. A step either runs a shell command or uses an action, a reusable unit such as actions/checkout. Jobs do not share a filesystem, so I pass build output as artifacts." },
  },
  {
    slug: "leaked-secret", line: "teams", title: "A secret got pushed", station: "Secrets",
    summary: "Why deleting the file is not enough, and the right order to respond.",
    visual: "repo", seeded: true, setup: ["git clone git@github.com:you/metro.git"],
    steps: [
      { title: "It happens to everyone", body: "`git add .` swept up a `.env`, and it went to the server.", cmds: ['echo "API_KEY=live_9f3" > .env', "git add .", 'git commit -m "Add payments"', "git push"] },
      { title: "First, rotate the key", body: "**Before touching Git**, revoke the key at the provider and issue a new one. Bots scan public repositories, so treat it as stolen. Then check the provider's logs for misuse." },
      { title: "Stop tracking the file", body: "Remove it from the index, ignore it and commit.", cmds: ["git rm --cached .env", 'echo ".env" > .gitignore', "git add .gitignore", 'git commit -m "Stop tracking .env"', "git push"] },
      { title: "But history remembers", body: "The old commit still holds the key, on the server and in every clone. Select **Add payments** on the graph and look.", cmds: ["git show HEAD~1"] },
      { title: "Clean up, if policy needs it", body: "`git filter-repo --invert-paths --path .env` rewrites history without the file. It changes hashes, so coordinate and ask everyone to clone again. It does **not** replace rotation." },
    ],
    takeaways: ["Order matters: rotate, check logs, remove, then clean history.", "Commit a `.env.example` with placeholders so teammates know what to set.", "Turn on secret scanning and push protection to stop the next one."],
    pitfall: "Frontend variables such as `VITE_*` are built into the browser code, where anyone can read them. Keep real secrets on the backend.",
    quiz: { q: "You pushed an API key by accident. What comes first?", options: ["Delete the file and push", "Make the repository private", "Revoke the key", "Rewrite history"], answer: 2, why: "It may already be copied. Only revoking it makes it useless." },
    interview: { q: "You accidentally pushed an API key. What do you do, in order?", a: "I revoke the key first, because removing the commit does not make it secret again. Then I issue a new one through a secret manager, check usage logs and tell the team. Next I remove the file from tracking and add an ignore rule. Depending on policy I use git filter-repo to clean history. Finally I add push protection." },
  },
];

export const lessonBySlug = (slug: string) => LESSONS.find((l) => l.slug === slug);
export const startOf = (l: Pick<Lesson, "seeded" | "setup">): Repo => runAll(l.seeded ? seedRemote() : emptyRepo(), l.setup ?? []).repo;

export interface Frame {
  repo: Repo;
  out: string;
  fx?: Fx;
  ok: boolean;
}

/** Repository after each step, computed by really running the commands. */
export function framesOf(l: Lesson): Frame[] {
  let repo = startOf(l);
  return l.steps.map((s) => {
    const r = runAll(repo, s.cmds ?? []);
    repo = r.repo;
    return r;
  });
}
