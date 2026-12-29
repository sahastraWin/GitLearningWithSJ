"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STOPS = [
  { place: "Working directory", cmd: "you edit a file", title: "It starts as an ordinary edit", text: "Your change exists only in your folder. If you lose it now, Git cannot help you." },
  { place: "Staging area", cmd: "git add", title: "You choose it", text: "Staging copies the exact content you want in the next commit. Everything else waits." },
  { place: "Local repository", cmd: "git commit", title: "It becomes history", text: "A snapshot with an ID, an author and a parent. From here it is very hard to lose." },
  { place: "Remote", cmd: "git push", title: "Everyone can have it", text: "The commit travels to the server. Teammates fetch it, byte for byte the same." },
];

/** Pinned scroll story: one change travels through the four places code can live. */
export function Journey() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const caps = gsap.utils.toArray<HTMLElement>(".cap");
      gsap.set(caps, { position: "absolute", inset: 0 });
      gsap.set(caps.slice(1), { autoAlpha: 0, y: 30 });
      gsap.set(".token", { left: "12.5%" });
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: { trigger: root.current, start: "top 60px", end: "+=1800", pin: true, scrub: 0.6, invalidateOnRefresh: true } });
      caps.forEach((cap, i) => {
        if (!i) return void tl.to({}, { duration: 0.4 });
        tl.to(".token", { left: `${12.5 + i * 25}%`, duration: 1 }, `s${i}`)
          .to(".fill", { scaleX: i / 3, duration: 1 }, `s${i}`)
          .to(caps[i - 1], { autoAlpha: 0, y: -30, duration: 0.4 }, `s${i}`)
          .to(cap, { autoAlpha: 1, y: 0, duration: 0.5 }, `s${i}+=0.5`)
          .fromTo(`.stop-${i}`, { borderColor: "var(--rail-strong)" }, { borderColor: "var(--line-3)", duration: 0.2 }, `s${i}+=0.8`)
          .to({}, { duration: 0.6 });
      });
    });
  }, { scope: root });

  return (
    <section ref={root} className="mt-24 bg-platform sm:mt-32" aria-labelledby="journey">
      <div className="mx-auto flex min-h-[calc(100dvh-60px)] max-w-[1320px] flex-col justify-center px-5 py-14 sm:px-8">
        <h2 id="journey" className="max-w-[18ch] text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl">Follow one change, door to door</h2>
        <div className="relative mt-20 mb-14 sm:mt-28">
          <div className="absolute top-5 right-[12.5%] left-[12.5%] h-2.5 rounded-full bg-inset" aria-hidden><div className="fill h-full origin-left scale-x-0 rounded-full bg-line-3" /></div>
          <div className="token absolute -top-11 left-[12.5%] z-20 hidden -translate-x-1/2 rounded-md bg-train px-3 py-1.5 font-mono text-sm font-bold whitespace-nowrap text-on-train shadow-lift motion-safe:block" aria-hidden>times.txt</div>
          <ol className="relative grid grid-cols-4">
            {STOPS.map((s, i) => (
              <li key={s.place} className="flex flex-col items-center text-center">
                <span className={`stop-${i} size-12 rounded-full border-[7px] bg-card ${i ? "border-input" : "border-line-3"}`} aria-hidden />
                <span className="mt-3 text-[13px] leading-tight font-bold sm:text-lg">{s.place}</span>
                <code className="mt-1 text-xs text-ink-3 sm:text-sm">{s.cmd}</code>
              </li>
            ))}
          </ol>
        </div>
        <div className="relative min-h-44 motion-reduce:grid motion-reduce:gap-8 sm:min-h-36">
          {STOPS.map((s) => (
            <div key={s.title} className="cap max-w-[56ch]">
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">{s.title}</h3>
              <p className="mt-2 text-lg text-ink-2">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
