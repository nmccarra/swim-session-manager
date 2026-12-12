/**
 * A swim session as the app uses it, after parse.ts has read and checked the
 * YAML file. Field names follow TypeScript style (sessionDate), and intervals
 * are already in seconds.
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
  /** The sections in the order they are swum. */
  sections: Section[];
}

/** One part of a session, such as Warm Up or Main Set. The runner stops after each. */
export interface Section {
  /** Section heading, such as "Main Set". */
  name: string;
  /** Coaching notes for the whole section. */
  notes?: string;
  /** The sets and rounds in the order they are swum. */
  sets: SetEntry[];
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
  /** Coaching notes for this set. */
  notes?: string;
}

/** A group of sets repeated a number of times, such as 2 rounds of 100 + 2 x 50. Rounds don't nest. */
export interface Round {
  kind: "round";
  /** How many times the group is swum. */
  rounds: number;
  /** The sets in one round, in order. */
  sets: SetItem[];
  /** Coaching notes for the whole group. */
  notes?: string;
}
