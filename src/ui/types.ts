/** The types the screens work with. */
import type { Session, SessionTimeline } from "../session/types";
import type { TimerState } from "../timer/types";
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

/** An engine action, such as stop or nextSection: the state and the time in, the next state out. */
export type TimerAction = (state: TimerState, now: number) => TimerState;

/** What useTimer gives a screen. */
export interface TimerHandle {
  /** The timer, brought up to date on every animation frame while it runs. */
  state: TimerState;
  /** The time `state` was last brought up to date, for elapsedSeconds and remainingSeconds. */
  now: number;
  /** Runs an engine action now, such as `act(stop)`. */
  act: (action: TimerAction) => void;
}

// ---------------------------------------------------------------------------
// Runner props

export interface RunnerProps {
  /** The session to run, expanded into reps. */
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
  state: TimerState;
  /** The time `state` was brought up to date, from useTimer. */
  now: number;
  pool?: string | undefined;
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
  state: TimerState;
  pool?: string | undefined;
  /** Runs an engine action, from useTimer. */
  act: (action: TimerAction) => void;
}

export interface NotesProps {
  state: TimerState;
}

export interface ControlsProps {
  state: TimerState;
  /** Runs an engine action, from useTimer. */
  act: (action: TimerAction) => void;
  /** Whether the 3, 2, 1 beeps are muted, from useMuted. */
  muted: boolean;
  toggleMuted: () => void;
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
  timeline: SessionTimeline;
  pool?: string | undefined;
}
