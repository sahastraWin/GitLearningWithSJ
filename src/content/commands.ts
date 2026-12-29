export type Risk = "safe" | "rewrites" | "destroys";
export interface Cmd { cmd: string; does: string; risk?: Risk; lesson?: string }

export const RISK: Record<Risk, string> = { safe: "Safe", rewrites: "Rewrites history", destroys: "Can lose work" };

export const SHEET: { group: string; items: Cmd[] }[] = [
  { group: "Set up", items: [
    { cmd: 'git config --global user.name "Your Name"', does: "Tell Git who you are, once per computer" },
    { cmd: 'git config --global user.email "you@example.com"', does: "The email recorded in your commits" },
    { cmd: "git init", does: "Start a repository in this folder", lesson: "three-areas" },
    { cmd: "git clone <url>", does: "Copy a repository, with all its history", lesson: "remotes" },
  ] },
  { group: "Save work", items: [
    { cmd: "git status", does: "What changed, and what is staged" },
    { cmd: "git add <file>", does: "Stage a file's current content", lesson: "three-areas" },
    { cmd: "git add -p", does: "Choose individual pieces of a file to stage" },
    { cmd: "git diff", does: "Edits you have not staged" },
    { cmd: "git diff --staged", does: "Exactly what the next commit will contain" },
    { cmd: 'git commit -m "message"', does: "Record everything staged", lesson: "three-areas" },
    { cmd: 'git commit -am "message"', does: "Stage tracked files and commit. Skips new files", lesson: "three-areas" },
    { cmd: "git rm --cached <file>", does: "Stop tracking a file but keep it on disk", lesson: "gitignore" },
  ] },
  { group: "Branch and combine", items: [
    { cmd: "git switch -c <branch>", does: "Create a branch and move to it", lesson: "branches-and-head" },
    { cmd: "git switch <branch>", does: "Move to an existing branch", lesson: "branches-and-head" },
    { cmd: "git merge <branch>", does: "Bring a branch into the current one", lesson: "merging" },
    { cmd: "git merge --abort", does: "Give up on a conflicted merge", lesson: "conflicts" },
    { cmd: "git rebase <branch>", does: "Replay your commits on top of another branch", risk: "rewrites", lesson: "rebase" },
    { cmd: "git rebase -i HEAD~4", does: "Squash, reword, drop or reorder the last four", risk: "rewrites", lesson: "interactive-rebase" },
    { cmd: "git branch -d <branch>", does: "Delete a merged branch", lesson: "merging" },
    { cmd: "git branch -D <branch>", does: "Delete a branch even if it is unmerged", risk: "destroys" },
  ] },
  { group: "Share", items: [
    { cmd: "git fetch", does: "Download new commits without touching your branch", lesson: "remotes" },
    { cmd: "git pull --rebase", does: "Fetch, then replay your commits on top", risk: "rewrites", lesson: "push-rejected" },
    { cmd: "git push -u origin <branch>", does: "Push a new branch and remember its upstream", lesson: "remotes" },
    { cmd: "git push --force-with-lease", does: "Replace your own rewritten branch, if nobody else moved it", risk: "destroys", lesson: "push-rejected" },
    { cmd: "git push origin <tag>", does: "Tags need pushing by name", lesson: "stash-pick-tag" },
  ] },
  { group: "Undo and rescue", items: [
    { cmd: "git restore --staged <file>", does: "Unstage, keeping your edit", lesson: "undo-before-commit" },
    { cmd: "git restore <file>", does: "Throw away unstaged edits to a file", risk: "destroys", lesson: "undo-before-commit" },
    { cmd: "git commit --amend", does: "Replace the last commit", risk: "rewrites", lesson: "undo-before-commit" },
    { cmd: "git reset --soft HEAD~1", does: "Take back a commit, keep it staged", risk: "rewrites", lesson: "reset" },
    { cmd: "git reset --hard HEAD~1", does: "Take back a commit and its files", risk: "destroys", lesson: "reset" },
    { cmd: "git revert <commit>", does: "Undo a shared commit with a new one", lesson: "revert" },
    { cmd: "git reflog", does: "Everywhere HEAD has been. Your safety net", lesson: "reflog" },
    { cmd: 'git stash push -u -m "note"', does: "Shelve unfinished work", lesson: "stash-pick-tag" },
    { cmd: "git stash pop", does: "Bring shelved work back", lesson: "stash-pick-tag" },
    { cmd: "git cherry-pick -x <commit>", does: "Copy one commit onto this branch", lesson: "stash-pick-tag" },
  ] },
  { group: "Investigate", items: [
    { cmd: "git log --oneline --graph --all", does: "The whole graph in your terminal" },
    { cmd: "git show <commit>", does: "What one commit changed" },
    { cmd: "git log --follow -p -- <file>", does: "A file's history, across renames" },
    { cmd: 'git log -S "text"', does: "Which commit added or removed this text" },
    { cmd: "git blame -w <file>", does: "Who last touched each line, ignoring whitespace" },
    { cmd: "git diff main...feature", does: "What feature changed since it split off" },
    { cmd: "git bisect start", does: "Binary search for the commit that broke it", lesson: "bisect" },
  ] },
];
