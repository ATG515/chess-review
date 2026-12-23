import type { LevelId, SideChoice } from "@/lib/play";
import { LEVELS, TIME_CONTROLS } from "@/lib/play";
import {
  Button,
  LevelPicker,
  SegmentedControl,
  SidePicker,
  TextField,
  TimePicker,
  UnfinishedGame,
} from "@/ui";
import type { TimeChoice } from "./usePlaySettings";

export type StartFrom = "start" | "own";

export interface SetUpProps {
  level: LevelId;
  onLevel: (level: LevelId) => void;
  side: SideChoice;
  onSide: (side: SideChoice) => void;
  time: TimeChoice;
  onTime: (time: TimeChoice) => void;
  startFrom: StartFrom;
  onStartFrom: (from: StartFrom) => void;
  position: string;
  onPosition: (text: string) => void;
  onPositionLeft: () => void;
  /** Set once it is time to say so, not while typing. */
  positionError?: string;
  /** "Computer 1040, move 12, 4:32 left" */
  unfinished?: string;
  onResume: () => void;
  onStart: () => void;
}

export function SetUp(props: SetUpProps) {
  const own = props.startFrom === "own";
  return (
    <form
      className="flex flex-1 flex-col gap-20 rounded-xl bg-surface p-card-padding shadow-elevation-1 tablet:gap-24"
      onSubmit={(event) => {
        event.preventDefault();
        props.onStart();
      }}
    >
      {props.unfinished && (
        <UnfinishedGame detail={props.unfinished} onResume={props.onResume} />
      )}
      <LevelPicker
        levels={LEVELS}
        value={props.level}
        onChange={(id) => props.onLevel(id as LevelId)}
      />
      <SidePicker value={props.side} onChange={props.onSide} />
      <TimePicker
        times={TIME_CONTROLS}
        value={props.time}
        onChange={props.onTime}
      />
      <div className="flex flex-col gap-stack-gap">
        <span className="type-label-m text-primary">Start from</span>
        <SegmentedControl
          label="Start from"
          items={[
            { value: "start", label: "Move 1" },
            { value: "own", label: "Your own position" },
          ]}
          value={props.startFrom}
          onChange={props.onStartFrom}
          fullWidth
        />
        {own && (
          <div className="appear">
            <TextField
              label="Your own position"
              showLabel={false}
              placeholder="Paste a FEN or a PGN"
              value={props.position}
              onChange={props.onPosition}
              onBlur={props.onPositionLeft}
              error={props.positionError}
            />
          </div>
        )}
      </div>
      <div className="mt-auto">
        <Button
          type="submit"
          size="large"
          fullWidth
          variant={props.unfinished ? "secondary" : "primary"}
          label={props.unfinished ? "Start a new game" : "Start game"}
          disabled={own && Boolean(props.positionError)}
        />
      </div>
    </form>
  );
}
