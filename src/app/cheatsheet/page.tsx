import type { Metadata } from "next";
import { Cheatsheet } from "@/components/cheatsheet";

export const metadata: Metadata = { title: "Cheat sheet", description: "Git commands by task, marked when they rewrite history or can lose work." };

export default function Page() {
  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-10 sm:px-8">
      <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl">Cheat sheet</h1>
      <p className="mt-3 mb-7 max-w-[58ch] text-lg text-ink-2">Commands by what you want to do. A coloured tag means pause first.</p>
      <Cheatsheet />
    </div>
  );
}
