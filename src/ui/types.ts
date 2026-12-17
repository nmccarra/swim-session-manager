/** The types the screens work with. */
import type { LaneTimeline, Session, SessionTimeline } from "../session/types";
import type { TimerAction, TimerState } from "../timer/types";
import type { Group, SessionEntry } from "../sources/types";

/** Which screen to show, read from the URL hash. */
export type Route =
  | { screen: "home" }
  | { screen: "group"; groupId: string }
  | { screen: "session"; groupId: string; sessionId: string };

/** Everything the screens show, loaded once when the app starts. */
export interface AppData {
  groups: Group[];
  /** Problems with resources/groups.yaml, shown on the home screen. */
  errors: string[];
}

// ---------------------------------------------------------------------------
// Component props

export interface AppProps {
  data: AppData;
}

export interface ScreenProps {
  route: Route;
  data: AppData;
}

export interface HomeScreenProps {
  groups: Group[];
  /** Problems with resources/groups.yaml. */
  errors: string[];
}

export interface GroupScreenProps {
  group: Group;
}

export interface SessionItemProps {
  entry: SessionEntry;
}

export interface SessionScreenProps {
  entry: SessionEntry;
  session: Session;
}

export interface NotFoundScreenProps {
  message: string;
}

export interface BackLinkProps {
  /** Where the link goes, such as "#/". */
  href: string;
  /** The screen it goes back to, such as "Groups". */
  label: string;
}

export interface ErrorListProps {
  errors: string[];
}

// ---------------------------------------------------------------------------
// Hooks

export type { TimerAction } from "../timer/types";

/** What useTimer gives a screen. */
export interface TimerHandle {
  /** The timer, brought up to date on every animation frame while it runs. */
  state: TimerState;
  /** The time `state` was last brought up to date, for elapsedSeconds and remainingSeconds. */
  now: number;
  /** Runs an engine action now, such as `act(stop)`. */
  act: (action: TimerAction) => void;
}

/** What useLanes gives the runner: one timer per lane, on one clock. */
export interface LanesHandle {
  /** Each lane's timer, left to right, brought up to date together. */
  states: [TimerState, ...TimerState[]];
  /** The time the states were last brought up to date. */
  now: number;
  /** Runs an engine action on every lane at the same moment, such as `act(stop)`. */
  act: (action: TimerAction) => void;
  /** Runs an engine action on one lane only, such as Next rep in that lane's panel. */
  actOn: (lane: number, action: TimerAction) => void;
}

// ---------------------------------------------------------------------------
// Runner props

export interface RunnerProps {
  /** The session to run, expanded into reps lane by lane. */
  timeline: SessionTimeline;
  /** The pool length, such as "25m", for writing distances in metres or yards. */
  pool?: string | undefined;
}

/** The props of the clock, which RepView passes on. */
export interface ClockProps {
  state: TimerState;
  now: number;
}

export interface RepViewProps {
  /** The lane's timer. */
  state: TimerState;
  /** The time `state` was brought up to date, from useLanes. */
  now: number;
  pool?: string | undefined;
  /**
   * Shown as one of several lane panels: headed with the lane's name in
   * place of the section's, with Next rep for reps with no interval.
   */
  asLane?: boolean;
  /** Ends this lane's rep with no interval, from its own Next rep button. */
  onNextRep?: () => void;
}

export interface RepDotsProps {
  /** How many circles: the reps in the section, or the rounds in the current rounds: group. */
  total: number;
  /** How many are completed and filled. The circle after them is the current one. */
  done: number;
  /** Green for reps, purple for rounds. */
  colour: "green" | "purple";
  /** Read out by screen readers in place of the circles, such as "Rep 2 of 8". */
  label: string;
}

export interface SectionCompleteProps {
  /** Every lane's timer, all at the end of the same section. */
  states: TimerState[];
  pool?: string | undefined;
  /** Runs an engine action, from useTimer. */
  act: (action: TimerAction) => void;
}

export interface NotesProps {
  /** Every lane's timer. Notes that differ between lanes are grouped by lane. */
  states: TimerState[];
}

export interface NoteListProps {
  /** The notes, in order: the round's, then the set's. */
  notes: string[];
}

export interface ControlsProps {
  /** Every lane's timer: every button acts on every lane. */
  states: TimerState[];
  /** Runs an engine action, from useTimer. */
  act: (action: TimerAction) => void;
}

/** Keyboard shortcuts: a key, as KeyboardEvent.key gives it (" " for space), and what it does. */
export type Shortcuts = Partial<Record<string, () => void>>;

/** What useBeeps remembers about one draw, to compare with the next. */
export interface BeepMoment {
  /** Whole seconds left, as the big digits show them. Absent unless a rep with an interval is running. */
  secondsLeft?: number | undefined;
  /** When the rep on screen started, so a new or restarted rep counts as a change. */
  repStartedAt: number;
  /** When the running rep's interval ends. Absent unless a rep with an interval is running. */
  endsAt?: number;
}

export interface SessionCompleteProps {
  timeline: LaneTimeline;
  pool?: string | undefined;
}
