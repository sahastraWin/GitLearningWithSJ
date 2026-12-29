export type SystemId = "git" | "hg" | "jj" | "svn" | "p4";

export interface System {
  id: SystemId;
  name: string;
  model: "Distributed" | "Centralised";
  line: number;
  since: string;
  pitch: string;
  revision: string;
  offline: string;
  branch: string;
  binaries: string;
  pickWhen: string;
}

export const SYSTEMS: System[] = [
  { id: "git", name: "Git", model: "Distributed", line: 2, since: "2005", pitch: "The default for source code. Every clone holds the full history.", revision: "Content hash, a1b2c3d", offline: "Commit, branch, log and diff all work", branch: "A movable label on a commit", binaries: "Needs Git LFS", pickWhen: "Almost always, for code" },
  { id: "hg", name: "Mercurial", model: "Distributed", line: 3, since: "2005", pitch: "Same model as Git with a smaller, more consistent command set. There is no staging area.", revision: "Content hash plus a local number", offline: "Commit, branch, log and diff all work", branch: "Bookmarks act like Git branches; named branches are permanent", binaries: "Largefiles or LFS extension", pickWhen: "Joining a project that already uses it" },
  { id: "jj", name: "Jujutsu", model: "Distributed", line: 5, since: "2019", pitch: "A newer tool that works on Git repositories. Your folder is always a commit, and every operation can be undone.", revision: "Stable change ID plus commit hash", offline: "Everything works", branch: "Mostly unnamed; bookmarks when you push", binaries: "Same limits as Git", pickWhen: "You want easier history editing on a Git remote" },
  { id: "svn", name: "Subversion", model: "Centralised", line: 4, since: "2000", pitch: "One server, one simple numbered history. Found in older enterprise projects.", revision: "Increasing number, r1042", offline: "Edit and diff; no commits or log", branch: "A copied directory path on the server", binaries: "Handles them naturally, with locking", pickWhen: "Existing tooling depends on it" },
  { id: "p4", name: "Perforce", model: "Centralised", line: 1, since: "1995", pitch: "Built for enormous repositories and huge binary files. Common in game studios.", revision: "Changelist number, 48210", offline: "Limited; you reconcile later", branch: "Streams on the server", binaries: "Excellent, with exclusive checkout", pickWhen: "Games and media with huge assets" },
];

export const PHRASEBOOK: { want: string; cmds: Record<SystemId, string> }[] = [
  { want: "Get a copy", cmds: { git: "git clone <url>", hg: "hg clone <url>", jj: "jj git clone <url>", svn: "svn checkout <url>", p4: "p4 sync" } },
  { want: "See what changed", cmds: { git: "git status", hg: "hg status", jj: "jj status", svn: "svn status", p4: "p4 opened" } },
  { want: "Track a new file", cmds: { git: "git add <file>", hg: "hg add <file>", jj: "automatic", svn: "svn add <file>", p4: "p4 add <file>" } },
  { want: "Start editing", cmds: { git: "just edit", hg: "just edit", jj: "just edit", svn: "just edit", p4: "p4 edit <file>" } },
  { want: "Record a change", cmds: { git: "git commit -m", hg: "hg commit -m", jj: "jj commit -m", svn: "svn commit -m", p4: "p4 submit -d" } },
  { want: "Share it", cmds: { git: "git push", hg: "hg push", jj: "jj git push", svn: "already shared", p4: "already shared" } },
  { want: "Get others' work", cmds: { git: "git pull", hg: "hg pull -u", jj: "jj git fetch", svn: "svn update", p4: "p4 sync" } },
  { want: "Start a branch", cmds: { git: "git switch -c x", hg: "hg bookmark x", jj: "jj new", svn: "svn copy trunk branches/x", p4: "p4 switch -c x" } },
  { want: "Discard edits", cmds: { git: "git restore <file>", hg: "hg revert <file>", jj: "jj restore <file>", svn: "svn revert <file>", p4: "p4 revert <file>" } },
  { want: "Read history", cmds: { git: "git log", hg: "hg log", jj: "jj log", svn: "svn log", p4: "p4 changes" } },
];

export const HOSTS = [
  { name: "GitHub", known: "Largest open-source community, Actions, Copilot", pick: "The general default, and open source", request: "Pull request", ci: ".github/workflows/*.yml", self: "Paid Enterprise Server" },
  { name: "GitLab", known: "One integrated DevSecOps platform, nested groups", pick: "You want one tool, or your own servers", request: "Merge request", ci: ".gitlab-ci.yml", self: "Free self-managed edition" },
  { name: "Bitbucket", known: "Deep Jira integration", pick: "The company relies on Jira", request: "Pull request", ci: "bitbucket-pipelines.yml", self: "Data Center" },
  { name: "Azure DevOps", known: "Boards, Repos and Pipelines", pick: "Microsoft-focused enterprises", request: "Pull request", ci: "azure-pipelines.yml", self: "Azure DevOps Server" },
  { name: "Gitea / Forgejo", known: "Lightweight and open source", pick: "A small server you run yourself", request: "Pull request", ci: ".gitea/workflows/*.yml", self: "Yes, that is the point" },
];
