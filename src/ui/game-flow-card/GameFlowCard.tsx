import { cx } from "../lib/cx";
import {
  type Band,
  type FlowLink,
  type FlowStep,
  type FlowTone,
  layoutFlow,
  type PlacedNode,
} from "./layoutFlow";

export type { FlowLink, FlowNode, FlowStep, FlowTone } from "./layoutFlow";

export interface GameFlowCardProps {
  /** What the chart shows, in one or two sentences. */
  headline: string;
  /** The same in one short sentence, for phones. */
  shortHeadline: string;
  /** After move 10, going into the endgame, and the result. */
  steps: [FlowStep, FlowStep, FlowStep];
  /** From the first step to the second, and from the second to the third. */
  links: [FlowLink[], FlowLink[]];
}

const BAR: Record<FlowTone, string> = {
  win: "bg-result-win",
  draw: "bg-result-draw",
  loss: "bg-result-loss",
  none: "bg-border-default",
};

const BAND: Record<FlowTone, string> = {
  win: "var(--c-result-win)",
  draw: "var(--c-result-draw)",
  loss: "var(--c-result-loss)",
  none: "var(--c-border-default)",
};

/** From the design. The bands take the room that is left. */
const WIDE = {
  sizes: { top: 44, bars: 260, gap: 22 },
  columns: "9.375rem 0.875rem 1fr 0.875rem 1fr 0.875rem 10.25rem",
};
const COMPACT = {
  sizes: { top: 44, bars: 248, gap: 21 },
  columns: "0 0.625rem 1fr 0.625rem 1fr 0.625rem 4.625rem",
};

/** Where every game went, from the opening to the result. */
export function GameFlowCard({
  headline,
  shortHeadline,
  steps,
  links,
}: GameFlowCardProps) {
  return (
    <section className="rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 desktop:p-28">
      <h2>
        <span className="type-h4 desktop:hidden">{shortHeadline}</span>
        <span className="hidden type-h3 desktop:inline">{headline}</span>
      </h2>
      <div className="pt-20 desktop:hidden">
        <Flow steps={steps} links={links} compact />
      </div>
      <div className="hidden pt-28 desktop:block">
        <Flow steps={steps} links={links} />
      </div>
    </section>
  );
}

interface FlowProps extends Pick<GameFlowCardProps, "steps" | "links"> {
  compact?: boolean;
}

function Flow({ steps, links, compact = false }: FlowProps) {
  const { sizes, columns: gridTemplateColumns } = compact ? COMPACT : WIDE;
  const { columns, bands, height } = layoutFlow(steps, links, sizes);
  return (
    <div className="grid" style={{ gridTemplateColumns, height }}>
      <span />
      <Step
        title={compact ? steps[0].shortTitle : steps[0].title}
        nodes={columns[0]}
        compact={compact}
        labelsBefore={!compact}
      />
      <Bands bands={bands[0]} height={height} />
      <Step
        title={compact ? steps[1].shortTitle : steps[1].title}
        nodes={columns[1]}
        compact={compact}
      />
      <Bands bands={bands[1]} height={height} />
      <Step
        title={compact ? steps[2].shortTitle : steps[2].title}
        nodes={columns[2]}
        compact={compact}
      />
    </div>
  );
}

interface StepProps {
  title: string;
  nodes: PlacedNode[];
  compact: boolean;
  /** Puts the labels left of the bar, the word first. */
  labelsBefore?: boolean;
}

function Step({ title, nodes, compact, labelsBefore = false }: StepProps) {
  return (
    // Above the bands, because the labels lie on them.
    <div className="relative z-1">
      <h3
        className={cx(
          "absolute left-0 whitespace-nowrap text-secondary",
          compact ? "top-12 type-caption" : "top-4 type-label-m"
        )}
      >
        {title}
      </h3>
      <ul>
        {nodes.map(({ id, label, shortLabel, games, tone, y, height }) => (
          <li
            key={id}
            className={cx("absolute inset-x-0 rounded-xs", BAR[tone])}
            style={{ top: y, height }}
          >
            <span
              className={cx(
                "absolute top-1/2 flex -translate-y-1/2 items-center whitespace-nowrap",
                compact ? "gap-4 type-label-xs" : "gap-8 type-label-m",
                labelsBefore
                  ? "right-full mr-12 flex-row-reverse"
                  : cx("left-full", compact ? "ml-6" : "ml-12")
              )}
            >
              <span className="type-numeral-xs">{games}</span>
              {compact ? (shortLabel ?? label) : label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bands({ bands, height }: { bands: Band[]; height: number }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
      className="size-full"
    >
      {bands.map((band) => (
        <path
          key={band.key}
          d={getBandPath(band)}
          fill={BAND[band.tone]}
          opacity={0.4}
        />
      ))}
    </svg>
  );
}

/** A ribbon that leaves and arrives level. */
const getBandPath = ({ fromY, toY, height }: Band): string =>
  [
    `M0 ${fromY}C50 ${fromY} 50 ${toY} 100 ${toY}`,
    `V${toY + height}`,
    `C50 ${toY + height} 50 ${fromY + height} 0 ${fromY + height}Z`,
  ].join("");
