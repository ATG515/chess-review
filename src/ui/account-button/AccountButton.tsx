import type { MouseEventHandler } from "react";
import { Icon } from "../icon/Icon";

export interface AccountButtonProps {
  account: "chesscom" | "lichess" | "google";
  onClick: MouseEventHandler<HTMLButtonElement>;
}

const ACCOUNTS = {
  chesscom: {
    label: "Continue with Chess.com",
    tile: "bg-status-success",
    piece: "wP",
  },
  lichess: {
    label: "Continue with Lichess",
    tile: "bg-inset-strong",
    piece: "bN",
  },
  google: {
    label: "Continue with Google",
    tile: "bg-inset-strong",
    piece: undefined,
  },
};

export function AccountButton({ account, onClick }: AccountButtonProps) {
  const { label, tile, piece } = ACCOUNTS[account];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-64 w-full cursor-pointer items-center gap-12 rounded-xl border border-default bg-surface pr-20 pl-12 text-left type-label-l text-primary shadow-elevation-1 focus-ring wash"
    >
      <span
        aria-hidden
        className={`grid size-36 place-items-center rounded-sm type-title-l ${tile}`}
      >
        {piece ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/piece/cburnett/${piece}.svg`}
            alt=""
            width={28}
            height={28}
          />
        ) : (
          "G"
        )}
      </span>
      <span className="flex-1">{label}</span>
      <Icon name="arrow-right" size={18} />
    </button>
  );
}
