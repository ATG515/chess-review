import { getTaskId, type StageDetails, type StageTask } from "@/lib/stats";
import type { TaskCardProps } from "@/ui";
import { routes } from "@/config/routes";

/** Everything here only puts numbers from `src/lib/stats` into words. */

export type TaskView = TaskCardProps & { id: string };

export const describeTasks = ({
  stage,
  tasks,
}: StageDetails): { title: string; cards: TaskView[] } => {
  const isAboutTaking = ({ kind }: StageTask) =>
    kind === "already-attacked" ||
    kind === "moved-into-attack" ||
    kind === "takers";
  return {
    title:
      tasks.length && tasks.every(isAboutTaking)
        ? `Start with the ${tasks[0].of} that left something to be taken`
        : "What to work on next",
    cards: tasks.map((task) => {
      const id = getTaskId(task);
      const count = task.moves.length;
      return {
        id,
        count,
        ...describeTask(task),
        practise: {
          label: `Practise these ${count}`,
          href: routes.practiceSet(stage, { task: id }),
        },
      };
    }),
  };
};

const describeTask = (
  task: StageTask
): Pick<TaskCardProps, "fact" | "advice"> => {
  const { of } = task;
  const count = task.moves.length;
  const isAll = count === of;
  switch (task.kind) {
    case "already-attacked":
      return {
        fact: "lost something that was already under attack.",
        advice: "Before you choose a move, look at what they attack.",
      };
    case "moved-into-attack":
      return {
        fact: "put a piece where it could be taken.",
        advice: "Before you let go, check who can take it there.",
      };
    case "takers":
      return {
        fact: `${isAll ? "" : `of the ${of} `}could be taken by ${nameTakers(task.pieces)}.`,
        advice:
          task.pieces.length > 1
            ? "Check what those two can reach before anything else."
            : "Check what it can reach before anything else.",
      };
    case "missed-chances":
      return {
        fact: isAll
          ? "blunders by your opponents, and all went past you."
          : `of their ${of} blunders went past you.`,
        advice: "After each of their moves, look for what it left behind.",
      };
    case "first-moves": {
      const { side, own, theirs } = task;
      const line =
        side === "black"
          ? `games met ${theirs} with 1…${own}`
          : `games with 1 ${own} against ${theirs}`;
      return {
        fact: isAll
          ? `${line}. ${count === 2 ? "Both" : `All ${count}`} left you behind.`
          : side === "black"
            ? `of ${of} games with 1…${own} against ${theirs} left you behind.`
            : `of ${of} ${line} left you behind.`,
        advice: `Pick one setup against ${theirs} and play it every time.`,
      };
    }
    case "late-blunders":
      return {
        fact: isAll
          ? "blunders in all, every one from move 6 to 10."
          : `of your ${of} blunders came from move 6 to 10.`,
        advice: "Slow down once you leave the moves you know.",
      };
    case "early-blunders":
      return {
        fact: isAll
          ? "blunders in all, every one in the first 5 moves."
          : `of your ${of} blunders came in the first 5 moves.`,
        advice: "Learn the first moves of the openings you play most.",
      };
    case "allowed-check":
      return task.byRooks
        ? {
            fact: `${isAll ? "rook blunders, and all" : `of the ${of} rook blunders`} allowed a rook check.`,
            advice: "Before you move, find every check their rooks have.",
          }
        : {
            fact: `${isAll ? "blunders, and all" : `of your ${of} blunders`} allowed a check.`,
            advice: "Before you move, find every check they have.",
          };
    case "lost-from-ahead":
      return {
        fact: "endgames were lost after you had been ahead.",
        advice: "Go back to the move where each one turned.",
      };
    case "cause":
      return CAUSE_TASKS[task.cause](
        isAll ? "blunders, and all" : `of your ${of} blunders`
      );
  }
};

const CAUSE_TASKS: Record<
  Extract<StageTask, { kind: "cause" }>["cause"],
  (count: string) => Pick<TaskCardProps, "fact" | "advice">
> = {
  "walked-into-tactic": (count) => ({
    fact: `${count} walked into a tactic.`,
    advice: "Before you move, look at their checks and captures.",
  }),
  "missed-winning-material": (count) => ({
    fact: `${count} missed a winning chance.`,
    advice: "Look at your own checks and captures first.",
  }),
  "weakened-position": (count) => ({
    fact: `${count} weakened your position.`,
    advice: "Ask what your move stops guarding.",
  }),
};

/** "their queen or a knight" */
const nameTakers = (pieces: string[]) =>
  pieces
    .map((piece) =>
      piece === "queen" || piece === "king" ? `their ${piece}` : `a ${piece}`
    )
    // "their queen or a knight" reads better than the other way round.
    .sort(
      (a, b) => Number(b.startsWith("their")) - Number(a.startsWith("their"))
    )
    .join(" or ");

/** What a task's moves are called while they are being practised. */
export const nameTask = (task: StageTask): string => {
  switch (task.kind) {
    case "already-attacked":
      return "Already under attack";
    case "moved-into-attack":
      return "Moved into attack";
    case "takers":
      return `Taken by ${nameTakers(task.pieces)}`;
    case "missed-chances":
      return "Blunders that went past you";
    case "first-moves":
      return task.side === "black"
        ? `1…${task.own} against ${task.theirs}`
        : `1 ${task.own} against ${task.theirs}`;
    case "late-blunders":
      return "Moves 6 to 10";
    case "early-blunders":
      return "The first 5 moves";
    case "allowed-check":
      return "Allowed a check";
    case "lost-from-ahead":
      return "Lost after being ahead";
    case "cause":
      return {
        "walked-into-tactic": "Walked into a tactic",
        "missed-winning-material": "Missed a winning chance",
        "weakened-position": "Weakened your position",
      }[task.cause];
  }
};
