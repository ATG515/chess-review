import Link from "next/link";
import type { ReactNode } from "react";
import { APP } from "@/config/app";
import { routes } from "@/config/routes";
import { Button, ClassificationBadge, Icon, Logo, MiniBoard } from "@/ui";
import { cx } from "../cx";
import { DitherPicture } from "./DitherPicture";
import { Reveal } from "./Reveal";
import { inOrder, Sweep } from "./Sweep";
import { ThreeWays } from "./ThreeWays";

const BLOCK = "overflow-hidden rounded-block bg-raised";
const COLUMN = "mx-auto w-full max-w-site";
const START = { label: "Get started", href: routes.login };

/** The design is in Figma, on the page "Website · Landing page". */
export function LandingScreen() {
  return (
    <div
      data-site
      data-theme="dark"
      className="min-h-dvh overflow-x-clip app-surface"
    >
      <main className="bg-canvas">
        <Hero />
        <div className="relative site-band">
          <DitherPicture src="/landing/pawns.webp" focus={0.533} first />
        </div>
        <Features />
        <ThreeWays
          heading={
            <Heading first="Three ways" second="to get better." accent />
          }
        />
        <Steps />
        <Free />
        <Questions />
        <Close />
      </main>
    </div>
  );
}

function Hero() {
  return (
    <Reveal
      as="header"
      atOnce
      className="flex flex-col items-center gap-site-hero-gap px-16 pt-site-hero-top pb-site-hero-top text-center"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/icon-lime.svg"
        alt=""
        width={72}
        height={72}
        className="block size-56 settle tablet:size-site-icon"
      />
      <Heading
        as="h1"
        first="See where your"
        second="games slip away."
        text={`${APP.name} checks your games and shows you what to practise next.`}
        large
        startAt={1}
      />
      <div className="flex flex-col items-center gap-16">
        {/* One under the other, as wide as the wider one. */}
        <div className="flex flex-col gap-12">
          <div className="settle" style={inOrder(4)}>
            <Button
              {...START}
              trailingIcon="arrow-right"
              variant="primary"
              size="huge"
              fullWidth
            />
          </div>
          <div className="settle" style={inOrder(5)}>
            <Button
              label="View on GitHub"
              href={APP.sourceUrl}
              leadingIcon="github"
              size="huge"
              fullWidth
            />
          </div>
        </div>
        <p
          className="flex items-center gap-8 rounded-round border border-default bg-raised px-12 py-8 type-label-s text-secondary settle"
          style={inOrder(6)}
        >
          <span aria-hidden className="size-6 rounded-round bg-signal" />
          Free, with your Chess.com or Lichess username
        </p>
      </div>
    </Reveal>
  );
}

/** Two short lines, the second in the italic. Each slides up on its own. */
function Heading({
  as: Tag = "h2",
  first,
  second,
  text,
  large = false,
  accent = large,
  align = "center",
  startAt = 0,
}: {
  as?: "h1" | "h2";
  first: string;
  second: string;
  text?: string;
  /** For the first and last line of the page. */
  large?: boolean;
  /** Lime in the italic. */
  accent?: boolean;
  align?: "center" | "start";
  startAt?: number;
}) {
  return (
    <div
      className={cx(
        "flex flex-col gap-16 text-center tablet:gap-24",
        align === "start" && "tablet:text-left"
      )}
    >
      <Tag className="flex flex-col">
        <Sweep
          order={startAt}
          className={cx(
            "text-primary",
            large ? "type-display-xl" : "type-display-l"
          )}
        >
          {first}{" "}
        </Sweep>
        <Sweep
          order={startAt + 1}
          className={cx(
            large ? "type-accent-xl" : "type-accent-l",
            accent ? "text-accent" : "text-primary"
          )}
        >
          {second}
        </Sweep>
      </Tag>
      {text && (
        <p className="mx-auto max-w-words type-body-m text-secondary tablet:type-body-l">
          <Sweep order={startAt + 2}>{text}</Sweep>
        </p>
      )}
    </div>
  );
}

/** A picture of the app. The block it sits in cuts off its lower edge. */
function AppWindow({
  name,
  width,
  height,
  phone,
  alt,
}: {
  name: string;
  width: number;
  height: number;
  phone: { width: number; height: number };
  alt: string;
}) {
  return (
    <picture>
      <source
        media="(max-width: 47.99875rem)"
        srcSet={`/landing/${name}-phone.webp`}
        width={phone.width}
        height={phone.height}
      />
      {/* Two files made for their sizes: next/image has nothing to add. */}
      {}
      <img
        src={`/landing/${name}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        className="block h-auto w-full rounded-t-window come-up"
      />
    </picture>
  );
}

function Features() {
  const window = "px-site-window-side pt-site-window-top";
  return (
    <section
      aria-label={`What ${APP.name} does`}
      className="px-16 pt-site-section-top"
    >
      <div className={cx(COLUMN, "flex flex-col gap-8")}>
        <Reveal className={cx(BLOCK, window)}>
          <AppWindow
            name="review"
            width={864}
            height={488}
            phone={{ width: 290, height: 520 }}
            alt="A reviewed game. The board marks a queen move as a blunder, and an arrow shows the rook it left unguarded."
          />
        </Reveal>
        <Reveal className="grid gap-8 tablet:grid-cols-3">
          <Feature
            order={0}
            title="Every move, named"
            text="From brilliant to blunder, with a plain sentence on why."
          >
            <Badges />
          </Feature>
          <Feature
            order={1}
            title="Find the better move"
            text="Go back to where it went wrong and try again on the board."
          >
            <SmallBoard />
          </Feature>
          <Feature
            order={2}
            title="See your habits"
            text="Find the part of the game that costs you most."
          >
            <Dots />
          </Feature>
        </Reveal>
        <Reveal className={cx(BLOCK, window)}>
          <AppWindow
            name="home"
            width={864}
            height={576}
            phone={{ width: 290, height: 520 }}
            alt="Home. It says: You get winning positions, now keep them. Below are the last 20 games, the ratings, and where games are won and lost."
          />
        </Reveal>
      </div>
    </section>
  );
}

function Feature({
  order,
  title,
  text,
  children,
}: {
  order: number;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <article
      className={cx(
        BLOCK,
        "flex flex-col items-center gap-32 px-24 py-site-block-top text-center settle"
      )}
      style={inOrder(order)}
    >
      <div aria-hidden className="relative size-site-art">
        {children}
      </div>
      <div className="flex max-w-site-words flex-col gap-8">
        <h3 className="type-h4 text-primary">
          <Sweep order={order + 2}>{title}</Sweep>
        </h3>
        <p className="type-body-m text-secondary">
          <Sweep order={order + 3}>{text}</Sweep>
        </p>
      </div>
    </article>
  );
}

function Badges() {
  const places = [
    { quality: "brilliant", at: "top-0 left-1/2 -translate-x-1/2" },
    { quality: "mistake", at: "top-1/2 right-0 -translate-y-1/2" },
    { quality: "blunder", at: "bottom-0 left-1/2 -translate-x-1/2" },
    { quality: "best", at: "top-1/2 left-0 -translate-y-1/2" },
  ] as const;
  return places.map(({ quality, at }, index) => (
    <span key={quality} className={cx("absolute", at)}>
      <span className="block pop-in" style={inOrder(index * 2)}>
        <ClassificationBadge quality={quality} size="huge" />
      </span>
    </span>
  ));
}

function SmallBoard() {
  return (
    <>
      <div className="size-full overflow-hidden rounded-window">
        <div className="quarter-board">
          <MiniBoard
            fen="3p4/1N6/8/P2P4/8/8/8/8 w - - 0 1"
            lastMove={{ from: "c5", to: "b7" }}
          />
        </div>
      </div>
      {/* On the corner of the knight's square. */}
      <span className="absolute top-1/4 left-1/2 -translate-1/2">
        <span className="block pop-in" style={inOrder(6)}>
          <ClassificationBadge quality="best" size="large" />
        </span>
      </span>
    </>
  );
}

/** Won, lost and never ahead, as on Home. */
const GAMES = "wwnlnwwnllnwllnwwwnw";
const GAME_LOOK: Record<string, string> = {
  w: "bg-result-win",
  l: "bg-result-loss",
  n: "border-2 border-strong opacity-50",
};

function Dots() {
  return (
    <div className="grid h-full grid-cols-5 content-center gap-8">
      {[...GAMES].map((game, index) => (
        <span
          key={index}
          className="block size-32 pop-in"
          style={inOrder(index)}
        >
          <span
            className={cx("block size-full rounded-round", GAME_LOOK[game])}
          />
        </span>
      ))}
    </div>
  );
}

const STEPS = [
  { title: "Enter your username", text: "From Chess.com or Lichess." },
  { title: "We check every move", text: "Stockfish runs in your browser." },
  { title: "Practise three moves", text: "The ones that cost you most." },
];

function Steps() {
  return (
    <Section>
      <Reveal>
        <Heading
          first="Start with"
          second="your username."
          text="No password. We only read your public games."
        />
      </Reveal>
      <Reveal className={cx(COLUMN, "grid gap-8 tablet:grid-cols-3")}>
        {STEPS.map(({ title, text }, index) => (
          <article
            key={title}
            className={cx(
              BLOCK,
              "flex min-h-site-tile flex-col justify-between gap-24 p-site-block-padding settle"
            )}
            style={inOrder(index)}
          >
            <h3 className="type-h1 text-primary tablet:type-h2">
              <Sweep order={index + 2}>{title}</Sweep>
            </h3>
            <div className="flex items-end gap-16">
              <p className="flex-1 type-body-m text-secondary">
                <Sweep order={index + 3}>{text}</Sweep>
              </p>
              <span aria-hidden className="type-numeral-m text-primary">
                <Sweep order={index + 3}>{index + 1}</Sweep>
              </span>
            </div>
          </article>
        ))}
      </Reveal>
    </Section>
  );
}

const INCLUDED = [
  "Chess.com and Lichess games",
  "Top 3 lines for every move",
  "Games against the computer",
  "Works on phone and computer",
  "Open source",
];

function Free() {
  return (
    <Section>
      <Reveal>
        <Heading first="Free for" second="every player." />
      </Reveal>
      <Reveal
        className={cx(
          COLUMN,
          "flex flex-col gap-16 overflow-hidden rounded-block bg-board-square-dark px-16 pt-16 tablet:flex-row tablet:items-start tablet:gap-24 tablet:pt-32 tablet:pr-0 tablet:pl-32"
        )}
      >
        <div
          data-theme="light"
          className="flex shrink-0 flex-col gap-40 rounded-window bg-surface px-24 pt-24 pb-24 settle tablet:mb-32 tablet:w-site-pocket tablet:gap-64 tablet:px-32 tablet:pb-32"
        >
          <div className="flex flex-col gap-20">
            <p className="type-display-price text-primary">
              <Sweep order={2}>Free</Sweep>
            </p>
            <hr className="border-t border-default" />
            <ul className="flex flex-col gap-20">
              {INCLUDED.map((item, index) => (
                <li
                  key={item}
                  className="flex items-center gap-12 type-body-l text-secondary"
                >
                  <span className="text-primary">
                    <Icon name="check-circle" size={24} />
                  </span>
                  <Sweep order={index + 3}>{item}</Sweep>
                </li>
              ))}
            </ul>
          </div>
          <Button
            {...START}
            trailingIcon="arrow-right"
            variant="ink"
            size="huge"
            fullWidth
          />
        </div>
        <div className="min-w-0 flex-1 self-stretch">
          <picture>
            <source
              media="(max-width: 47.99875rem)"
              srcSet="/landing/play-phone.webp"
              width={326}
              height={360}
            />
            {}
            <img
              src="/landing/play.webp"
              alt="A game against the computer, with dots on the squares a piece can go to."
              width={632}
              height={532}
              loading="lazy"
              className="block h-auto w-full rounded-t-window object-cover object-top-left come-up tablet:h-full tablet:rounded-tr-none"
            />
          </picture>
        </div>
      </Reveal>
    </Section>
  );
}

const QUESTIONS = [
  {
    question: "Is it really free?",
    answer: "Yes. There is nothing to buy and no card to enter.",
  },
  {
    question: "Do you need my password?",
    answer:
      "No. Your username is enough, because your games on those sites are public.",
  },
  {
    question: "Which sites does it work with?",
    answer: "Chess.com and Lichess. You can add your accounts from both.",
  },
  {
    question: "What checks my games?",
    answer:
      "Stockfish, a very strong chess engine. It runs in your browser, on your own device. AI only helps to put the biggest mistakes into words.",
  },
  {
    question: "Can I keep my progress?",
    answer:
      "Yes. It stays in your browser. If you log in with Google, you also have it on your other devices.",
  },
  {
    question: "Can I see the code?",
    answer:
      "Yes. Chess Review is open source, so anyone can read the code and make their own copy. The link is at the bottom of this page.",
  },
];

function Questions() {
  return (
    <Section>
      <div
        className={cx(
          COLUMN,
          "flex flex-col gap-24 tablet:flex-row tablet:gap-64"
        )}
      >
        <Reveal className="tablet:flex-2">
          <Heading first="Before" second="you start." align="start" />
        </Reveal>
        <Reveal className="tablet:flex-3">
          {QUESTIONS.map(({ question, answer }, index) => (
            <details
              key={question}
              name="questions"
              open={index === 0}
              className="group border-b border-subtle"
            >
              <summary className="flex no-marker cursor-pointer items-center gap-16 rounded-md py-20 focus-ring">
                <h3 className="flex-1 type-h4 text-primary">
                  <Sweep order={index}>{question}</Sweep>
                </h3>
                <span className="text-secondary transition-transform motion-panel group-open:rotate-180">
                  <Icon name="chevron-down" />
                </span>
              </summary>
              <p className="-mt-12 pb-20 type-body-m text-secondary">
                <Sweep order={index + 1}>{answer}</Sweep>
              </p>
            </details>
          ))}
        </Reveal>
      </div>
    </Section>
  );
}

function Section({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col gap-site-head-gap px-16 pt-site-section-gap">
      {children}
    </section>
  );
}

const FOOTER = [
  {
    title: "App",
    links: [
      START,
      { label: "Play the computer", href: routes.play },
      { label: "Log in", href: routes.login },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Contact", href: `mailto:${APP.contactEmail}` },
      { label: "Privacy", href: routes.privacy },
      { label: "Source code", href: APP.sourceUrl },
    ],
  },
];

/** The last line and the footer share one panel, over the closing picture. */
function Close() {
  return (
    <div className="relative px-16 pt-site-section-gap pb-16 tablet:pb-32">
      <div className="absolute inset-x-0 top-1/3 bottom-0">
        <DitherPicture src="/landing/closing.webp" focus={0.461} />
      </div>
      <div
        className={cx(
          COLUMN,
          "relative rounded-block bg-raised px-site-panel-padding pt-64 pb-32 tablet:pt-104 tablet:pb-56"
        )}
      >
        <Reveal className="flex flex-col items-center gap-32 pb-64 tablet:gap-40 tablet:pb-104">
          <Heading first="Every pawn has" second="a queen in it." large />
          <div className="settle" style={inOrder(2)}>
            <Button
              {...START}
              trailingIcon="arrow-right"
              variant="primary"
              size="huge"
            />
          </div>
        </Reveal>
        <footer>
          <div className="flex flex-col gap-32 border-t border-subtle pt-32 pb-32 tablet:flex-row tablet:gap-40 tablet:pt-48 tablet:pb-56">
            <div className="flex flex-1 flex-col gap-16">
              <Logo on="dark" />
              <p className="max-w-menu type-body-s text-secondary">
                {APP.description}
              </p>
            </div>
            {FOOTER.map(({ title, links }) => (
              <nav
                key={title}
                aria-label={title}
                className="flex flex-col gap-12 type-label-m tablet:w-1/5"
              >
                <p className="text-tertiary">{title}</p>
                {links.map(({ label, href }) => (
                  <Link
                    key={label}
                    href={href}
                    className="w-fit rounded-md text-primary underline-offset-4 focus-ring hover:underline"
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
          <div className="flex justify-between gap-16 border-t border-subtle pt-24 pb-40 type-body-s text-tertiary tablet:pb-64">
            <p>© 2026 {APP.name}</p>
            <p>
              Based on{" "}
              <a
                href={APP.basedOn.url}
                className="rounded-md underline-offset-4 focus-ring hover:underline"
              >
                {APP.basedOn.name}
              </a>
            </p>
          </div>
          <Reveal atEdge>
            <Sweep>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/wordmark-lime.svg"
                alt=""
                width={454}
                height={57}
                className="block h-auto w-full"
              />
            </Sweep>
          </Reveal>
        </footer>
      </div>
    </div>
  );
}
