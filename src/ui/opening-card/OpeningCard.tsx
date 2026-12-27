import Link from "next/link";
import type { Side } from "@/core";
import { MiniBoard } from "../mini-board/MiniBoard";
import { ProgressBar } from "../progress-bar/ProgressBar";

export interface OpeningCardProps {
  name: string;
  /** The moves after the first one: "1…e5 2.Nf3 Nc6 3.Bc4". */
  moves: string;
  /** What it aims for, in a few words. */
  tagline: string;
  fen: string;
  /** The side the player learns it for. */
  side?: Side;
  lines: number;
  learnt: number;
  href: string;
}

/** One opening to pick. */
export function OpeningCard({
  name,
  moves,
  tagline,
  fen,
  side = "white",
  lines,
  learnt,
  href,
}: OpeningCardProps) {
  return (
    <Link
      href={href}
      className="flex gap-16 rounded-lg bg-inset p-12 focus-ring wash"
    >
      <span className="w-96 shrink-0 self-start tablet:w-128">
        <MiniBoard fen={fen} orientation={side} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-title-m text-primary">{name}</span>
        <span className="type-mono-notation-s text-secondary">{moves}</span>
        <span className="mt-8 type-body-s text-secondary">{tagline}</span>
        <span className="mt-auto flex flex-col gap-6 pt-8">
          {learnt > 0 ? (
            <>
              <span className="type-label-s text-primary">
                {learnt} of {lines} lines
              </span>
              <ProgressBar
                label={`${name}, lines learnt`}
                value={(learnt / lines) * 100}
              />
            </>
          ) : (
            <span className="type-label-s text-secondary">{lines} lines</span>
          )}
        </span>
      </span>
    </Link>
  );
}
