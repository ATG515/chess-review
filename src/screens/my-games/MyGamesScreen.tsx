import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/router";
import type { GameId, GameOutcome } from "@/core";
import {
  Avatar,
  Button,
  EmptyState,
  FilterChips,
  GameRow,
  GameRowHeadings,
  IconButton,
  Menu,
  type MenuEntry,
  PlayerForm,
  ScreenTitle,
  SearchField,
  Tabs,
} from "@/ui";
import type { GameView, GroupView, MyGamesView } from "./describeMyGames";
import type { Filters } from "./filters";
import { PasteGame } from "./PasteGame";

export interface MyGamesScreenProps {
  view: MyGamesView;
  filters: Filters;
  onChange: (filters: Filters) => void;
  /** Of every account, to recognise the player in a pasted game. */
  usernames: string[];
  /** The name for the avatar. */
  avatar: string;
  /** "Ann on Chess.com" or "All accounts". */
  accountLabel: string;
  accountItems: MenuEntry[];
  /** Games being checked on request. */
  checking: ReadonlySet<GameId>;
  onCheck: (id: GameId) => void;
  /** Asks the chess sites for new games. */
  onRefresh: () => void;
}

const RESULTS: { value: GameOutcome | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "win", label: "Won" },
  { value: "draw", label: "Drawn" },
  { value: "loss", label: "Lost" },
];

export function MyGamesScreen({
  view,
  filters,
  onChange,
  usernames,
  avatar,
  accountLabel,
  accountItems,
  checking,
  onCheck,
  onRefresh,
}: MyGamesScreenProps) {
  const router = useRouter();
  const [isPasting, setPasting] = useState(false);
  const { tabs, empty, groups } = view;
  const changeTab = (tab: Filters["tab"]) => onChange({ ...filters, tab });
  const months: MenuEntry[] = view.months.map(({ value, label }) => ({
    label,
    selected: value === view.month,
    onSelect: () =>
      onChange({ ...filters, month: value === "all" ? undefined : value }),
  }));

  const refresh = (
    <IconButton
      icon="refresh"
      label="Get new games"
      variant="secondary"
      onClick={onRefresh}
    />
  );

  return (
    <div className="flex flex-col gap-16 desktop:gap-24">
      <header className="flex items-center gap-16">
        <span className="hidden desktop:block">
          <Avatar name={avatar} size="lg" />
        </span>
        <div className="min-w-0 flex-1 px-4 desktop:px-0">
          <ScreenTitle first="Pick a game" second="to learn from" />
        </div>
        <span className="flex items-center gap-8 desktop:hidden">
          <IconButton
            icon="plus"
            label="Paste a game"
            variant="secondary"
            onClick={() => setPasting(true)}
          />
          {refresh}
        </span>
        <span className="hidden items-center gap-8 desktop:flex">
          <Button
            label="Paste a game"
            leadingIcon="plus"
            onClick={() => setPasting(true)}
          />
          <Menu
            align="end"
            items={accountItems}
            trigger={
              <Button label={accountLabel} trailingIcon="chevron-down" />
            }
          />
          {refresh}
        </span>
      </header>
      <PasteGame
        open={isPasting}
        onClose={() => setPasting(false)}
        usernames={usernames}
      />

      <div className="flex flex-col gap-12">
        <div className="hidden desktop:block">
          <Tabs
            label="Time control"
            tabs={tabs}
            value={filters.tab}
            onChange={changeTab}
          />
        </div>
        <div className="desktop:hidden">
          <Tabs
            label="Time control"
            tabs={tabs.map(({ value, label }) => ({ value, label }))}
            value={filters.tab}
            onChange={changeTab}
            fullWidth
          />
        </div>

        <section
          aria-label="Games"
          className="flex flex-col gap-8 rounded-2xl bg-surface pt-16 pb-8 shadow-elevation-1 desktop:gap-20 desktop:pt-20"
        >
          <FilterBar
            view={view}
            filters={filters}
            onChange={onChange}
            months={months}
          />
          {empty ? (
            <div className="flex flex-col gap-8 transition-opacity motion-panel starting:opacity-0">
              <PhoneHeading note="0 games" month={view} months={months} />
              <EmptyState
                icon={filters.search ? "search" : "timer"}
                title={empty.title}
                accent={empty.accent}
                body={empty.body}
                action={{
                  label: empty.action.label,
                  onSelect: () => {
                    const { action } = empty;
                    if ("href" in action) void router.push(action.href);
                    else onChange(action.filters);
                  },
                }}
              />
            </div>
          ) : (
            <GameList
              list={`${filters.tab} ${view.month}`}
              groups={groups}
              view={view}
              months={months}
              checking={checking}
              onCheck={onCheck}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function FilterBar({
  view,
  filters,
  onChange,
  months,
}: Pick<MyGamesScreenProps, "view" | "filters" | "onChange"> & {
  months: MenuEntry[];
}) {
  const search = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const isSearching = isOpen || Boolean(filters.search);
  const { form, rating, monthLabel } = view;

  return (
    <div className="flex flex-wrap items-center gap-8 px-16 desktop:gap-12 desktop:px-20">
      <div
        ref={search}
        className={
          isSearching
            ? "w-full desktop:max-w-field"
            : "hidden w-full desktop:block desktop:max-w-field"
        }
      >
        <SearchField
          label="Search opponent or opening"
          value={filters.search ?? ""}
          onChange={(text) => {
            onChange({ ...filters, search: text || undefined });
            if (!text) setOpen(false);
          }}
        />
      </div>
      <div className="flex-1 desktop:flex-none">
        <FilterChips
          label="Result"
          chips={RESULTS}
          value={filters.outcome ?? "all"}
          onChange={(value) =>
            onChange({
              ...filters,
              outcome: value === "all" ? undefined : value,
            })
          }
        />
      </div>
      {!isSearching && (
        <span className="desktop:hidden">
          <IconButton
            icon="search"
            label="Search"
            variant="secondary"
            size="small"
            onClick={() => {
              // Phones only open the keyboard during the press itself.
              flushSync(() => setOpen(true));
              search.current?.querySelector("input")?.focus();
            }}
          />
        </span>
      )}
      <div className="hidden flex-1 items-center justify-end gap-12 desktop:flex">
        {rating ? (
          <p className="flex items-center gap-8 type-caption text-secondary">
            <span className="type-numeral-s text-primary">{rating.value}</span>
            {rating.label}
            {rating.lastPlayed && (
              <span className="pl-12 text-tertiary">{rating.lastPlayed}</span>
            )}
          </p>
        ) : (
          <PlayerForm {...form} />
        )}
        <Menu
          align="end"
          items={months}
          trigger={<Button label={monthLabel} trailingIcon="chevron-down" />}
        />
      </div>
    </div>
  );
}

const ROWS_AT_ONCE = 12;

/** Adds rows while people scroll, so a big month opens as fast as a small one. */
function GameList({
  list,
  groups,
  view,
  months,
  checking,
  onCheck,
}: {
  /** Names the tab and month. Another list starts from its top again. */
  list: string;
  groups: GroupView[];
  view: MyGamesView;
  months: MenuEntry[];
} & Pick<MyGamesScreenProps, "checking" | "onCheck">) {
  const [limit, setLimit] = useState(ROWS_AT_ONCE);
  const [shownList, setShownList] = useState(list);
  // Not with a key, so that rows found in both lists stay as they are.
  if (shownList !== list) {
    setShownList(list);
    setLimit(ROWS_AT_ONCE);
  }
  const end = useRef<HTMLDivElement>(null);
  const total = groups.reduce((sum, { games }) => sum + games.length, 0);
  const hasMore = total > limit;

  useEffect(() => {
    if (!hasMore || !end.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLimit((rows) => rows + ROWS_AT_ONCE);
      },
      { rootMargin: "800px" }
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, limit]);

  const visible = takeRows(groups, limit);

  return (
    <div className="flex flex-col gap-20">
      {visible.map(({ title, note, games }, index) => (
        <section key={title} aria-label={title}>
          <div className="hidden items-baseline gap-8 px-20 pb-4 desktop:flex">
            <h2 className="type-h4 text-primary">{title}</h2>
            <span className="type-mono-meta text-tertiary">{note}</span>
          </div>
          <PhoneHeading
            title={title}
            note={note}
            month={index === 0 ? view : undefined}
            months={months}
          />
          {index === 0 && <GameRowHeadings />}
          <ul>
            {games.map((game) => (
              <Row
                key={game.id}
                game={game}
                checking={checking.has(game.id)}
                onCheck={onCheck}
              />
            ))}
          </ul>
        </section>
      ))}
      {hasMore && <div ref={end} />}
    </div>
  );
}

const takeRows = (groups: GroupView[], limit: number): GroupView[] => {
  const taken: GroupView[] = [];
  let left = limit;
  for (const group of groups) {
    if (left <= 0) break;
    taken.push({ ...group, games: group.games.slice(0, left) });
    left -= group.games.length;
  }
  return taken;
};

function Row({
  game: { id, canCheck, ...game },
  checking,
  onCheck,
}: {
  game: GameView;
  checking: boolean;
  onCheck: (id: GameId) => void;
}) {
  return (
    <li className="group/item transition-opacity motion-panel starting:opacity-0">
      <div className="mx-16 h-1 bg-border-subtle group-first/item:hidden desktop:mx-20" />
      <GameRow
        {...game}
        checking={checking}
        onCheck={canCheck ? () => onCheck(id) : undefined}
      />
    </li>
  );
}

/** On phones the month sits beside the first heading. */
function PhoneHeading({
  title,
  note,
  month,
  months,
}: {
  title?: string;
  note: string;
  month?: MyGamesView;
  months: MenuEntry[];
}) {
  return (
    <div className="flex h-32 items-center gap-8 px-16 desktop:hidden">
      {title && (
        <h2 className="min-w-0 truncate type-title-m text-primary">{title}</h2>
      )}
      <span className="flex-1 type-mono-meta whitespace-nowrap text-tertiary">
        {note}
      </span>
      {month && (
        <span className="-mr-12">
          <Menu
            align="end"
            items={months}
            trigger={
              <Button
                label={month.shortMonthLabel}
                variant="ghost"
                size="small"
                trailingIcon="chevron-down"
              />
            }
          />
        </span>
      )}
    </div>
  );
}
