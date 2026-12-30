import { useState } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import {
  ENDGAME_TYPES,
  type EndgameSummary,
  type EndgameType,
  type EndgameTypeId,
} from "@/lib/endgames";
import type { EndgameProgress } from "@/lib/progress";
import {
  BoardHeader,
  Button,
  EndgameCard,
  EndgameTypeRow,
  FilterChips,
  Headline,
  MiniBoard,
  type PieceProps,
  Skeleton,
} from "@/ui";
import { cx } from "../cx";
import {
  findType,
  statusOf,
  testStorage,
  useEndgameProgress,
} from "./useEndgames";
import { boardAfter, DIFFICULTY, GOAL, sideOf } from "./words";

const white = (type: PieceProps["type"]): PieceProps => ({
  color: "white",
  type,
});
const black = (type: PieceProps["type"]): PieceProps => ({
  color: "black",
  type,
});

const PIECES: Record<EndgameTypeId, [PieceProps, PieceProps]> = {
  checkmates: [white("queen"), black("king")],
  pawn: [white("king"), white("pawn")],
  rook: [white("rook"), white("pawn")],
  queen: [white("queen"), black("pawn")],
  bishop: [white("bishop"), white("pawn")],
  knight: [white("knight"), white("pawn")],
  "different-pieces": [white("bishop"), black("knight")],
};

export function EndgamesScreen() {
  const { query, isReady } = useRouter();
  const known = useEndgameProgress();
  const picked = ENDGAME_TYPES.find(({ id }) => id === query.type);
  if (!known || !isReady) {
    return (
      <div className="flex flex-col gap-28 pt-8" aria-busy="true">
        <Title />
        <div className="h-128">
          <Skeleton shape="block" on="page" />
        </div>
      </div>
    );
  }
  return <Choose known={known} picked={picked} />;
}

const Title = () => (
  <Headline first="Which endgame will" second="you practise?" size="screen" />
);

/** The types on the left, and the positions of one of them on the right. */
function Choose({
  known,
  picked,
}: {
  known: EndgameProgress[];
  /** Named in the address. On a phone, it has the page to itself. */
  picked?: EndgameType;
}) {
  const router = useRouter();
  const [halfway] = useState(() => testStorage.latest());
  // Comes back to where the player was busy last.
  const shown = picked ?? findType(known[0]?.endgame) ?? ENDGAME_TYPES[0];
  const passed = countOf(known, shown).passed;
  const going = findType(halfway?.id)?.positions.find(
    ({ id }) => id === halfway?.id
  );

  return (
    <div className="flex flex-col gap-28 desktop:pt-8">
      <div className={cx("pt-8 desktop:pt-0", picked && "max-desktop:hidden")}>
        <Title />
      </div>
      {picked && (
        <div className="desktop:hidden">
          <BoardHeader
            title={picked.name}
            subtitle={
              passed
                ? `${passed} of ${picked.positions.length} passed`
                : `${picked.positions.length} positions`
            }
            backLabel="Back to Practice Endgames"
            onBack={() => void router.push(routes.endgames)}
          />
        </div>
      )}
      <div className="flex flex-col gap-16 desktop:flex-row desktop:items-start">
        <div
          className={cx(
            // It stays in view while the positions scroll.
            "desktop:sticky desktop:top-8 desktop:w-panel-side desktop:shrink-0",
            picked && "max-desktop:hidden"
          )}
        >
          {/* In a short window it scrolls by itself. The edge is for the shadows. */}
          <div className="flex flex-col gap-16 desktop:-m-8 desktop:max-h-dvh desktop:overflow-y-auto desktop:p-8 desktop:scroll-quiet">
            {going && halfway && <CarryOn {...going} moves={halfway.moves} />}
            <nav
              aria-label="Types of endgame"
              className="shrink-0 rounded-2xl bg-surface p-12 shadow-elevation-1"
            >
              <ul className="flex flex-col gap-4">
                {ENDGAME_TYPES.map((type) => (
                  <li key={type.id}>
                    <EndgameTypeRow
                      name={type.name}
                      pieces={PIECES[type.id]}
                      total={type.positions.length}
                      {...countOf(known, type)}
                      active={type === shown}
                      href={routes.endgameType(type.id)}
                    />
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
        <div className={cx("min-w-0 flex-1", !picked && "max-desktop:hidden")}>
          <Positions key={shown.id} type={shown} known={known} />
        </div>
      </div>
    </div>
  );
}

const countOf = (known: EndgameProgress[], { positions }: EndgameType) => {
  const all = positions.map(({ id }) => statusOf(known, id));
  return {
    passed: all.filter((status) => status === "passed").length,
    learnt: all.filter((status) => status === "learnt").length,
  };
};

const FILTERS = [
  { value: "all" as const, label: "All" },
  { value: "win" as const, label: GOAL.win },
  { value: "draw" as const, label: GOAL.draw },
];

function Positions({
  type: { name, text, positions },
  known,
}: {
  type: EndgameType;
  known: EndgameProgress[];
}) {
  const [filter, setFilter] = useState<"all" | EndgameSummary["goal"]>("all");
  const hasBoth = new Set(positions.map(({ goal }) => goal)).size > 1;
  // They go from easy to difficult, so it is the first one still to pass.
  const next = positions.find(({ id }) => statusOf(known, id) !== "passed");
  const isNew = positions.every(({ id }) => !statusOf(known, id));
  return (
    <section className="flex flex-col gap-20 rounded-2xl bg-surface p-12 shadow-elevation-1 tablet:p-16 desktop:p-28">
      <div className="flex flex-col gap-16 max-desktop:p-4">
        <div className="flex flex-col gap-4">
          <h2 className="type-title-l text-primary max-desktop:hidden">
            {name}
          </h2>
          <p className="type-body-l text-secondary">{text}</p>
        </div>
        {hasBoth && (
          <FilterChips
            label="Goal"
            chips={FILTERS}
            value={filter}
            onChange={setFilter}
          />
        )}
      </div>
      <ul className="endgame-cards">
        {positions
          .filter(({ goal }) => filter === "all" || goal === filter)
          .map(({ id, name, fen, goal, difficulty }) => (
            <li key={id} className="grid">
              <EndgameCard
                name={name}
                fen={fen}
                side={sideOf(fen)}
                goal={GOAL[goal]}
                difficulty={DIFFICULTY[difficulty]}
                cue={
                  id === next?.id ? (isNew ? "Start here" : "Next") : undefined
                }
                status={statusOf(known, id)}
                href={routes.endgame(id)}
              />
            </li>
          ))}
      </ul>
    </section>
  );
}

function CarryOn({
  id,
  name,
  fen,
  moves,
}: EndgameSummary & { moves: string[] }) {
  return (
    <section className="flex shrink-0 flex-col gap-20 rounded-2xl bg-ink p-20 text-on-ink shadow-elevation-1 desktop:p-24">
      <div className="flex items-center gap-16">
        <span className="w-96 shrink-0">
          <MiniBoard fen={boardAfter(fen, moves)} orientation={sideOf(fen)} />
        </span>
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className="type-title-l">{name}</h2>
          <p className="type-body-m text-on-ink-muted">
            You left a test halfway.
          </p>
        </div>
      </div>
      <Button
        label="Carry on"
        variant="primary"
        trailingIcon="arrow-right"
        fullWidth
        href={routes.testEndgame(id)}
      />
    </section>
  );
}
