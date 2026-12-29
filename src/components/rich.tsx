import { Fragment } from "react";

/** Renders `code` and **bold** from lesson text. */
export function Rich({ text }: { text: string }) {
  return text.split(/(`[^`]+`|\*\*.+?\*\*)/).map((part, i) =>
    part.startsWith("`") ? <code key={i} className="rounded bg-inset px-1 py-0.5 text-[0.88em] font-medium break-words text-ink">{part.slice(1, -1)}</code>
    : part.startsWith("**") ? <strong key={i} className="font-bold text-ink"><Rich text={part.slice(2, -2)} /></strong>
    : <Fragment key={i}>{part}</Fragment>);
}
