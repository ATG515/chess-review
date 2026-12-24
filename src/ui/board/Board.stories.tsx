import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Chess } from "chess.js";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { IconButton } from "../icon-button/IconButton";
import { Board, type BoardMove, type Square } from "./Board";

const meta = {
  title: "Chess/Board",
  component: Board,
  args: {
    fen: "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19",
    label: "Board after 19. Qg3, White at the bottom",
  },
  decorators: [
    (Story) => (
      <div className="w-board">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Board>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A blunder, with what it allows. */
export const Review: Story = {
  args: {
    lastMove: { from: "e1", to: "g3" },
    quality: "blunder",
    arrows: [{ from: "f6", to: "a1", kind: "threat" }],
    rings: [{ square: "a1", kind: "danger" }],
  },
};

/** Taking on d7 with the rook, in the opera game. */
export const Brilliant: Story = {
  args: {
    fen: "3rkb1r/p2Rqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2K4R b k - 0 13",
    label: "Board after 13. Rxd7, White at the bottom",
    lastMove: { from: "d1", to: "d7" },
    quality: "brilliant",
  },
  play: async ({ canvasElement }) => {
    const bursts = canvasElement.querySelectorAll('[data-burst="brilliant"]');
    await expect(bursts).toHaveLength(2);
  },
};

export const Great: Story = {
  args: {
    fen: "rn2kb1r/p3qppp/2p2n2/1N2p1B1/2B1P3/1Q6/PPP2PPP/R3K2R b KQkq - 0 10",
    label: "Board after 10. Nxb5, White at the bottom",
    lastMove: { from: "c3", to: "b5" },
    quality: "great",
  },
};

/** Other moves keep their plain mark. */
export const NoBurst: Story = {
  args: { lastMove: { from: "e1", to: "g3" }, quality: "mistake" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-burst]")).toBeNull();
  },
};

/** The better move, and the two pieces it would have attacked at once. */
export const MissedMove: Story = {
  args: {
    fen: "3r1rk1/ppp2pp1/2nbpn1p/8/4PP2/2N1BP2/PPP1B2P/2K3RR b - - 0 15",
    orientation: "black",
    label: "Board after 15. f3, Black at the bottom. The best move was e5",
    lastMove: { from: "f2", to: "f3" },
    quality: "blunder",
    missed: {
      from: "e4",
      to: "e5",
      piece: { color: "white", type: "pawn" },
    },
    arrows: [
      { from: "e5", to: "d6", kind: "best" },
      { from: "e5", to: "f6", kind: "best" },
    ],
    rings: [
      { square: "d6", kind: "danger" },
      { square: "f6", kind: "danger" },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("polygon")).toHaveLength(3);
    await expect(
      canvasElement.querySelector("[data-missed] img")
    ).toHaveAttribute("src", "/piece/cburnett/wP.svg");
  },
};

export const BlackAtTheBottom: Story = {
  args: {
    orientation: "black",
    label: "Board after 19. Qg3, Black at the bottom",
    arrows: [{ from: "f6", to: "a1", kind: "best" }],
  },
};

const OPERA =
  "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#".split(
    " "
  );
const game = new Chess();
const POSITIONS = [
  { fen: game.fen(), lastMove: undefined },
  ...OPERA.map((san) => {
    const { from, to } = game.move(san);
    return { fen: game.fen(), lastMove: { from, to } };
  }),
];

/** Hold the arrow keys down: the pieces should never jump or lag behind. */
export const StepThroughAGame: Story = {
  render: function Example(args) {
    const [ply, setPly] = useState(0);
    const go = (step: number) =>
      setPly((now) => Math.min(Math.max(now + step, 0), POSITIONS.length - 1));
    return (
      <div
        className="flex flex-col items-center gap-16"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") go(1);
          if (event.key === "ArrowLeft") go(-1);
        }}
      >
        <Board {...args} {...POSITIONS[ply]} label={`Board after ply ${ply}`} />
        <div className="flex gap-8">
          <IconButton
            icon="chevron-left"
            label="Previous move"
            shortcut="←"
            disabled={ply === 0}
            onClick={() => go(-1)}
          />
          <IconButton
            icon="chevron-right"
            label="Next move"
            shortcut="→"
            disabled={ply === POSITIONS.length - 1}
            onClick={() => go(1)}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const next = canvas.getByRole("button", { name: "Next move" });
    for (let i = 0; i < 33; i++) await userEvent.click(next);
    await waitFor(() =>
      expect(
        canvasElement.querySelector<HTMLElement>('[data-piece="d8"] img')
      ).toHaveAttribute("src", "/piece/cburnett/wR.svg")
    );

    // Leaving the checkmate takes all of its marks away.
    const mate = () =>
      canvasElement.querySelectorAll(
        ".bg-board-highlight-checkmate, [data-checkmate]"
      ).length;
    await expect(mate()).toBe(2);
    await userEvent.click(
      canvas.getByRole("button", { name: "Previous move" })
    );
    await expect(mate()).toBe(0);
  },
};

const legalMovesOf = (chess: Chess) => {
  const moves = new Map<Square, Square[]>();
  for (const { from, to } of chess.moves({ verbose: true })) {
    moves.set(from, [...(moves.get(from) ?? []), to]);
  }
  return moves;
};

const middleOf = (element: Element) => {
  const box = element.getBoundingClientRect();
  return {
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2,
  };
};

/** The board looks at where a press lands, so it needs the real place. */
const press = (element: Element) =>
  userEvent.pointer({
    keys: "[MouseLeft]",
    target: element,
    coords: middleOf(element),
  });

export const Check: Story = {
  args: {
    fen: "rnbqk1nr/pppp1ppp/8/4p3/1b1PP3/8/PPP2PPP/RNBQKBNR w KQkq - 1 3",
    label: "Your board",
    lastMove: { from: "f8", to: "b4" },
    legalMoves: new Map<Square, Square[]>([["c2", ["c3"]]]),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("gridcell", { name: "e1, white king, in check" })
    ).toBeInTheDocument();
  },
};

export const Checkmate: Story = {
  args: {
    ...POSITIONS[33],
    quality: "best",
    label: "Board after 17. Rd8#, White at the bottom",
  },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelectorAll("[data-checkmate]")
    ).toHaveLength(1);
  },
};

/** Drag a piece, press two squares, or use the arrow keys and Enter. */
export const Playable: Story = {
  args: { onMove: fn(), label: "Your board" },
  render: function Example({ onMove, ...args }) {
    const [chess] = useState(() => new Chess());
    const [fen, setFen] = useState(chess.fen());
    const [lastMove, setLastMove] = useState<BoardMove>();
    return (
      <Board
        {...args}
        fen={fen}
        lastMove={lastMove}
        legalMoves={legalMovesOf(chess)}
        onMove={(move) => {
          onMove?.(move);
          chess.move({ ...move, promotion: move.promotion?.[0] });
          setFen(chess.fen());
          setLastMove(move);
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    // By pressing two squares.
    await press(canvas.getByRole("gridcell", { name: "e2, white pawn" }));
    await press(canvas.getByRole("gridcell", { name: "e4, can move here" }));
    await expect(args.onMove).toHaveBeenLastCalledWith({
      from: "e2",
      to: "e4",
    });

    // With the keyboard.
    canvas.getByRole("gridcell", { name: "e7, black pawn" }).focus();
    await userEvent.keyboard("{Enter}{ArrowDown}{ArrowDown}{Enter}");
    await expect(args.onMove).toHaveBeenLastCalledWith({
      from: "e7",
      to: "e5",
    });

    // By dragging.
    const from = canvas.getByRole("gridcell", { name: "g1, white knight" });
    const to = canvas.getByRole("gridcell", { name: "f3" });
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: from, coords: middleOf(from) },
      { target: to, coords: middleOf(to) },
      { keys: "[/MouseLeft]", target: to, coords: middleOf(to) },
    ]);
    await expect(args.onMove).toHaveBeenLastCalledWith({
      from: "g1",
      to: "f3",
    });
  },
};

/** Press a piece to see its moves. The right mouse button draws. */
export const ArrowsAndMarks: Story = {
  args: {
    label: "Your board",
    legalMoves: legalMovesOf(
      new Chess("r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19")
    ),
    onMove: fn(),
  },
  play: async ({ canvas, canvasElement }) => {
    const cell = (square: string) =>
      canvasElement.querySelector(`[data-square="${square}"]`)!;
    const arrows = () => canvasElement.querySelectorAll("polygon").length;
    const mouse = userEvent.setup();
    const draw = async (from: string, to: string) => {
      const before = arrows();
      const at = (square: string) => ({
        target: cell(square),
        coords: middleOf(cell(square)),
      });
      await mouse.pointer([{ keys: "[MouseRight>]", ...at(from) }, at(to)]);
      // Nothing shows until the button is released.
      await expect(arrows()).toBe(before);
      await mouse.pointer({ keys: "[/MouseRight]", ...at(to) });
    };

    // A piece stays selected after the press, and a second press puts it down.
    const queen = canvas.getByRole("gridcell", { name: "f6, black queen" });
    await press(queen);
    await expect(queen).toHaveAttribute("aria-selected", "true");
    const rook = canvas.getByRole("gridcell", { name: "a8, black rook" });
    await press(rook);
    await expect(rook).toHaveAttribute("aria-selected", "true");
    await press(rook);
    await expect(rook).toHaveAttribute("aria-selected", "false");

    await draw("f3", "g5");
    await draw("f6", "a1");
    await expect(arrows()).toBe(2);
    await draw("f6", "a1");
    await expect(arrows()).toBe(1);
    await press(canvas.getByRole("gridcell", { name: "e5" }));
    await expect(arrows()).toBe(0);

    await draw("f3", "g5");
    await draw("f6", "a1");
    await draw("a1", "a1");
  },
};

/** What a player drew stays with the position and the game it was drawn in. */
export const DrawingsClear: Story = {
  args: { label: "Your board" },
  render: function Example(args) {
    const [now, setNow] = useState({ game: "first", ply: 0 });
    return (
      <div className="flex flex-col gap-16">
        <Board {...args} {...POSITIONS[now.ply]} game={now.game} />
        <div className="flex gap-8">
          <IconButton
            icon="chevron-left"
            label="Previous move"
            onClick={() => setNow({ ...now, ply: 0 })}
          />
          <IconButton
            icon="chevron-right"
            label="Next move"
            onClick={() => setNow({ ...now, ply: 1 })}
          />
          <IconButton
            icon="plus"
            label="New game"
            onClick={() => setNow({ game: "second", ply: 0 })}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const board = canvas.getByRole("img", { name: "Your board" });
    const draw = () =>
      userEvent.pointer({
        keys: "[MouseRight]",
        target: board,
        coords: middleOf(board),
      });
    const marks = () =>
      canvasElement.querySelectorAll(".bg-board-mark-amber").length;
    const go = (name: string) =>
      userEvent.click(canvas.getByRole("button", { name }));

    await draw();
    await expect(marks()).toBe(1);
    await go("Next move");
    await go("Previous move");
    await expect(marks()).toBe(0);

    await draw();
    await expect(marks()).toBe(1);
    await go("New game");
    await expect(marks()).toBe(0);
  },
};

/** While the opponent thinks, a move can wait its turn. */
export const LineUpAMove: Story = {
  args: {
    label: "Your board",
    movable: "white",
    legalMoves: new Map<Square, Square[]>([["g3", ["g4", "g5"]]]),
    onMove: fn(),
    onCancelPremove: fn(),
  },
  render: function Example({ onMove, onCancelPremove, ...args }) {
    const [premove, setPremove] = useState<BoardMove>();
    return (
      <Board
        {...args}
        premove={premove}
        onMove={(move) => {
          onMove?.(move);
          setPremove(move);
        }}
        onCancelPremove={() => {
          onCancelPremove?.();
          setPremove(undefined);
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    const queen = () =>
      canvas.getByRole("gridcell", { name: "g3, white queen" });
    await press(queen());
    await press(
      canvas.getByRole("gridcell", { name: "g4, black bishop, can move here" })
    );
    await expect(args.onMove).toHaveBeenCalledWith({ from: "g3", to: "g4" });
    await press(canvas.getByRole("gridcell", { name: "e5" }));
    await expect(args.onCancelPremove).toHaveBeenCalled();
    await press(queen());
    await press(
      canvas.getByRole("gridcell", { name: "g4, black bishop, can move here" })
    );
  },
};

export const Promotion: Story = {
  args: {
    fen: "8/P3k3/8/8/8/8/8/4K3 w - - 0 1",
    label: "Your board",
    legalMoves: new Map<Square, Square[]>([["a7", ["a8"]]]),
    onMove: fn(),
  },
  play: async ({ args, canvas }) => {
    await press(canvas.getByRole("gridcell", { name: "a7, white pawn" }));
    await press(canvas.getByRole("gridcell", { name: "a8, can move here" }));
    await userEvent.click(canvas.getByRole("button", { name: "Knight" }));
    await expect(args.onMove).toHaveBeenCalledWith({
      from: "a7",
      to: "a8",
      promotion: "knight",
    });
  },
};
