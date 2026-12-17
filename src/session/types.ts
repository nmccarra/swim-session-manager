/**
 * The types the app works with.
 *
 * Session and the types under it are a session as the app uses it, after
 * parse.ts has read and checked the YAML file. Field names follow TypeScript
 * style (sessionDate), and intervals are already in seconds.
 *
 * Rep, SectionTimeline, LaneTimeline and SessionTimeline are the same session
 * expanded by timeline.ts into the reps the timer runs through, with planned
 * times: one list of reps per lane.
 *
 * Lanes: a session can name lanes that swim the same sections side by side.
 * Sets and rounds can then change some values for some lanes (lanes on
 * SetItem and Round), and a section can give each lane its own sets (lanes on
 * Section). A session without lanes has one lane.
 */
export interface Session {
  /** Shown in the session list and at the top of the runner. */
  title: string;
  /** The day the session is scheduled to be swum, "YYYY-MM-DD". Orders the group's list. */
  sessionDate: string;
  /** Pool length as written, such as "25m". Shown for information only. */
  pool?: string;
  /** 24-hour start time, "HH:MM". Planned clock times are worked out from it. */
  start?: string;
  /** Lane names, left to right on screen, at least two. Absent for a session with one lane. */
  lanes?: string[];
  /** The sections in the order they are swum, shared by every lane. */
  sections: Section[];
}

/** One part of a session, such as Warm Up or Main Set. The runner stops after each. */
export interface Section {
  /** Section heading, such as "Main Set". */
  name: string;
  /** Coaching notes for the whole section. */
  notes?: string;
  /** The sets and rounds in the order they are swum. Empty when lanes gives each lane its own. */
  sets: SetEntry[];
  /** Each lane's own sets, in place of sets, keyed by lane name. Lane sets have no overrides of their own. */
  lanes?: Record<string, SetEntry[]>;
}

/** An entry in a section: a single set, or a group of sets repeated in rounds. */
export type SetEntry = SetItem | Round;

/** A set such as 4 x 50 FC @ 1:10. */
export interface SetItem {
  kind: "set";
  /** How many times the distance is swum, such as 4 in 4 x 50. */
  reps: number;
  /** Distance of one rep in pool units, such as 50. */
  distance: number;
  /** Stroke shorthand as written, such as "FC" or "FC/BR". */
  stroke?: string;
  /** What to swim, such as "Build 1-4". */
  description: string;
  /** Send-off in seconds: each rep starts this long after the last. Absent for an off-the-clock swim. */
  interval?: number;
  /** Rest in seconds after the set's last rep, on top of its interval. */
  rest?: number;
  /** Coaching notes for this set. */
  notes?: string;
  /** Values that differ for some lanes, keyed by lane name. Lanes not named use the set's own. */
  lanes?: Record<string, SetOverride>;
}

/** What a lane can change on a set, such as { reps: 3, interval: 120 }. */
export type SetOverride = Partial<
  Pick<
    SetItem,
    | "reps"
    | "distance"
    | "interval"
    | "rest"
    | "stroke"
    | "description"
    | "notes"
  >
>;

/** What a lane can change on a round. */
export type RoundOverride = Partial<Pick<Round, "rounds" | "rest" | "notes">>;

/** A group of sets repeated a number of times, such as 2 rounds of 100 + 2 x 50. Rounds don't nest. */
export interface Round {
  kind: "round";
  /** How many times the group is swum. */
  rounds: number;
  /** The sets in one round, in order. */
  sets: SetItem[];
  /** Rest in seconds after every round. */
  rest?: number;
  /** Coaching notes for the whole group. */
  notes?: string;
  /** Values that differ for some lanes, keyed by lane name. */
  lanes?: Record<string, RoundOverride>;
}

// ---------------------------------------------------------------------------
// Timeline: a session expanded into reps by timeline.ts.

/** One swim, or a rest between swims, in the order the timer runs them. */
export interface Rep {
  /** What to swim, such as "Rep 2 of 4: 50 FC kick, 25 fast / 25 easy", or "Rest 1:00". */
  label: string;
  /** True for a rest. It has no distance, and its interval is how long it lasts. Absent for a swim. */
  rest?: true;
  /** Which round this rep is in; for a rest, the place of the swim before it. Absent outside rounds. */
  round?: RoundPosition;
  /** Distance of this rep in pool units. */
  distance: number;
  /** Send-off in seconds. Absent when the set has no interval. */
  interval?: number;
  /** Coaching notes to show with this rep: the round's notes, then the set's. */
  notes: string[];
  /** Planned start, in seconds from the start of the session. */
  plannedStart: number;
  /** Planned length in seconds: the interval, or the default interval when there is none. */
  plannedDuration: number;
  /** Planned start as a 24-hour clock time, such as "19:43". Absent when the session has no start. */
  plannedClock?: string;
}

/**
 * Where a rep sits in its rounds: the second rep of round 1, in 2 rounds of
 * 5 reps, is { number: 1, total: 2, repInRound: 2, repsPerRound: 5 }.
 */
export interface RoundPosition {
  /** Which round, counting from 1. */
  number: number;
  /** How many rounds there are. */
  total: number;
  /** Which rep of this round, counting from 1. */
  repInRound: number;
  /** How many reps one round has, across all its sets. */
  repsPerRound: number;
}

/** A section expanded into reps, with its totals. */
export interface SectionTimeline {
  /** Section heading, such as "Main Set". */
  name: string;
  /** Coaching notes for the whole section. */
  notes?: string;
  /** The section's reps, in the order they are swum, with the rests between them. Never ends with a rest. */
  reps: Rep[];
  /** Total distance of the section's reps. */
  distance: number;
  /** Planned start, in seconds from the start of the session. */
  plannedStart: number;
  /** Planned length of the section in seconds. */
  plannedDuration: number;
}

/** One lane's swims, section by section, with its totals. This is what the timer runs. */
export interface LaneTimeline {
  /** The lane's name, such as "Lane 2". Absent in a session with one lane. */
  name?: string;
  /** The sections in the order they are swum. */
  sections: SectionTimeline[];
  /** Total distance of the lane's reps. */
  distance: number;
  /** Planned length of the lane's session in seconds. */
  plannedDuration: number;
}

/** A whole session expanded lane by lane. A session without lanes has one, unnamed. */
export interface SessionTimeline {
  /** The lanes, left to right on screen. */
  lanes: [LaneTimeline, ...LaneTimeline[]];
}
