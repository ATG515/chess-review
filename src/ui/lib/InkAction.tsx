import { Button } from "../button/Button";

export interface InkActionProps {
  label: string;
  href: string;
}

/** The one lime button on a black card: full width on a phone. */
export function InkAction({ label, href }: InkActionProps) {
  const button = {
    label,
    href,
    variant: "primary",
    trailingIcon: "arrow-right",
  } as const;
  return (
    <>
      <span className="hidden desktop:block">
        <Button {...button} />
      </span>
      <span className="desktop:hidden">
        <Button {...button} size="large" fullWidth />
      </span>
    </>
  );
}
