/** Draws the design values for the catalogue's Foundations pages. */
import tokens from "../tokens/tokens.json";
import { Icon, type IconName } from "../icon/Icon";
import { icons } from "../icon/icons";

const variable = (name: string) => `var(--c-${name.replaceAll("/", "-")})`;

export function ColorTable({ group }: { group: "color" | "chess" }) {
  const rows = Object.entries(tokens[group]);
  return (
    <div className="grid grid-cols-2 gap-8 tablet:grid-cols-3">
      {rows.map(([name, value]) => (
        <div key={name} className="flex items-center gap-12">
          <span
            className="size-control-md shrink-0 rounded-md border border-default"
            style={{ background: variable(name) }}
          />
          <span className="flex flex-col">
            <code className="type-mono-meta text-primary">{name}</code>
            <span className="type-caption text-tertiary">
              {value.light} · {value.dark}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function TypeTable() {
  return (
    <div className="flex flex-col gap-24">
      {Object.entries(tokens.text)
        .filter(([name]) => !name.startsWith("Mobile/"))
        .map(([name, style]) => {
          const className = `type-${name
            .replace("Heading/", "")
            .toLowerCase()
            .replaceAll("/", "-")
            .replaceAll(" ", "-")}`;
          return (
            <div key={name} className="flex flex-col gap-4">
              {/* A class built from pieces isn't in the stylesheet, so the same
                  values are set here directly. */}
              <span
                className="text-primary"
                style={{
                  fontFamily: `"${style.font} Variable", "${style.font}"`,
                  fontSize: style.size,
                  lineHeight: `${style.line}px`,
                  fontWeight: style.weight,
                  fontStyle:
                    style.font === "Instrument Serif" ? "italic" : "normal",
                  letterSpacing: `${style.spacing / 100}em`,
                }}
              >
                {style.font === "Doto" ? "82.4" : "Knight takes f7"}
              </span>
              <code className="type-mono-meta text-tertiary">
                {className} · {style.font} {style.size}/{style.line}
              </code>
            </div>
          );
        })}
    </div>
  );
}

export function SpaceTable() {
  return (
    <div className="flex flex-col gap-8">
      {tokens.space.map((value) => (
        <div key={value} className="flex items-center gap-16">
          <code className="w-64 type-mono-meta text-secondary">{value}</code>
          <span className="h-12 bg-signal" style={{ width: value }} />
        </div>
      ))}
    </div>
  );
}

export function RadiusTable() {
  return (
    <div className="flex flex-wrap gap-16">
      {Object.entries(tokens.radius).map(([name, value]) => (
        <div key={name} className="flex flex-col items-center gap-8">
          <span
            className="size-64 border border-strong bg-inset"
            style={{ borderRadius: value }}
          />
          <code className="type-mono-meta text-secondary">
            {name} · {value}
          </code>
        </div>
      ))}
    </div>
  );
}

export function IconTable() {
  return (
    <div className="flex flex-wrap gap-8">
      {(Object.keys(icons) as IconName[]).map((name) => (
        <div
          key={name}
          className="flex w-128 flex-col items-center gap-8 p-12 text-primary"
        >
          <Icon name={name} size={24} />
          <code className="type-mono-meta text-tertiary">{name}</code>
        </div>
      ))}
    </div>
  );
}
