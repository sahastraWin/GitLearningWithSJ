import type { Metadata } from "next";
import { Playground } from "@/components/playground/playground";

export const metadata: Metadata = { title: "Playground", description: "Type real Git commands and watch the commit graph respond. Nothing touches your computer." };

export default function Page() {
  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-8 sm:px-8">
      <h1 className="mb-6 text-4xl font-extrabold tracking-[-0.025em]">Playground</h1>
      <Playground />
    </div>
  );
}
