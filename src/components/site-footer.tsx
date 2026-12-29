import { Button } from "@/components/ui/button";
import { AUTHOR, REPO_URL } from "@/content/site";
import { GitHubIcon } from "./github-icon";

/** The end of the line: whoever built it is the last station. */
export function SiteFooter() {
  return (
    <footer className="mt-24 overflow-x-clip border-t">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <section aria-label="Author" className="flex flex-wrap items-center gap-x-6 gap-y-6 py-12">
          <a href={AUTHOR.url} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden className="relative shrink-0">
            <span className="absolute top-1/2 right-1/2 h-2.5 w-screen -translate-y-1/2 bg-line-1" />
            <span className="relative grid size-20 place-items-center overflow-hidden rounded-full border-4 border-ink bg-platform text-xl font-extrabold">
              SJ
              {/* The initials stay visible if the photo cannot load. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={AUTHOR.avatar} alt="" width={80} height={80} loading="lazy" className="absolute inset-0 size-full object-cover" />
            </span>
          </a>
          <div className="mr-auto">
            <p className="text-sm text-ink-3">Made by</p>
            <p className="text-2xl font-bold tracking-tight">{AUTHOR.name}</p>
            <a href={AUTHOR.url} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center font-mono text-sm text-ink-2 underline-offset-4 hover:text-ink hover:underline">@{AUTHOR.handle}</a>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="h-11 px-5"><a href={AUTHOR.url} target="_blank" rel="noreferrer"><GitHubIcon className="size-4.5" />GitHub profile</a></Button>
            <Button asChild variant="outline" className="h-11 px-5"><a href={REPO_URL} target="_blank" rel="noreferrer">Source code</a></Button>
          </div>
        </section>
        <p className="border-t py-6 text-sm text-ink-3">Free to use, with no sign up. Your progress stays in this browser.</p>
      </div>
    </footer>
  );
}
