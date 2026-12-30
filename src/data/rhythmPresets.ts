import {
  getBeatSubdivisionCount,
  beatSubdivisionKeys,
  type BeatSubdivisionKey,
} from "@musodojo/music-theory-data";
import {
  getBeatSubdivisionDensityLabel,
  getBeatSubdivisionDescription,
  getBeatSubdivisionTheoryLabel,
} from "@/data/beatSubdivisions";
import {
  getGroupedBeatEighths,
  getMeterBeats,
  type BeatEighths,
  type RhythmMeter,
} from "@/utils/rhythm/meterTheory";

export const RHYTHM_PPQ = 480;

export type PercussionSampleId =
  | "metronome-click"
  | "kick"
  | "snare"
  | "side-stick"
  | "closed-hat"
  | "pedal-hat"
  | "open-hat"
  | "ride"
  | "crash"
  | "tambourine"
  | "shaker"
  | "claves"
  | "high-woodblock"
  | "low-woodblock";

export { type RhythmMeter } from "@/utils/rhythm/meterTheory";

export interface RhythmSwing {
  ratio: number;
  unitTicks: number;
}

export interface RhythmHit {
  atTicks: number;
  sampleId: PercussionSampleId;
  velocity?: number;
}

export interface RhythmPattern {
  cycleTicks: number;
  hits: readonly RhythmHit[];
  ppq: typeof RHYTHM_PPQ;
  swing?: RhythmSwing;
}

export type RhythmTimekeeperSound = "hat" | "ride" | "shaker";
export type RhythmTimekeeperSubdivision = BeatSubdivisionKey;
export type RhythmTimekeeperFeel =
  "off" | "straight" | "triplet" | "swing" | "shuffle";

const rhythmBeatGroupsByGrouping = {
  "1+2": [1, 2],
  "1+3": [1, 3],
  "2": [2],
  "2+1": [2, 1],
  "2+2+1": [2, 2, 1],
  "2+2+2+3": [2, 2, 2, 3],
  "2+2+3": [2, 2, 3],
  "2+2+3+2+2": [2, 2, 3, 2, 2],
  "2+2+3+3+2": [2, 2, 3, 3, 2],
  "2+3": [2, 3],
  "2+3+3": [2, 3, 3],
  "2+4": [2, 4],
  "3+1": [3, 1],
  "3+2": [3, 2],
  "3+2+2+2": [3, 2, 2, 2],
  "3+2+2+3": [3, 2, 2, 3],
  "3+2+3": [3, 2, 3],
  "3+2+3+2": [3, 2, 3, 2],
  "3+3+2": [3, 3, 2],
  "3+3+2+2+2": [3, 3, 2, 2, 2],
  "3+4": [3, 4],
  "4": [4],
  "4+2": [4, 2],
  "4+3": [4, 3],
  "4+4+3": [4, 4, 3],
  "5+1": [5, 1],
} as const satisfies Record<string, readonly number[]>;

export type RhythmGroove = "pulse" | "kit" | "bluegrass";
export type RhythmGrouping = "auto" | keyof typeof rhythmBeatGroupsByGrouping;

export interface RhythmTimekeeperRecipe {
  feel: RhythmTimekeeperFeel;
  sound: RhythmTimekeeperSound;
  subdivision: RhythmTimekeeperSubdivision;
}

/** Drums as they are saved: how they feel, never how long a bar lasts. */
export interface RhythmRecipe {
  /**
   * The beat these drums were chosen for, in eighths: one in 7/8, three in 6/8.
   * Without it, they were chosen for quarter-note beats.
   */
  beatEighths?: 1 | 3;
  groove: RhythmGroove;
  grouping: RhythmGrouping;
  timekeeper: RhythmTimekeeperRecipe;
}

/** Drums fitted to a length, ready to play. */
export interface FittedRhythm extends RhythmRecipe {
  beats: number;
  /** One drum beat, measured in beats of the tempo. */
  beatLength: number;
}

export interface RhythmRecipeOption<T extends string> {
  description: string;
  id: T;
  label: string;
}

export interface RhythmTheoryReadout {
  detail: string;
  /** How many bars there are, when there is more than one. */
  repeats?: number;
  /** The time signature, such as "4/4". */
  title: string;
}

/** A time signature with its number of bars, such as "4/4 × 2". */
export function formatRhythmTheoryTitle({
  repeats,
  title,
}: RhythmTheoryReadout) {
  return repeats ? `${title} × ${repeats}` : title;
}

const Q = RHYTHM_PPQ;
const E = RHYTHM_PPQ / 2;
const SWING_KIT_KICK_VELOCITY = 0.2;

export const RHYTHM_MIN_BEATS = 1;
export const RHYTHM_MAX_BEATS = 8;
/** Eighth notes go further, for bars such as 9/8 and 12/8. */
export const RHYTHM_MAX_EIGHTH_BEATS = 12;

export function getRhythmMaxBeats(beatEighths: BeatEighths) {
  return beatEighths === 1 ? RHYTHM_MAX_EIGHTH_BEATS : RHYTHM_MAX_BEATS;
}

export const rhythmTimekeeperSoundOptions = [
  {
    id: "hat",
    label: "Hi-Hat",
    description: "A closed hi-hat timekeeper.",
  },
  {
    id: "ride",
    label: "Ride",
    description: "A lighter cymbal timekeeper.",
  },
  {
    id: "shaker",
    label: "Shaker",
    description: "A soft noise texture.",
  },
] as const satisfies readonly RhythmRecipeOption<RhythmTimekeeperSound>[];

export const rhythmTimekeeperSubdivisionOptions = beatSubdivisionKeys.map(
  (key) => ({
    id: key,
    label: getBeatSubdivisionDensityLabel(key),
    description: getBeatSubdivisionDescription(key),
  }),
) satisfies readonly RhythmRecipeOption<RhythmTimekeeperSubdivision>[];

export const rhythmTimekeeperFeelOptions = [
  {
    id: "off",
    label: "Off",
    description: "No timekeeper hits.",
  },
  {
    id: "straight",
    label: "Straight",
    description: "Even subdivisions.",
  },
  {
    id: "triplet",
    label: "3 per Beat",
    description: "Three evenly spaced subdivisions per beat.",
  },
  {
    id: "swing",
    label: "Swing",
    description: "Soft swung offbeats leading into the beat.",
  },
  {
    id: "shuffle",
    label: "Shuffle",
    description: "A swung offbeat on every beat.",
  },
] as const satisfies readonly RhythmRecipeOption<RhythmTimekeeperFeel>[];

export const rhythmTimekeeperOptions = {
  feel: rhythmTimekeeperFeelOptions,
  sound: rhythmTimekeeperSoundOptions,
  subdivision: rhythmTimekeeperSubdivisionOptions,
} as const;

export const rhythmGrooveOptions = [
  {
    id: "pulse",
    label: "Pulse",
    description: "Kick on the counted beats.",
  },
  {
    id: "kit",
    label: "Kit",
    description: "A kick and snare kit foundation.",
  },
  {
    id: "bluegrass",
    label: "Drive",
    description: "Kick on the beat with snare on the offbeats.",
  },
] as const satisfies readonly RhythmRecipeOption<RhythmGroove>[];

export const rhythmGroupingOptions = [
  {
    id: "auto",
    label: "Default",
    description: "Use the default grouping for this beat count.",
  },
  {
    id: "1+2",
    label: "1+2",
    description: "Group three beats as one plus two.",
  },
  {
    id: "1+3",
    label: "1+3",
    description: "Group four beats as one plus three.",
  },
  {
    id: "2",
    label: "2",
    description: "Group two beats as one phrase.",
  },
  {
    id: "2+1",
    label: "2+1",
    description: "Group three beats as two plus one.",
  },
  {
    id: "2+2+1",
    label: "2+2+1",
    description: "Group five beats as two plus two plus one.",
  },
  {
    id: "2+2+3",
    label: "2+2+3",
    description: "Group seven beats as two plus two plus three.",
  },
  {
    id: "3+2",
    label: "3+2",
    description: "Group five beats as three plus two.",
  },
  {
    id: "2+3",
    label: "2+3",
    description: "Group five beats as two plus three.",
  },
  {
    id: "2+3+3",
    label: "2+3+3",
    description: "Group eight beats as two plus three plus three.",
  },
  {
    id: "2+4",
    label: "2+4",
    description: "Group six beats as two plus four.",
  },
  {
    id: "5+1",
    label: "5+1",
    description: "Group six beats as five plus one.",
  },
  {
    id: "3+1",
    label: "3+1",
    description: "Group four beats as three plus one.",
  },
  {
    id: "3+2+3",
    label: "3+2+3",
    description: "Group eight beats as three plus two plus three.",
  },
  {
    id: "3+3+2",
    label: "3+3+2",
    description: "Group eight beats as three plus three plus two.",
  },
  {
    id: "4+3",
    label: "4+3",
    description: "Group seven beats as four plus three.",
  },
  {
    id: "3+4",
    label: "3+4",
    description: "Group seven beats as three plus four.",
  },
  {
    id: "4",
    label: "4",
    description: "Group four beats as one phrase.",
  },
  {
    id: "4+2",
    label: "4+2",
    description: "Group six beats as four plus two.",
  },
  {
    id: "2+2+2+3",
    label: "2+2+2+3",
    description: "Group nine beats as two plus two plus two plus three.",
  },
  {
    id: "3+2+2+2",
    label: "3+2+2+2",
    description: "Group nine beats as three plus two plus two plus two.",
  },
  {
    id: "3+2+2+3",
    label: "3+2+2+3",
    description: "Group ten beats as three plus two plus two plus three.",
  },
  {
    id: "3+2+3+2",
    label: "3+2+3+2",
    description: "Group ten beats as three plus two plus three plus two.",
  },
  {
    id: "2+2+3+2+2",
    label: "2+2+3+2+2",
    description:
      "Group eleven beats as two plus two plus three plus two plus two.",
  },
  {
    id: "4+4+3",
    label: "4+4+3",
    description: "Group eleven beats as four plus four plus three.",
  },
  {
    id: "3+3+2+2+2",
    label: "3+3+2+2+2",
    description:
      "Group twelve beats as three plus three plus two plus two plus two.",
  },
  {
    id: "2+2+3+3+2",
    label: "2+2+3+3+2",
    description:
      "Group twelve beats as two plus two plus three plus three plus two.",
  },
] as const satisfies readonly RhythmRecipeOption<RhythmGrouping>[];

export const DEFAULT_RHYTHM_RECIPE = {
  groove: "kit",
  grouping: "auto",
  timekeeper: {
    feel: "straight",
    sound: "hat",
    subdivision: "2-per-beat",
  },
} as const satisfies RhythmRecipe;

interface RhythmMeterSpec {
  groupStarts: readonly number[];
  groups: readonly number[];
  beats: number;
  cycleTicks: number;
}

const timekeeperSamples = {
  hat: {
    sampleId: "closed-hat",
    velocityScale: 0.672,
  },
  ride: {
    sampleId: "ride",
    velocityScale: 0.45,
  },
  shaker: {
    sampleId: "shaker",
    velocityScale: 1,
  },
} as const satisfies Record<
  RhythmTimekeeperSound,
  { sampleId: PercussionSampleId; velocityScale: number }
>;

function hit(
  atTicks: number,
  sampleId: PercussionSampleId,
  velocity?: number,
): RhythmHit {
  return {
    atTicks,
    sampleId,
    ...(velocity === undefined ? {} : { velocity }),
  };
}

function getOptionLabel(
  options: readonly { id: string; label: string }[],
  id: string,
) {
  return options.find((option) => option.id === id)?.label ?? id;
}

export function getRhythmTimekeeperOptionLabel<
  T extends keyof RhythmTimekeeperRecipe,
>(category: T, timekeeper: RhythmTimekeeperRecipe) {
  return getOptionLabel(
    rhythmTimekeeperOptions[category],
    timekeeper[category],
  );
}

function addHit(
  hits: RhythmHit[],
  cycleTicks: number,
  atTicks: number,
  sampleId: PercussionSampleId,
  velocity: number,
) {
  if (atTicks < 0 || atTicks >= cycleTicks) {
    return;
  }

  const existing = hits.find(
    (candidate) =>
      candidate.atTicks === atTicks && candidate.sampleId === sampleId,
  );

  if (existing) {
    existing.velocity = Math.max(existing.velocity ?? 0, velocity);
    return;
  }

  hits.push(hit(atTicks, sampleId, velocity));
}

function scaleVelocity(velocity: number | undefined, scale: number) {
  return Math.round((velocity ?? 0) * scale * 1000) / 1000;
}

function scaleTimekeeperHitVelocities(
  hits: RhythmHit[],
  startIndex: number,
  scale: number,
) {
  if (scale === 1) {
    return;
  }

  hits.slice(startIndex).forEach((hit) => {
    hit.velocity = scaleVelocity(hit.velocity, scale);
  });
}

const defaultRhythmBeatGroups = {
  1: [1],
  2: [2],
  3: [3],
  4: [2, 2],
  5: [3, 2],
  6: [3, 3],
  7: [4, 3],
  8: [4, 4],
  9: [3, 3, 3],
  10: [3, 3, 2, 2],
  11: [3, 3, 3, 2],
  12: [3, 3, 3, 3],
} as const satisfies Record<number, readonly number[]>;

const rhythmGroupingOptionsByBeatCount: Record<
  number,
  readonly RhythmGrouping[]
> = {
  // Default first, then alternatives from common/settled toward more pushed.
  1: ["auto"],
  2: ["auto"],
  3: ["auto", "2+1", "1+2"],
  4: ["auto", "4", "3+1"],
  5: ["auto", "2+3", "2+2+1"],
  6: ["auto", "4+2", "2+4"],
  7: ["auto", "3+4", "2+2+3"],
  8: ["auto", "3+3+2", "3+2+3"],
  9: ["auto", "2+2+2+3", "3+2+2+2"],
  10: ["auto", "3+2+2+3", "3+2+3+2"],
  11: ["auto", "2+2+3+2+2", "4+4+3"],
  12: ["auto", "3+3+2+2+2", "2+2+3+3+2"],
};

export function getRhythmGroupingOptions(
  beats: number,
): readonly RhythmGrouping[] {
  return rhythmGroupingOptionsByBeatCount[beats] ?? (["auto"] as const);
}

export function getRhythmGroupingChoiceLabel(
  beats: number,
  grouping: RhythmGrouping,
) {
  const groups =
    grouping === "auto"
      ? (defaultRhythmBeatGroups[
          beats as keyof typeof defaultRhythmBeatGroups
        ] ?? [beats])
      : rhythmBeatGroupsByGrouping[grouping];

  return groups.join("+");
}

export function getRhythmGrooveOptionLabel(groove: RhythmGroove) {
  return getOptionLabel(rhythmGrooveOptions, groove);
}

export function rhythmGrooveSupportsTimekeeperFeel(
  groove: RhythmGroove,
  feel: RhythmTimekeeperFeel,
) {
  return groove !== "bluegrass" || feel === "off" || feel === "straight";
}

function getTripletTimekeeperSubdivision(
  subdivision: RhythmTimekeeperSubdivision,
): RhythmTimekeeperSubdivision {
  return subdivision === "4-per-beat" ||
    subdivision === "6-per-beat" ||
    subdivision === "8-per-beat"
    ? "6-per-beat"
    : "3-per-beat";
}

export function getRhythmCanonicalTimekeeper(
  timekeeper: RhythmTimekeeperRecipe,
): RhythmTimekeeperRecipe {
  if (timekeeper.feel === "triplet") {
    return {
      ...timekeeper,
      feel: "straight",
      subdivision: getTripletTimekeeperSubdivision(timekeeper.subdivision),
    };
  }

  return {
    ...timekeeper,
    subdivision:
      timekeeper.feel === "swing" || timekeeper.feel === "shuffle"
        ? "2-per-beat"
        : timekeeper.subdivision,
  };
}

export function getRhythmCompatibleTimekeeper(
  groove: RhythmGroove,
  timekeeper: RhythmTimekeeperRecipe,
): RhythmTimekeeperRecipe {
  const canonicalTimekeeper = getRhythmCanonicalTimekeeper(timekeeper);

  return rhythmGrooveSupportsTimekeeperFeel(groove, canonicalTimekeeper.feel)
    ? canonicalTimekeeper
    : { ...canonicalTimekeeper, feel: "straight", subdivision: "2-per-beat" };
}

export function rhythmRecipesAreEqual(left: RhythmRecipe, right: RhythmRecipe) {
  return (
    left.beatEighths === right.beatEighths &&
    left.groove === right.groove &&
    left.grouping === right.grouping &&
    left.timekeeper.feel === right.timekeeper.feel &&
    left.timekeeper.sound === right.timekeeper.sound &&
    left.timekeeper.subdivision === right.timekeeper.subdivision
  );
}

export function fittedRhythmsAreEqual(left: FittedRhythm, right: FittedRhythm) {
  return (
    left.beats === right.beats &&
    left.beatLength === right.beatLength &&
    rhythmRecipesAreEqual(left, right)
  );
}

/** Fits drums to a number of beats, adjusting only what cannot work there. */
export function fitRhythmToBeats(
  { beatEighths, groove, grouping, timekeeper }: RhythmRecipe,
  beats: number,
  beatLength = 1,
): FittedRhythm {
  const isOneBeat = beats <= 1;

  return {
    ...(beatEighths ? { beatEighths } : {}),
    beats,
    beatLength,
    // One beat has no room for a snare, or for a swung note leading elsewhere.
    groove: isOneBeat && groove === "kit" ? "pulse" : groove,
    grouping: isRhythmGroupingValidForBeats(beats, grouping)
      ? grouping
      : "auto",
    timekeeper:
      isOneBeat && timekeeper.feel === "swing"
        ? { ...timekeeper, feel: "straight", subdivision: "2-per-beat" }
        : timekeeper,
  };
}

export function isRhythmGroupingValidForBeats(
  beats: number,
  grouping: RhythmGrouping,
) {
  return getRhythmGroupingOptions(beats).includes(grouping);
}

/** The groups of beats that a bar is felt in, such as 4+3 for seven. */
export function getRhythmBeatGroups(
  beats: number,
  grouping: RhythmGrouping = "auto",
): readonly number[] {
  if (grouping !== "auto" && isRhythmGroupingValidForBeats(beats, grouping)) {
    return rhythmBeatGroupsByGrouping[grouping];
  }

  return (
    defaultRhythmBeatGroups[beats as keyof typeof defaultRhythmBeatGroups] ?? [
      beats,
    ]
  );
}

/** The beat drums are felt in, which can be bigger than the beat they count. */
export function getFeltBeatEighths({
  beatEighths,
  beats,
  grouping,
}: FittedRhythm): BeatEighths {
  return beatEighths === 1
    ? getGroupedBeatEighths(getRhythmBeatGroups(beats, grouping))
    : (beatEighths ?? 2);
}

function createRhythmMeterSpec(rhythm: FittedRhythm): RhythmMeterSpec {
  const groups = getRhythmBeatGroups(rhythm.beats, rhythm.grouping);
  let currentStart = 0;
  const groupStarts = groups.map((group) => {
    const start = currentStart;
    currentStart += group;
    return start;
  });

  return {
    groupStarts,
    groups,
    beats: rhythm.beats,
    cycleTicks: rhythm.beats * Q,
  };
}

function getKitGroupSnareOffsets(group: number, isOnlyGroup: boolean) {
  if (group <= 1) {
    return [];
  }

  if (isOnlyGroup && group === 3) {
    return [1, 2];
  }

  if (isOnlyGroup && group >= 4) {
    return [Math.floor(group / 2)];
  }

  return [group - 1];
}

function getSwingPulseKickVelocity(
  beatCount: number,
  groupStarts: Set<number>,
  index: number,
) {
  if (beatCount === 1) {
    return 0.26;
  }

  if (index === 0) {
    return 0.26;
  }

  return groupStarts.has(index) ? 0.24 : 0.2;
}

function addSwingKitGrooveHits(hits: RhythmHit[], spec: RhythmMeterSpec) {
  const addKick = (atTicks: number, velocity: number) =>
    addHit(hits, spec.cycleTicks, atTicks, "kick", velocity);
  const addSnare = (atTicks: number, velocity: number) =>
    addHit(hits, spec.cycleTicks, atTicks, "snare", velocity);
  const snareTicks: number[] = [];

  Array.from({ length: spec.beats }, (_, index) => index * Q).forEach(
    (atTicks) => {
      addKick(atTicks, SWING_KIT_KICK_VELOCITY);
    },
  );

  spec.groups.forEach((group, index) => {
    const groupStart = spec.groupStarts[index];

    if (groupStart === undefined) {
      return;
    }

    getKitGroupSnareOffsets(group, spec.groups.length === 1).forEach(
      (offset) => {
        snareTicks.push((groupStart + offset) * Q);
      },
    );
  });

  snareTicks.forEach((atTicks, index) => {
    addSnare(atTicks, index === snareTicks.length - 1 ? 0.28 : 0.24);
  });
}

function addKitGrooveHits(hits: RhythmHit[], spec: RhythmMeterSpec) {
  const addKick = (atTicks: number, velocity = 0.78) =>
    addHit(hits, spec.cycleTicks, atTicks, "kick", velocity);
  const addSnare = (atTicks: number, velocity = 0.68) =>
    addHit(hits, spec.cycleTicks, atTicks, "snare", velocity);

  const snareTicks: number[] = [];

  spec.groups.forEach((group, index) => {
    const groupStart = spec.groupStarts[index];

    if (groupStart === undefined) {
      return;
    }

    addKick(groupStart * Q, groupStart === 0 ? 0.9 : 0.62);

    getKitGroupSnareOffsets(group, spec.groups.length === 1).forEach(
      (offset) => {
        snareTicks.push((groupStart + offset) * Q);
      },
    );
  });

  snareTicks.forEach((atTicks, index) => {
    addSnare(atTicks, index === snareTicks.length - 1 ? 0.72 : 0.58);
  });
}

function addPulseGrooveHits(hits: RhythmHit[], spec: RhythmMeterSpec) {
  const beatCount = spec.beats;
  const groupStarts = new Set(spec.groupStarts);
  const getVelocity = (index: number) => {
    if (beatCount === 1) {
      return 0.68;
    }

    if (index === 0) {
      return 0.9;
    }

    return groupStarts.has(index) ? 0.68 : 0.58;
  };

  Array.from({ length: beatCount }, (_, index) => index * Q).forEach(
    (atTicks, index) => {
      addHit(hits, spec.cycleTicks, atTicks, "kick", getVelocity(index));
    },
  );
}

function addSwingPulseGrooveHits(hits: RhythmHit[], spec: RhythmMeterSpec) {
  const beatCount = spec.beats;
  const groupStarts = new Set(spec.groupStarts);

  Array.from({ length: beatCount }, (_, index) => index * Q).forEach(
    (atTicks, index) => {
      addHit(
        hits,
        spec.cycleTicks,
        atTicks,
        "kick",
        getSwingPulseKickVelocity(beatCount, groupStarts, index),
      );
    },
  );
}

function addBluegrassGrooveHits(hits: RhythmHit[], spec: RhythmMeterSpec) {
  const beatCount = spec.beats;
  const groupStarts = new Set(spec.groupStarts);
  const getKickVelocity = (index: number) => {
    if (beatCount === 1) {
      return 0.68;
    }

    if (index === 0) {
      return 0.88;
    }

    return groupStarts.has(index) ? 0.66 : 0.58;
  };

  Array.from({ length: beatCount }, (_, index) => index * Q).forEach(
    (atTicks, index) => {
      addHit(hits, spec.cycleTicks, atTicks, "kick", getKickVelocity(index));
      addHit(hits, spec.cycleTicks, atTicks + E, "snare", 0.52);
    },
  );
}

function addGrooveHits(
  hits: RhythmHit[],
  recipe: RhythmRecipe,
  spec: RhythmMeterSpec,
) {
  switch (recipe.groove) {
    case "pulse":
      if (recipe.timekeeper.feel === "swing") {
        addSwingPulseGrooveHits(hits, spec);
      } else {
        addPulseGrooveHits(hits, spec);
      }
      break;
    case "kit":
      if (recipe.timekeeper.feel === "swing") {
        addSwingKitGrooveHits(hits, spec);
      } else {
        addKitGrooveHits(hits, spec);
      }
      break;
    case "bluegrass":
      addBluegrassGrooveHits(hits, spec);
      break;
  }
}

function isTimekeeperAnchor(spec: RhythmMeterSpec, atTicks: number) {
  return spec.groupStarts.some((groupStart) => atTicks === groupStart * Q);
}

function getStraightTimekeeperVelocity(
  spec: RhythmMeterSpec,
  atTicks: number,
  stepInBeat: number,
  subdivision: RhythmTimekeeperSubdivision,
) {
  if (isTimekeeperAnchor(spec, atTicks)) {
    return 0.54;
  }

  const countPerBeat = getBeatSubdivisionCount(subdivision);
  const isBeat = stepInBeat === 0;

  if (countPerBeat === 1) {
    return 0.42;
  }

  if (countPerBeat === 2) {
    return isBeat ? 0.42 : 0.32;
  }

  if (countPerBeat === 3) {
    return isBeat ? 0.34 : 0.26;
  }

  if (countPerBeat === 4) {
    return isBeat ? 0.34 : stepInBeat === 2 ? 0.28 : 0.22;
  }

  if (isBeat) {
    return 0.32;
  }

  return countPerBeat % 2 === 0 && stepInBeat === countPerBeat / 2
    ? 0.23
    : 0.18;
}

function addStraightTimekeeperHits(
  hits: RhythmHit[],
  spec: RhythmMeterSpec,
  sampleId: PercussionSampleId,
  subdivision: RhythmTimekeeperSubdivision,
) {
  const countPerBeat = getBeatSubdivisionCount(subdivision);

  Array.from({ length: spec.beats }, (_, beatIndex) => beatIndex).forEach(
    (beatIndex) => {
      Array.from({ length: countPerBeat }, (_, stepInBeat) => {
        const atTicks = beatIndex * Q + (stepInBeat * Q) / countPerBeat;

        addHit(
          hits,
          spec.cycleTicks,
          atTicks,
          sampleId,
          getStraightTimekeeperVelocity(spec, atTicks, stepInBeat, subdivision),
        );
      });
    },
  );
}

function addLegacyTripletTimekeeperHits(
  hits: RhythmHit[],
  spec: RhythmMeterSpec,
  sampleId: PercussionSampleId,
  subdivision: RhythmTimekeeperSubdivision,
) {
  addStraightTimekeeperHits(
    hits,
    spec,
    sampleId,
    getTripletTimekeeperSubdivision(subdivision),
  );
}

function addSwingTimekeeperHits(
  hits: RhythmHit[],
  spec: RhythmMeterSpec,
  sampleId: PercussionSampleId,
  subdivision: RhythmTimekeeperSubdivision,
) {
  if (subdivision === "1-per-beat") {
    addStraightTimekeeperHits(hits, spec, sampleId, subdivision);
    return;
  }

  const pairTicks = Q;
  const offbeatTicks = Math.round((pairTicks * 2) / 3);
  const count = Math.ceil(spec.cycleTicks / pairTicks);

  Array.from({ length: count }, (_, index) => index * pairTicks).forEach(
    (atTicks, index) => {
      addHit(
        hits,
        spec.cycleTicks,
        atTicks,
        sampleId,
        isTimekeeperAnchor(spec, atTicks) ? 0.52 : 0.38,
      );

      if (index % 2 === 1) {
        addHit(hits, spec.cycleTicks, atTicks + offbeatTicks, sampleId, 0.24);
      }
    },
  );
}

function addShuffleTimekeeperHits(
  hits: RhythmHit[],
  spec: RhythmMeterSpec,
  sampleId: PercussionSampleId,
  subdivision: RhythmTimekeeperSubdivision,
) {
  if (subdivision === "1-per-beat") {
    addStraightTimekeeperHits(hits, spec, sampleId, subdivision);
    return;
  }

  const pairTicks = subdivision === "4-per-beat" ? E : Q;
  const offbeatTicks = Math.round((pairTicks * 2) / 3);
  const count = Math.ceil(spec.cycleTicks / pairTicks);

  Array.from({ length: count }, (_, index) => index * pairTicks).forEach(
    (atTicks, index) => {
      const isBeat = atTicks % Q === 0;
      addHit(
        hits,
        spec.cycleTicks,
        atTicks,
        sampleId,
        isTimekeeperAnchor(spec, atTicks)
          ? 0.52
          : isBeat
            ? 0.4
            : index % 2 === 0
              ? 0.34
              : 0.3,
      );
      addHit(
        hits,
        spec.cycleTicks,
        atTicks + offbeatTicks,
        sampleId,
        subdivision === "4-per-beat" ? 0.2 : 0.24,
      );
    },
  );
}

function addTimekeeperHits(
  hits: RhythmHit[],
  recipe: RhythmRecipe,
  spec: RhythmMeterSpec,
) {
  if (recipe.timekeeper.feel === "off") {
    return;
  }

  const sample = timekeeperSamples[recipe.timekeeper.sound];
  const startIndex = hits.length;

  switch (recipe.timekeeper.feel) {
    case "straight":
      addStraightTimekeeperHits(
        hits,
        spec,
        sample.sampleId,
        recipe.timekeeper.subdivision,
      );
      break;
    case "triplet":
      addLegacyTripletTimekeeperHits(
        hits,
        spec,
        sample.sampleId,
        recipe.timekeeper.subdivision,
      );
      break;
    case "shuffle":
      addShuffleTimekeeperHits(
        hits,
        spec,
        sample.sampleId,
        recipe.timekeeper.subdivision,
      );
      break;
    case "swing":
      addSwingTimekeeperHits(
        hits,
        spec,
        sample.sampleId,
        recipe.timekeeper.subdivision,
      );
      break;
  }

  scaleTimekeeperHitVelocities(hits, startIndex, sample.velocityScale);
}

function sortHits(hits: RhythmHit[]) {
  return [...hits].sort((left, right) => {
    if (left.atTicks !== right.atTicks) {
      return left.atTicks - right.atTicks;
    }

    return left.sampleId.localeCompare(right.sampleId);
  });
}

/** The same timekeeper notes, counted from a bigger beat. */
function getFeltSubdivision(
  { feel, subdivision }: RhythmTimekeeperRecipe,
  feltEighths: BeatEighths,
) {
  return feel === "straight"
    ? beatSubdivisionKeys.find(
        (key) =>
          getBeatSubdivisionCount(key) ===
          getBeatSubdivisionCount(subdivision) * feltEighths,
      )
    : undefined;
}

/**
 * Evenly grouped eighths play as the bigger beats they make, so 3+3 sounds like
 * 6/8 and 4+4 like 4/4.
 */
function createFeltHits(rhythm: FittedRhythm, feltEighths: BeatEighths) {
  const subdivision = getFeltSubdivision(rhythm.timekeeper, feltEighths);
  const feltRhythm: FittedRhythm = {
    ...rhythm,
    beats: rhythm.beats / feltEighths,
    grouping: "auto",
    timekeeper: {
      ...rhythm.timekeeper,
      ...(subdivision ? { subdivision } : {}),
    },
  };
  const feltSpec = createRhythmMeterSpec(feltRhythm);
  const feltHits: RhythmHit[] = [];

  addGrooveHits(feltHits, feltRhythm, feltSpec);
  if (subdivision) addTimekeeperHits(feltHits, feltRhythm, feltSpec);

  const hits = feltHits.map((hit) => ({
    ...hit,
    atTicks: hit.atTicks * feltEighths,
  }));
  // A few timekeepers are too fine to count from the bigger beat.
  if (!subdivision) {
    addTimekeeperHits(hits, rhythm, createRhythmMeterSpec(rhythm));
  }

  return hits;
}

function createQuarterNotePattern(rhythm: FittedRhythm): RhythmPattern {
  const feltEighths = getFeltBeatEighths(rhythm);

  if (rhythm.beatEighths === 1 && feltEighths !== 1) {
    return {
      cycleTicks: rhythm.beats * Q,
      hits: sortHits(createFeltHits(rhythm, feltEighths)),
      ppq: RHYTHM_PPQ,
    };
  }

  const repeatedBarBeatCount = getRepeatedSimpleBarBeatCount(rhythm);

  if (repeatedBarBeatCount !== undefined) {
    const barPattern = createQuarterNotePattern({
      ...rhythm,
      beats: repeatedBarBeatCount,
      grouping: "auto",
    });

    return {
      ...barPattern,
      cycleTicks: barPattern.cycleTicks * 2,
      hits: [
        ...barPattern.hits,
        ...barPattern.hits.map((hit) => ({
          ...hit,
          atTicks: hit.atTicks + barPattern.cycleTicks,
        })),
      ],
    };
  }

  const spec = createRhythmMeterSpec(rhythm);
  const hits: RhythmHit[] = [];

  addGrooveHits(hits, rhythm, spec);
  addTimekeeperHits(hits, rhythm, spec);

  return {
    cycleTicks: spec.cycleTicks,
    hits: sortHits(hits),
    ppq: RHYTHM_PPQ,
  };
}

export function createRhythmPattern(rhythm: FittedRhythm): RhythmPattern {
  const pattern = createQuarterNotePattern(rhythm);
  const { beatLength } = rhythm;

  return beatLength === 1
    ? pattern
    : {
        ...pattern,
        cycleTicks: Math.round(pattern.cycleTicks * beatLength),
        hits: pattern.hits.map((hit) => ({
          ...hit,
          atTicks: Math.round(hit.atTicks * beatLength),
        })),
      };
}

/** Describes a bar's time signature and how its drums divide it. */
export function getRhythmTheoryReadout(
  meter: RhythmMeter,
  { grouping, timekeeper }: RhythmRecipe,
): RhythmTheoryReadout {
  const { count, eighths } = getMeterBeats(meter);
  if (eighths === 3) return getCompoundReadout(count);

  const groups = getRhythmBeatGroups(meter.beats, grouping);
  const isCompound =
    groups.length === 2 && groups.every((group) => group === 3);
  const details = isCompound
    ? ["Compound Duple", "2 Groups of 3 Quarter Notes"]
    : [
        getMeterClassLabel(meter.beats, groups),
        meter.beatUnit === 8
          ? undefined
          : getRhythmSubdivisionDetail(timekeeper),
      ];

  return {
    title: `${meter.beats}/${meter.beatUnit}`,
    detail: details.filter(Boolean).join(" • "),
  };
}

const compoundClassLabels: Partial<Record<number, string>> = {
  1: "Simple Triple",
  2: "Compound Duple",
  3: "Compound Triple",
  4: "Compound Quadruple",
};

function getCompoundReadout(beats: number): RhythmTheoryReadout {
  return {
    title: `${beats * 3}/8`,
    detail: [
      compoundClassLabels[beats] ?? "Compound",
      `${beats} ${beats === 1 ? "Group" : "Groups"} of 3 Eighths`,
    ].join(" • "),
  };
}

/** Names the time signature of a beat that was built rather than chosen. */
export function getBuiltRhythmReadout(
  rhythm: FittedRhythm,
): RhythmTheoryReadout {
  const { beatEighths, beats, timekeeper } = rhythm;
  if (beatEighths === 3) return getCompoundReadout(beats);
  if (beatEighths === 1) {
    const groups = getRhythmBeatGroups(beats, rhythm.grouping);

    return getGroupedBeatEighths(groups) === 3
      ? getCompoundReadout(groups.length)
      : { title: `${beats}/8`, detail: getMeterClassLabel(beats, groups) };
  }

  const repeatedBarBeats = getRepeatedSimpleBarBeatCount(rhythm);
  if (repeatedBarBeats !== undefined) {
    const bar = getRhythmTheoryReadout(
      { beats: repeatedBarBeats, beatUnit: 4 },
      { ...rhythm, grouping: "auto" },
    );
    return { ...bar, repeats: 2 };
  }

  const playsTriplets =
    timekeeper.feel === "straight" && timekeeper.subdivision === "3-per-beat";
  return playsTriplets && beats >= 2 && beats <= 4
    ? getCompoundReadout(beats)
    : getRhythmTheoryReadout({ beats, beatUnit: 4 }, rhythm);
}

function getMeterClassLabel(beats: number, groups: readonly number[]) {
  switch (beats) {
    case 2:
      return "Simple Duple";
    case 3:
      return "Simple Triple";
    case 4:
      return "Simple Quadruple";
    default:
      return groups.every((group) => group === groups[0])
        ? "Simple"
        : "Additive";
  }
}

function getRhythmSubdivisionDetail(timekeeper: RhythmTimekeeperRecipe) {
  switch (timekeeper.feel) {
    case "off":
      return undefined;
    case "straight":
      return getBeatSubdivisionTheoryLabel(timekeeper.subdivision);
    case "triplet":
      return getBeatSubdivisionTheoryLabel(
        getTripletTimekeeperSubdivision(timekeeper.subdivision),
      );
    case "swing":
      return "Swing Eighths";
    case "shuffle":
      return "Shuffle Eighths";
  }
}

function getRepeatedSimpleBarBeatCount({
  beats,
  grouping,
}: FittedRhythm): 3 | 4 | undefined {
  const groups = getRhythmBeatGroups(beats, grouping);
  const barBeatCount = groups[0];

  return groups.length === 2 &&
    (barBeatCount === 3 || barBeatCount === 4) &&
    groups.every((group) => group === barBeatCount)
    ? barBeatCount
    : undefined;
}

export function getRhythmTimekeeperRhythmReadoutLabel({
  beatEighths,
  timekeeper,
}: RhythmRecipe) {
  if (timekeeper.feel === "off") {
    return "Off";
  }

  if (timekeeper.feel === "swing") {
    return beatEighths ? "Swing" : "Swing Eighths";
  }

  if (timekeeper.feel === "shuffle") {
    return beatEighths ? "Shuffle" : "Shuffle Eighths";
  }

  if (timekeeper.feel === "triplet") {
    return getBeatSubdivisionDensityLabel(
      getTripletTimekeeperSubdivision(timekeeper.subdivision),
    );
  }

  return getOptionLabel(
    rhythmTimekeeperSubdivisionOptions,
    timekeeper.subdivision,
  );
}

export function getPercussionRegionId(sampleId: PercussionSampleId) {
  return `percussion-${sampleId}`;
}
