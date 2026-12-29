import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1320px] px-5 py-28 sm:px-8">
      <h1 className="text-5xl font-extrabold tracking-tight">No station here</h1>
      <p className="mt-3 mb-6 text-lg text-ink-2">This address is not on the map. It may have been rebased away.</p>
      <Button asChild className="h-12 px-6 text-base"><Link href="/">Back to the map</Link></Button>
    </div>
  );
}
