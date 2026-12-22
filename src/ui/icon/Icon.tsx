import { icons, type IconName } from "./icons";

export type { IconName };

export interface IconProps {
  name: IconName;
  /** 16 in dense rows, 20 in controls, 24 when it stands alone. */
  size?: 16 | 18 | 20 | 24;
}

/** Takes its colour from the text around it. Always decorative: name the control instead. */
export function Icon({ name, size = 20 }: IconProps) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d={icons[name]} />
    </svg>
  );
}
