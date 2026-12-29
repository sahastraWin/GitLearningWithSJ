import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonExtras } from "@/components/lesson/lesson-extras";
import { LessonPlayer } from "@/components/lesson/lesson-player";
import { LESSONS, lessonBySlug } from "@/content/lessons";
import { LINES } from "@/content/types";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => LESSONS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = lessonBySlug((await params).slug);
  return l ? { title: l.title, description: l.summary } : {};
}

export default async function LessonPage({ params }: Props) {
  const { slug } = await params;
  const lesson = lessonBySlug(slug);
  if (!lesson) notFound();
  const next = LESSONS[LESSONS.indexOf(lesson) + 1];
  const line = LINES[lesson.line];
  const mates = LESSONS.filter((l) => l.line === lesson.line);
  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-8 sm:px-8">
      <nav aria-label={`${line.name} line`} className="flex flex-wrap items-center gap-x-1 gap-y-0 text-sm">
        <span className="mr-2 rounded px-2 py-0.5 font-bold text-on-line" style={{ background: `var(--line-${line.color})` }}>{line.name}</span>
        {mates.map((m) => <Link key={m.slug} href={`/learn/${m.slug}`} aria-current={m === lesson ? "page" : undefined} className="flex min-h-9 items-center px-2 font-semibold text-ink-3 hover:text-ink aria-[current]:text-ink aria-[current]:underline aria-[current]:underline-offset-4">{m.station}</Link>)}
      </nav>
      <header className="mt-4 mb-8">
        <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl">{lesson.title}</h1>
        <p className="mt-3 max-w-[62ch] text-lg text-ink-2">{lesson.summary}</p>
      </header>
      <LessonPlayer key={slug} lesson={lesson} />
      <LessonExtras key={`${slug}-x`} lesson={lesson} next={next && { slug: next.slug, title: next.title }} />
    </div>
  );
}
