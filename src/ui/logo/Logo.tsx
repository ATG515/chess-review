import { APP } from "@/config/app";

export interface LogoProps {
  /** "menu" is the icon with the name, for the sidebar. "icon" is the icon alone. "full" is for the sign-in page. */
  layout?: "menu" | "icon" | "full";
  /** The surface behind it. Lime has the "menu" layout only. */
  on?: "light" | "dark" | "lime";
}

const FILES = {
  menu: { file: "logo-menu", width: 167, height: 32 },
  icon: { file: "icon-small-lime", width: 32, height: 32 },
  full: { file: "logo", width: 213, height: 40 },
};

/** Drawn files from public/brand. Never retype the name in another font. */
export function Logo({ layout = "menu", on = "light" }: LogoProps) {
  const { file, width, height } = FILES[layout];
  const source = layout === "icon" ? file : `${file}-on-${on}`;
  return (
    // An SVG needs none of the resizing that next/image does.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/brand/${source}.svg`}
      alt={APP.name}
      width={width}
      height={height}
      className="block"
    />
  );
}
