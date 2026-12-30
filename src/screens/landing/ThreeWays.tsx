import { type ReactNode, useRef } from "react";
import { cx } from "../cx";
import { Reveal } from "./Reveal";
import { inOrder } from "./Sweep";
import { useStage } from "./useStage";

const WAYS = [
  {
    title: ["Review your", "games"],
    text: "See every mistake, and the better move.",
    picture: "games",
    alt: "A reviewed game. The queen move is marked as a blunder, and the text beside the board says: You left your rook unguarded.",
  },
  {
    title: ["Learn", "openings"],
    text: "30 openings, one line at a time.",
    picture: "openings",
    alt: "The Italian Game. The text beside the board says: Black guards g5 instead of developing.",
  },
  {
    title: ["Practise", "endgames"],
    text: "77 endgames, from easy wins to hard draws.",
    picture: "endgames",
    alt: "A rook endgame. An arrow shows the best move, and the text says: The sixth rank is closed, the king has no shelter.",
  },
];

/** The list stays still while each scroll brings in the next picture. */
export function ThreeWays({ heading }: { heading: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const { step, show } = useStage(track);

  return (
    <section className="px-16 pt-site-section-gap desktop:-mb-48 desktop:pt-80">
      <div ref={track} className="stage-track">
        {WAYS.map(({ picture }, index) => (
          <span
            key={picture}
            data-stop
            aria-hidden
            className="stage-stop"
            style={inOrder(index)}
          />
        ))}
        <div className="contents desktop:flex desktop:flex-col desktop:justify-center desktop:stage-gap desktop:stage">
          <Reveal className="pb-24 desktop:pb-0">{heading}</Reveal>
          <div className="stage desktop:contents">
            <Reveal className="mx-auto stage-block flex w-full max-w-site flex-col justify-center gap-8 desktop:flex-row">
              <ul className="stage-list flex shrink-0 flex-col gap-8 desktop:w-site-list">
                {WAYS.map(({ title, text, picture }, index) => (
                  <li
                    key={picture}
                    data-open={index === step ? "" : undefined}
                    data-theme="light"
                    className={cx(
                      "relative stage-box overflow-hidden rounded-card settle",
                      index === step
                        ? "bg-signal text-on-signal"
                        : "bg-surface text-primary"
                    )}
                    style={inOrder(index)}
                  >
                    <h3 className="type-h1">
                      <button
                        type="button"
                        aria-expanded={index === step}
                        onClick={() => show(index)}
                        className="absolute inset-0 cursor-pointer rounded-card text-left focus-ring"
                      >
                        <span className="left-20 stage-title whitespace-nowrap desktop:left-28">
                          {title[0]}{" "}
                          <span className="stage-word">{title[1]}</span>
                        </span>
                      </button>
                    </h3>
                    <p className="pointer-events-none absolute right-20 bottom-16 left-20 stage-text type-h3 desktop:right-28 desktop:bottom-28 desktop:left-28">
                      {text}
                    </p>
                  </li>
                ))}
              </ul>
              <div
                className="stage-window min-h-0 min-w-0 shrink overflow-hidden desktop:flex-1 rounded-card settle"
                style={inOrder(3)}
              >
                <div
                  className="flex h-full flex-col gap-8 stage-pictures"
                  style={inOrder(step)}
                >
                  {WAYS.map(({ picture, alt }, index) => (
                    <div
                      key={picture}
                      aria-hidden={index !== step}
                      className="relative h-full shrink-0 overflow-hidden rounded-card bg-raised pt-20 pr-20 desktop:pt-40 desktop:pr-40"
                    >
                      <span aria-hidden className="stage-glow bg-signal" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/landing/${picture}.webp`}
                        alt={alt}
                        width={592}
                        height={481}
                        loading="lazy"
                        className="relative block size-full rounded-tr-card object-cover object-top-right"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
        <div aria-hidden className="stage-room" />
      </div>
    </section>
  );
}
