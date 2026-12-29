export type LineId = "foundations" | "branching" | "remotes" | "rescue" | "teams";
export type VisualId = "repo" | "generations" | "objects" | "interactive-rebase" | "bisect" | "pull-request" | "strategies" | "pipeline";

export interface Step {
  title: string;
  /** Supports `code` and **bold**. */
  body: string;
  cmds?: string[];
  /** This step is meant to show Git refusing. */
  fails?: boolean;
}

export interface Lesson {
  slug: string;
  line: LineId;
  title: string;
  /** Short name for the metro map. */
  station: string;
  summary: string;
  visual: VisualId;
  /** Starts from a server that already has commits, not cloned yet. */
  seeded?: boolean;
  setup?: string[];
  steps: Step[];
  takeaways: string[];
  pitfall: string;
  quiz: { q: string; options: string[]; answer: number; why: string };
  interview: { q: string; a: string };
}

export const LINES: Record<LineId, { name: string; color: number; blurb: string }> = {
  foundations: { name: "Foundations", color: 1, blurb: "What Git records, and where it keeps it." },
  branching: { name: "Branching", color: 2, blurb: "Split the track, then bring it back together." },
  remotes: { name: "Remotes", color: 3, blurb: "Share commits with a server and a team." },
  rescue: { name: "Rescue", color: 4, blurb: "Undo mistakes and find lost work." },
  teams: { name: "Teams", color: 5, blurb: "How real projects ship with Git." },
};
