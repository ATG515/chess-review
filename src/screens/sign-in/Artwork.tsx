import { cx } from "../cx";

/**
 * The pawn with a queen's shadow fills the page on the first step. Later it
 * stays where it is and a frame fades in around its right half, so only an
 * opacity changes. On smaller screens the page covers it instead.
 */
export function Artwork({ framed }: { framed: boolean }) {
  const fade = cx(
    "pointer-events-none fixed transition-opacity motion-panel",
    framed ? "opacity-100" : "opacity-0"
  );
  return (
    <div aria-hidden>
      {/* A little lower on phones, so short ones keep the pawn off the logo. */}
      <picture className="fixed inset-x-0 top-0 -bottom-24 tablet:bottom-0">
        <source
          media="(max-width: 47.99875rem)"
          srcSet="/sign-in/pawn-phone.webp"
        />
        {/* A fixed size and its own two files: next/image has nothing to add. */}
        <img
          src="/sign-in/pawn.webp"
          alt=""
          fetchPriority="high"
          className="size-full object-cover object-bottom desktop:object-center"
        />
      </picture>
      <div className={cx(fade, "inset-0 bg-inset-strong desktop:hidden")} />
      <div
        style={{ boxShadow: "0 0 0 100vmax var(--c-bg-inset-strong)" }}
        className={cx(
          fade,
          "inset-y-16 right-16 left-1/2 ml-16 hidden rounded-3xl desktop:block"
        )}
      />
    </div>
  );
}
