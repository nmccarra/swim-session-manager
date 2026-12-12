/**
 * Expands a session into the flat list of reps the timer runs through: one
 * entry per swim, so 4 x 50 becomes four reps and 2 rounds of three sets
 * become the sets' reps twice over.
 *
 * Planned times are worked out here rather than written in the file, so they
 * stay right when a set changes. A rep on an interval is planned to take its
 * interval. An off-the-clock rep has no interval, so for planning only it is
 * given OFF_CLOCK_SECONDS_PER_100; the timer itself waits for a tap.
 */
import { formatClock } from "./time";
import type { Section, Session, SetItem } from "./types";

/** Planning allowance for an off-the-clock swim: 2:00 per 100. */
export const OFF_CLOCK_SECONDS_PER_100 = 120;

/** One swim, in the order the timer runs them. */
export interface Rep {
  /** What to swim, such as "Rep 2 of 4: 50 FC kick, 25 fast / 25 easy". */
  label: string;
  /** Which round this rep is in, such as "Round 1 of 2". Absent outside rounds. */
  round?: string;
  /** Distance of this rep in pool units. */
  distance: number;
  /** Send-off in seconds. Absent for an off-the-clock swim. */
  interval?: number;
  /** Coaching notes to show with this rep: the round's notes, then the set's. */
  notes: string[];
  /** Planned start, in seconds from the start of the session. */
  plannedStart: number;
  /** Planned length in seconds: the interval, or the off-the-clock allowance. */
  plannedDuration: number;
  /** Planned start as a 24-hour clock time, such as "19:43". Absent when the session has no start. */
  plannedClock?: string;
}

/** A section expanded into reps, with its totals. */
export interface SectionTimeline {
  name: string;
  notes?: string;
  reps: Rep[];
  /** Total distance of the section's reps. */
  distance: number;
  /** Planned start, in seconds from the start of the session. */
  plannedStart: number;
  /** Planned length of the section in seconds. */
  plannedDuration: number;
}

/** A whole session expanded section by section, with its totals. */
export interface SessionTimeline {
  sections: SectionTimeline[];
  distance: number;
  plannedDuration: number;
}

export function sessionTimeline(session: Session): SessionTimeline {
  const sections: SectionTimeline[] = [];
  let offset = 0;
  for (const section of session.sections) {
    const expanded = sectionTimeline(section, offset, session.start);
    sections.push(expanded);
    offset += expanded.plannedDuration;
  }
  return {
    sections,
    distance: sum(sections.map((section) => section.distance)),
    plannedDuration: offset,
  };
}

/**
 * Expands one section. plannedStart is where the section begins, in seconds
 * from the start of the session; start is the session's "HH:MM" start time.
 */
export function sectionTimeline(
  section: Section,
  plannedStart = 0,
  start?: string,
): SectionTimeline {
  const reps: Rep[] = [];
  let offset = plannedStart;
  const add = (set: SetItem, round?: string, roundNotes?: string) => {
    for (let rep = 1; rep <= set.reps; rep += 1) {
      const plannedDuration = set.interval ?? offClockSeconds(set.distance);
      reps.push({
        label: `Rep ${rep} of ${set.reps}: ${describeSet(set)}`,
        distance: set.distance,
        notes: [roundNotes, set.notes].filter((note) => note !== undefined),
        plannedStart: offset,
        plannedDuration,
        ...(round !== undefined && { round }),
        ...(set.interval !== undefined && { interval: set.interval }),
        ...(start !== undefined && {
          plannedClock: formatClock(start, offset / 60),
        }),
      });
      offset += plannedDuration;
    }
  };

  for (const entry of section.sets) {
    if (entry.kind === "set") {
      add(entry);
      continue;
    }
    for (let round = 1; round <= entry.rounds; round += 1) {
      for (const set of entry.sets) {
        add(set, `Round ${round} of ${entry.rounds}`, entry.notes);
      }
    }
  }

  return {
    name: section.name,
    reps,
    distance: sum(reps.map((rep) => rep.distance)),
    plannedStart,
    plannedDuration: offset - plannedStart,
    ...(section.notes !== undefined && { notes: section.notes }),
  };
}

/** "50 FC kick, 25 fast / 25 easy", or "25, Streamline glide" with no stroke. */
function describeSet(set: SetItem): string {
  const swim = set.stroke ? `${set.distance} ${set.stroke}` : `${set.distance}`;
  return `${swim}, ${set.description}`;
}

function offClockSeconds(distance: number): number {
  return Math.round((distance / 100) * OFF_CLOCK_SECONDS_PER_100);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
