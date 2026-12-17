/**
 * Expands a session into the flat list of reps the timer runs through: one
 * entry per swim, so 4 x 50 becomes four reps. 2 rounds of three sets
 * become the sets' reps twice over with the round tracked in the object for display.
 *
 * Planned times are worked out here rather than written in the file, so they
 * stay right when a set changes. A rep on an interval is planned to take its
 * interval. A rep with no interval in the file is planned with the default
 * interval, DEFAULT_INTERVAL_PER_100, scaled to its distance. The default only
 * sets planned times: when the session runs, a rep with no interval counts up
 * until the coach moves on with Skip rep or Next section.
 *
 * A session with lanes is expanded once per lane, with that lane's changes
 * applied (see sectionForLane), so each lane gets its own reps and planned
 * times. A session without lanes has one, unnamed.
 */
import { formatClock } from "./time";
import type {
  LaneTimeline,
  Rep,
  RoundPosition,
  Section,
  SectionTimeline,
  Session,
  SessionTimeline,
  SetEntry,
  SetItem,
} from "./types";

/** Default interval for planning a rep with no interval: 2:00 per 100, in seconds. */
export const DEFAULT_INTERVAL_PER_100 = 120;

export function sessionTimeline(session: Session): SessionTimeline {
  const [first, ...others] = session.lanes ?? [undefined];
  return {
    lanes: [
      laneTimeline(session, first),
      ...others.map((lane) => laneTimeline(session, lane)),
    ],
  };
}

/** One lane's sections as it swims them. lane is absent for a session without lanes. */
export function laneTimeline(session: Session, lane?: string): LaneTimeline {
  const sections: SectionTimeline[] = [];
  let offset = 0;
  for (const section of session.sections) {
    const expanded = sectionTimeline(
      sectionForLane(section, lane),
      offset,
      session.start,
    );
    sections.push(expanded);
    offset += expanded.plannedDuration;
  }
  return {
    sections,
    distance: sum(sections.map((section) => section.distance)),
    plannedDuration: offset,
    ...(lane !== undefined && { name: lane }),
  };
}

/**
 * A section as one lane swims it: the lane's own sets if the section gives
 * it some, otherwise the shared sets with the lane's changes applied.
 */
export function sectionForLane(section: Section, lane?: string): Section {
  if (lane === undefined) return section;
  const sets = section.lanes?.[lane] ?? section.sets;
  return {
    name: section.name,
    sets: sets.map((entry) => entryForLane(entry, lane)),
    ...(section.notes !== undefined && { notes: section.notes }),
  };
}

function entryForLane(entry: SetEntry, lane: string): SetEntry {
  if (entry.kind === "set") return setForLane(entry, lane);
  return {
    ...entry,
    ...entry.lanes?.[lane],
    sets: entry.sets.map((set) => setForLane(set, lane)),
  };
}

function setForLane(set: SetItem, lane: string): SetItem {
  return { ...set, ...set.lanes?.[lane] };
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
  // roundOf gives the next rep's place in its round; absent outside rounds.
  const add = (
    set: SetItem,
    roundOf?: () => RoundPosition,
    roundNotes?: string,
  ) => {
    for (let rep = 1; rep <= set.reps; rep += 1) {
      const plannedDuration = set.interval ?? defaultInterval(set.distance);
      reps.push({
        label: `Rep ${rep} of ${set.reps}: ${describeSet(set)}`,
        distance: set.distance,
        notes: [roundNotes, set.notes].filter((note) => note !== undefined),
        plannedStart: offset,
        plannedDuration,
        ...(roundOf !== undefined && { round: roundOf() }),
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
    const repsPerRound = sum(entry.sets.map((set) => set.reps));
    for (let round = 1; round <= entry.rounds; round += 1) {
      let repInRound = 0;
      const roundOf = () => ({
        number: round,
        total: entry.rounds,
        repInRound: (repInRound += 1),
        repsPerRound,
      });
      for (const set of entry.sets) {
        add(set, roundOf, entry.notes);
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

/** The default interval for a rep of this distance: 300 is 6:00. */
function defaultInterval(distance: number): number {
  return Math.round((distance / 100) * DEFAULT_INTERVAL_PER_100);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
