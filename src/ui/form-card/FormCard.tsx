import Link from "next/link";
import type { GameOutcome } from "@/core";
import { cx } from "../lib/cx";
import { Tooltip } from "../tooltip/Tooltip";

export interface FormGame {
  id: string;
  href: string;
  /** 0 to 100. */
  accuracy: number;
  result: GameOutcome;
  /** "83%, won against Anna" */
  label: string;
}

export interface FormCardProps {
  /** How it is going, in one sentence. */
  headline: string;
  /** The numbers behind it. */
  body: string;
  /** Oldest first. */
  games: FormGame[];
  /** A line across each half: the average of the older and the newer games. */
  averages?: { before: number; now: number };
  /** Up to three numbers under the chart. */
  facts: { label: string; value: string }[];
}

const RESULT: Record<GameOutcome, { label: string; mark: string }> = {
  win: { label: "Won", mark: "rounded-round bg-result-win" },
  draw: { label: "Drew", mark: "rounded-round bg-result-draw" },
  // A square, so that the colour isn't the only difference.
  loss: { label: "Lost", mark: "rounded-xs bg-result-loss" },
};

const TOP = 100;

/** Accuracy in the last games, one mark for each. */
export function FormCard({
  headline,
  body,
  games,
  averages,
  facts,
}: FormCardProps) {
  const lowest = Math.min(...games.map(({ accuracy }) => accuracy));
  const bottom = Math.min(60, Math.floor(lowest / 10) * 10);
  const getY = (accuracy: number) =>
    `${(100 * (TOP - accuracy)) / (TOP - bottom)}%`;
  const results = (["win", "draw", "loss"] as const).filter((wanted) =>
    games.some(({ result }) => result === wanted)
  );

  return (
    <section className="flex h-full flex-col gap-20 rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 desktop:p-28">
      <div className="flex flex-col gap-8">
        <h3 className="type-h4 desktop:type-h3">{headline}</h3>
        <p className="type-body-m text-secondary">{body}</p>
      </div>

      <div className="flex min-h-128 flex-1 flex-col gap-12">
        <div className="flex items-center justify-between gap-16 type-caption text-secondary">
          <span>Accuracy, last {games.length} games</span>
          <span className="flex gap-12">
            {results.map((result) => (
              <span key={result} className="flex items-center gap-6">
                <span className={cx("size-8", RESULT[result].mark)} />
                {RESULT[result].label}
              </span>
            ))}
          </span>
        </div>
        <div className="flex h-128 flex-1 gap-12 py-8">
          <div aria-hidden className="relative w-28 type-caption text-tertiary">
            {[TOP, (TOP + bottom) / 2, bottom].map((value) => (
              <span
                key={value}
                className="absolute right-0 -translate-y-1/2"
                style={{ top: getY(value) }}
              >
                {value}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            {[TOP, (TOP + bottom) / 2, bottom].map((value) => (
              <span
                key={value}
                aria-hidden
                className="absolute inset-x-0 border-t border-subtle"
                style={{ top: getY(value) }}
              />
            ))}
            {averages && (
              <>
                <Average top={getY(averages.before)} half="left-0" />
                <Average top={getY(averages.now)} half="right-0" isNow />
              </>
            )}
            <ul className="absolute inset-0 flex">
              {games.map(({ id, href, accuracy, result, label }) => (
                <li key={id} className="flex-1">
                  <Tooltip label={label}>
                    <Link
                      href={href}
                      aria-label={label}
                      className="relative block size-full rounded-sm focus-ring wash"
                    >
                      <span
                        className={cx(
                          "absolute left-1/2 size-12 -translate-1/2 border-2 border-surface",
                          RESULT[result].mark
                        )}
                        style={{ top: getY(accuracy) }}
                      />
                    </Link>
                  </Tooltip>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {averages && (
          <p className="flex pl-40 type-caption text-secondary">
            <span className="flex-1">
              {Math.round(averages.before)}% average before
            </span>{" "}
            <span className="flex-1 text-primary">
              {Math.round(averages.now)}% in the last {games.length / 2}
            </span>
          </p>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-12 border-t border-default pt-16">
        {facts.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-4">
            <dt className="type-body-s text-secondary">{label}</dt>
            <dd className="type-numeral-s">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Average({
  top,
  half,
  isNow = false,
}: {
  top: string;
  half: "left-0" | "right-0";
  isNow?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cx(
        "absolute w-1/2 border-t-2",
        half,
        isNow ? "border-strong" : "border-default"
      )}
      style={{ top }}
    />
  );
}
