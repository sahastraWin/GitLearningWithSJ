import type { Metadata } from "next";
import { Compare } from "@/components/compare";
import { HOSTS } from "@/content/systems";

export const metadata: Metadata = { title: "Compare version control systems", description: "Git, Mercurial, Jujutsu, Subversion and Perforce side by side, plus GitHub, GitLab and other hosts." };

export default function Page() {
  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-10 sm:px-8">
      <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl">Git is not the only network</h1>
      <p className="mt-3 mb-8 max-w-[62ch] text-lg text-ink-2">Pick a system, record a change, then cut the network. The difference between distributed and centralised shows up immediately.</p>
      <Compare />
      <section className="mt-20" aria-labelledby="hosts">
        <h2 id="hosts" className="text-3xl font-extrabold tracking-tight">Where repositories live</h2>
        <p className="mt-2 text-ink-2">These host Git. The commands you type stay the same on all of them.</p>
        <div className="mt-5 overflow-x-auto rounded-xl bg-card shadow-lift ring-1 ring-border" tabIndex={0} role="group" aria-label="Hosting platforms">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead><tr className="border-b">{["Platform", "Known for", "Choose it when", "Review is called", "Pipeline file", "Self-hosting"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
            <tbody>{HOSTS.map((h) => <tr key={h.name} className="border-b last:border-0"><th scope="row" className="px-4 py-3 font-bold whitespace-nowrap">{h.name}</th><td className="px-4 py-3">{h.known}</td><td className="px-4 py-3">{h.pick}</td><td className="px-4 py-3">{h.request}</td><td className="px-4 py-3 font-mono text-[13px]">{h.ci}</td><td className="px-4 py-3">{h.self}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
