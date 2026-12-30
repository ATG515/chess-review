import type { ReactNode } from "react";

/** A white card beside the board, with a question or the next step. */
export const PanelCard = ({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  /** Buttons. */
  children?: ReactNode;
}) => (
  <section className="flex shrink-0 flex-col gap-16 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
    <div className="flex flex-col gap-4">
      <h2 className="type-title-l text-primary">{title}</h2>
      {text && <p className="type-body-l text-secondary">{text}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-8">{children}</div>}
  </section>
);
