import { cx } from "../lib/cx";

export interface AvatarProps {
  /** The player's name. Their initials and colour come from it. */
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /** Say who it is when the name isn't written next to it. */
  announced?: boolean;
}

const SIZE = {
  xs: "size-avatar-xs type-label-xs",
  sm: "size-avatar-sm type-label-xs",
  md: "size-avatar-md type-label-s",
  lg: "size-avatar-lg type-label-m",
  xl: "size-avatar-xl type-title-l",
};

const TINTS = [
  "bg-avatar-tan-bg text-avatar-tan-text",
  "bg-avatar-sage-bg text-avatar-sage-text",
  "bg-avatar-blue-bg text-avatar-blue-text",
];

/** "ATG_515" gives AT, "Magnus Carlsen" gives MC. */
export function initialsOf(name: string): string {
  const words = name.split(/[\s_.-]+/).filter((word) => /\p{L}/u.test(word));
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => word.match(/\p{L}/u)?.[0])
      : [...(words[0] ?? name)].slice(0, 2);
  return letters.join("").toUpperCase();
}

/** The same player always gets the same colour. */
const tintOf = (name: string) =>
  TINTS[
    [...name.toLowerCase()].reduce((sum, c) => sum + c.charCodeAt(0), 0) %
      TINTS.length
  ];

export function Avatar({ name, size = "md", announced = false }: AvatarProps) {
  const initials = initialsOf(name);
  return (
    <span
      role={announced ? "img" : undefined}
      aria-label={announced ? name : undefined}
      aria-hidden={announced ? undefined : true}
      className={cx(
        "inline-grid shrink-0 place-items-center rounded-round border border-avatar-ring select-none",
        SIZE[size],
        tintOf(name)
      )}
    >
      {size === "xs" || size === "sm" ? initials[0] : initials}
    </span>
  );
}
