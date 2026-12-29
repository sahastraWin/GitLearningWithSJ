"use client";
import { DraftingCompass, Moon, Sun } from "lucide-react";
import { useProgress, useStored } from "@/hooks/use-stored";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const THEMES = [
  { id: "day", label: "Day theme", Icon: Sun },
  { id: "night", label: "Night theme", Icon: Moon },
  { id: "blueprint", label: "Blueprint theme", Icon: DraftingCompass },
];

/** Runs before first paint so the page never flashes the wrong theme. */
export const themeScript = `try{var t=localStorage.getItem("sj-theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"night":"day")`;

export function ThemeToggle() {
  const [stored, store] = useStored("sj-theme");
  const { ready } = useProgress();
  const pick = (id: string) => {
    if (!id) return;
    const apply = () => {
      document.documentElement.dataset.theme = id;
      store(id);
    };
    if (document.startViewTransition) document.startViewTransition(apply).ready.catch(() => {}); // rejects when a quicker click replaces it
    else apply();
  };
  // The server cannot know the theme, so nothing is marked until the page is live.
  const current = stored ?? (ready ? document.documentElement.dataset.theme ?? "" : "");
  return (
    <ToggleGroup type="single" value={current} onValueChange={pick} aria-label="Colour theme" className="rounded-md bg-inset p-0.5">
      {THEMES.map(({ id, label, Icon }) => (
        <ToggleGroupItem key={id} value={id} aria-label={label} title={label} className="size-9 min-w-9 rounded-[5px] p-0 text-ink-3 data-[state=on]:bg-platform data-[state=on]:text-ink data-[state=on]:shadow-lift">
          <Icon className="size-4" />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
