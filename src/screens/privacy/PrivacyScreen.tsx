import Link from "next/link";
import type { ReactNode } from "react";
import { APP } from "@/config/app";
import { routes } from "@/config/routes";
import { Logo } from "@/ui";

/** Change it with every change to the text below. */
const UPDATED = "25 December 2026";

/**
 * What the app keeps and sends. It has to stay true: update it in the same
 * pull request as anything that stores something new or contacts a new service.
 */
export function PrivacyScreen() {
  return (
    <div className="min-h-dvh app-surface">
      <main className="mx-auto flex w-full max-w-settings flex-col gap-32 px-20 pt-20 pb-64 tablet:px-32 tablet:pt-40">
        <Link
          href={routes.landing}
          className="self-start rounded-md focus-ring"
        >
          <Logo />
        </Link>

        <header className="flex flex-col gap-12">
          <h1 className="type-h1 text-primary">Privacy policy</h1>
          <p className="type-body-s text-secondary">Last updated {UPDATED}</p>
          <p className="type-body-l text-primary">
            {APP.name} is a free app for reviewing your chess games. There are
            no ads, and we never sell your data. We count visits without cookies
            and without finding out who you are. You can use the app without an
            account, and delete your data whenever you like.
          </p>
        </header>

        <Section title="What stays in your browser">
          <p>
            Your games, their analysis, your practice results, the move labels
            you correct, the chess accounts you add and your settings are saved
            in your own browser. The chess engine also runs on your device. If
            you don’t log in, we have no copy of your saved progress.
          </p>
          <p>
            We use this browser storage to make the app work, including to keep
            you logged in. We don’t use cookies for advertising or tracking.
          </p>
        </Section>

        <Section title="If you log in with Google">
          <p>
            Logging in saves your progress to an account, so that you can use it
            on another device.
          </p>
          <List>
            <li>
              <strong>From Google</strong> we receive your name, email address,
              profile picture and Google account number. We use your email
              address and account number to log you in, and show you the email
              address in Settings. Your name and picture come with the login and
              we don’t use them. We can’t see your Google password, your Gmail
              or anything else in your Google account.
            </li>
            <li>
              <strong>In your account</strong> we keep the same progress that is
              in your browser. Games include your opponents’ usernames, as
              Chess.com and Lichess show them publicly.
            </li>
            <li>
              <strong>About each login</strong> we keep the time, IP address and
              type of browser, to keep accounts secure.
            </li>
          </List>
          <p>
            We only use what Google gives us for logging in. We don’t use it for
            ads or to train AI, and we share it with nobody except Supabase,
            which stores the accounts for us, and Google, which holds our
            backups.
          </p>
        </Section>

        <Section title="If you give feedback">
          <p>
            We receive what you write, the screenshots you add and, if you want
            a reply, your email address. We also receive the kind of page you
            were on, without which game, and the type of your browser and the
            size of its window. We only use this to improve the app and to
            answer you.
          </p>
          <p>
            Feedback isn’t connected to your account, so deleting your account
            doesn’t delete it. Write to us and we’ll delete it for you.
          </p>
        </Section>

        <Section title="Services the app uses">
          <List>
            <li>
              <strong>Chess.com and Lichess.</strong> When you enter a username,
              your browser asks that site for its public profile and games. The
              site sees the username and your IP address. We never ask for your
              password there.
            </li>
            <li>
              <strong>Supabase</strong> runs our login and stores accounts and
              feedback, in Mumbai, India.
            </li>
            <li>
              <strong>Google Drive</strong> holds our private backups. Every
              night we copy all accounts and their saved progress there, in case
              something goes wrong. We delete each copy after about 30 days.
            </li>
            <li>
              <strong>Vercel</strong> runs this website. Like any web host, it
              handles your IP address and keeps short technical logs. It also
              counts visits for us, so that we know how many people use the app.
              For each page you open, it records the time, the kind of page, the
              site you came from, your approximate location, such as your city,
              and your type of device and browser. It recognises repeat visits
              within a day by a code made from your browser’s request, and
              discards that code after 24 hours. We leave usernames and which
              game you opened out of the page address, and we don’t connect
              visits to accounts. Vercel{" "}
              <TextLink href="https://vercel.com/docs/analytics/privacy-policy">
                explains what it records
              </TextLink>
              .
            </li>
            <li>
              <strong>Cloudflare</strong> runs the AI that writes about your
              games. When you open a game, our website receives its moves,
              result and clock times. It sends Cloudflare a description of how
              the game went, up to five mistakes and up to three good moves.
              Names, usernames and your IP address are left out. Cloudflare{" "}
              <TextLink href="https://developers.cloudflare.com/workers-ai/platform/privacy/">
                says it doesn’t train AI on this
              </TextLink>
              . To stop misuse, our website counts requests by IP address for a
              short time and doesn’t save that count.
            </li>
          </List>
          <p>
            Some of these companies work outside your country, including in the
            United States. We don’t give your data to anyone else, unless the
            law requires it.
          </p>
        </Section>

        <Section title="Deleting your data">
          <p>
            Open <TextLink href={routes.settings}>Settings</TextLink> and choose
            Delete my data. While you are logged in, that deletes your account
            and everything in it, and clears this browser. It can’t be undone.
            Otherwise it clears this browser only. Our backups still hold your
            data until they are deleted, about 30 days later. Technical logs
            disappear on their own after a short time. Visit counts aren’t
            linked to you, so we can’t find or delete yours.
          </p>
          <p>
            We keep your account, with up to 1,000 of your newest games, until
            you delete it. Your Chess.com, Lichess and Google accounts are never
            changed. You can also disconnect {APP.name} in your{" "}
            <TextLink href="https://myaccount.google.com/connections">
              Google account
            </TextLink>
            .
          </p>
        </Section>

        <Section title="Your questions and rights">
          <p>
            You can ask us for a copy of your data, or to correct or delete it,
            by writing to{" "}
            <TextLink href={`mailto:${APP.contactEmail}`}>
              {APP.contactEmail}
            </TextLink>
            . Please write from the email address you log in with, so we know it
            is you.
          </p>
          <p>
            If you are under 13, or under the age your country sets for online
            accounts, ask a parent before logging in.
          </p>
          <p>If this policy changes, we update this page and its date.</p>
        </Section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-12 type-body-l text-primary">
      <h2 className="type-h3">{title}</h2>
      {children}
    </section>
  );
}

const List = ({ children }: { children: ReactNode }) => (
  <ul className="flex list-disc flex-col gap-12 pl-20">{children}</ul>
);

const TextLink = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <Link
    href={href}
    className="rounded-sm underline underline-offset-2 focus-ring"
  >
    {children}
  </Link>
);
