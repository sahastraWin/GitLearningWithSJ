import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Journey } from "@/components/home/journey";
import { MetroMap } from "@/components/home/metro-map";
import { TwoHistories } from "@/components/home/two-histories";

const MORE = [
  { href: "/playground", title: "Break things safely", text: "A terminal wired to a live graph, with undo. Take on seven rescue challenges." },
  { href: "/compare", title: "See beyond Git", text: "Mercurial, Jujutsu, Subversion and Perforce, side by side." },
  { href: "/cheatsheet", title: "Find the command", text: "Searchable, with a warning on every command that can lose work." },
];

export default function Home() {
  return (
    <>
      <MetroMap />
      <Journey />
      <TwoHistories />
      <nav className="mx-auto mt-28 max-w-[1320px] px-5 sm:px-8" aria-label="More to explore">
        {MORE.map((m) => (
          <Link key={m.href} href={m.href} className="group grid items-baseline gap-x-8 gap-y-1 border-t py-7 last:border-b sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
            <span className="text-2xl font-bold tracking-tight">{m.title}</span>
            <span className="text-lg text-ink-2">{m.text}</span>
            <ArrowRight className="size-6 self-center transition-transform duration-200 group-hover:translate-x-1.5" aria-hidden />
          </Link>
        ))}
      </nav>
    </>
  );
}
