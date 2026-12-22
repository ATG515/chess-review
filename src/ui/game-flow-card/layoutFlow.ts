export type FlowTone = "win" | "draw" | "loss" | "none";

export interface FlowNode {
  id: string;
  label: string;
  /** For phones, where there is less room. */
  shortLabel?: string;
  games: number;
  tone: FlowTone;
}

export interface FlowLink {
  from: string;
  to: string;
  games: number;
}

export interface FlowStep {
  title: string;
  shortTitle: string;
  /** From top to bottom. Those without games are left out. */
  nodes: FlowNode[];
}

export interface FlowSizes {
  /** Where the first bar starts, under the titles. */
  top: number;
  /** All bars of one step together. */
  bars: number;
  gap: number;
}

export interface PlacedNode extends FlowNode {
  y: number;
  height: number;
}

export interface Band {
  key: string;
  fromY: number;
  toY: number;
  height: number;
  tone: FlowTone;
}

/** Works out where every bar and band goes. All in pixels from the top. */
export function layoutFlow(
  steps: [FlowStep, FlowStep, FlowStep],
  links: [FlowLink[], FlowLink[]],
  { top, bars, gap }: FlowSizes
): { columns: PlacedNode[][]; bands: Band[][]; height: number } {
  const total = steps[0].nodes.reduce((sum, node) => sum + node.games, 0);
  const unit = total ? bars / total : 0;

  const columns = steps.map(({ nodes }) => {
    const shown = nodes.filter(({ games }) => games > 0);
    // Two bars look lost with the small gap.
    const space = shown.length < 3 ? gap * 2 : gap;
    let y = top;
    return shown.map((node) => {
      const placed = { ...node, y, height: node.games * unit };
      y += placed.height + space;
      return placed;
    });
  });

  const bands = links.map((step, index) => {
    const [sources, targets] = [columns[index], columns[index + 1]];
    const used = new Map<PlacedNode, number>();
    const take = (node: PlacedNode, height: number) => {
      const offset = used.get(node) ?? 0;
      used.set(node, offset + height);
      return node.y + offset;
    };
    return sources.flatMap((source) =>
      targets.flatMap((target): Band[] => {
        const link = step.find(
          ({ from, to }) => from === source.id && to === target.id
        );
        if (!link?.games) return [];
        const height = link.games * unit;
        return [
          {
            key: `${source.id} ${target.id}`,
            fromY: take(source, height),
            toY: take(target, height),
            height,
            // Coloured by how the endgame started, on both sides of it.
            tone: index === 0 ? target.tone : source.tone,
          },
        ];
      })
    );
  });

  const ends = columns.flat().map(({ y, height }) => y + height);
  return { columns, bands, height: Math.ceil(Math.max(top, ...ends)) };
}
