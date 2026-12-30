import {
  chordProgression,
  flatChordRootDegrees,
  sharpChordRootDegrees,
  type ChordProgression,
  type ChordProgressionChord,
} from "@musodojo/music-theory-data";
import {
  type ChordPlacement,
  type SavedChordProgression,
  type SavedChordProgressionInput,
} from "@/types/custom-chord-progression";
import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  DEFAULT_BAR_METER,
  barMetersAreEqual,
  formatBarMeter,
  normalizeBarMeter,
} from "@/utils/rhythm/barMeter";
import { barDivisions } from "@/utils/music-part/partDuration";
import { isCustomChordProgressionChordCollectionKey } from "@/data/customChordProgressionChordQualities";
import {
  ensureUniqueIds,
  isRecord,
  normalizeString,
} from "@/utils/session/normalizationPrimitives";

export const CUSTOM_CHORD_PROGRESSION_MAX_BARS = 32;
export const DEFAULT_CHORD_PROGRESSION_NAME = "My Progression";

/** How many places each beat has. */
const placesPerBeat = {
  beat: 1,
  "half-beat": 2,
  "third-beat": 3,
  "quarter-beat": 4,
} as const satisfies Record<Exclude<ChordPlacement, "bar">, number>;

/** From the longest to the shortest. */
export const chordPlacements = [
  "bar",
  "beat",
  "half-beat",
  "third-beat",
  "quarter-beat",
] as const satisfies readonly ChordPlacement[];

/**
 * Before each bar had a time signature, progressions followed their Session and
 * were written on a grid. Only these grids said more than 4/4 does.
 */
const GRID_METERS: Partial<Record<number, RhythmMeter>> = {
  3: { beats: 3, beatUnit: 4 },
  5: { beats: 5, beatUnit: 4 },
  6: { beats: 6, beatUnit: 8 },
  7: { beats: 7, beatUnit: 4 },
};

export const customChordProgressionFlatDegrees = flatChordRootDegrees;
export const customChordProgressionSharpDegrees = sharpChordRootDegrees;

export type CustomChordProgressionDraftChord = Pick<
  ChordProgressionChord,
  "chordCollectionKey" | "degree" | "durationInBars"
>;

export interface CustomChordProgressionDraftBar {
  chords: CustomChordProgressionDraftChord[];
  meter: RhythmMeter;
  placement: ChordPlacement;
}

type BarPlaces = Pick<CustomChordProgressionDraftBar, "meter" | "placement">;

const DURATION_EPSILON = 0.000_001;
function valuesAreClose(left: number, right: number) {
  return Math.abs(left - right) <= DURATION_EPSILON;
}

function durationFitsGrid(durationInBars: number, positionCount: number) {
  return valuesAreClose(
    durationInBars * positionCount,
    Math.round(durationInBars * positionCount),
  );
}

function chordsFitPositions(
  chords: readonly CustomChordProgressionDraftChord[],
  positionCount: number,
) {
  return chords.every(({ durationInBars }) =>
    durationFitsGrid(durationInBars, positionCount),
  );
}

/** Eighth-note beats are short enough, so they are never divided. */
export function meterHasPlacement(
  { beatUnit }: RhythmMeter,
  placement: ChordPlacement,
) {
  return beatUnit === 4 || placement === "bar" || placement === "beat";
}

/** The places in each beat, or none when a chord lasts the whole bar. */
export function getPlacesPerBeat({ meter, placement }: BarPlaces) {
  if (placement === "bar") return 0;
  return meterHasPlacement(meter, placement) ? placesPerBeat[placement] : 1;
}

export function getCustomProgressionBarPositionCount(bar: BarPlaces) {
  return Math.max(1, bar.meter.beats * getPlacesPerBeat(bar));
}

function chordsFitPlacement(
  chords: readonly CustomChordProgressionDraftChord[],
  places: BarPlaces,
) {
  return chordsFitPositions(
    chords,
    getCustomProgressionBarPositionCount(places),
  );
}

/** The longest places that suit a bar's chords, as beats or parts of them. */
function findPlacement(
  chords: readonly CustomChordProgressionDraftChord[],
  meter: RhythmMeter,
) {
  return chordPlacements.find(
    (placement) =>
      placement !== "bar" &&
      meterHasPlacement(meter, placement) &&
      chordsFitPlacement(chords, { meter, placement }),
  );
}

/**
 * Gives a bar another time signature, or other places for its chords. They
 * keep their beat where they can. Undefined when there are too many of them.
 */
export function setCustomProgressionBarMeter(
  bar: CustomChordProgressionDraftBar,
  meter: RhythmMeter,
  placement = bar.placement,
): CustomChordProgressionDraftBar | undefined {
  const next = { meter, placement };
  const positionCount = getCustomProgressionBarPositionCount(next);
  const chordCount = bar.chords.length;
  if (chordCount > positionCount) return undefined;

  // Beat 3 of 4/4 is beat 3 of 5/4, but the middle of 4/4 is the middle of 6/8.
  const positionsPerOldBar =
    meter.beatUnit === bar.meter.beatUnit
      ? bar.meter.beats * getPlacesPerBeat(next)
      : positionCount;
  let elapsed = 0;
  let previous = -1;
  const starts = bar.chords.map((chord, index) => {
    const nearest = Math.round(elapsed * positionsPerOldBar);
    elapsed += chord.durationInBars;
    // Leave every later chord a position of its own.
    previous = Math.min(
      Math.max(nearest, previous + 1),
      positionCount - (chordCount - index),
    );
    return previous;
  });

  return {
    ...next,
    chords: bar.chords.map((chord, index) => ({
      ...chord,
      durationInBars:
        ((starts[index + 1] ?? positionCount) - starts[index]!) / positionCount,
    })),
  };
}

/**
 * Gives a bar the time signature of another, and its places too unless that
 * would move a chord. Undefined when the bar has too many chords.
 */
export function matchCustomProgressionBar(
  bar: CustomChordProgressionDraftBar,
  { meter, placement }: BarPlaces,
): CustomChordProgressionDraftBar | undefined {
  const next = setCustomProgressionBarMeter(bar, meter);

  return next && chordsFitPlacement(next.chords, { meter, placement })
    ? { ...next, placement }
    : next;
}

/** The time signature most of the bars are in. */
export function getMainBarMeter(barMeters: readonly RhythmMeter[]) {
  const countBars = (meter: RhythmMeter) =>
    barMeters.filter((candidate) => barMetersAreEqual(candidate, meter)).length;

  return barMeters.reduce(
    (main, meter) => (countBars(meter) > countBars(main) ? meter : main),
    barMeters[0] ?? DEFAULT_BAR_METER,
  );
}

/** Every time signature used, in the order they appear. */
export function formatBarMeters(barMeters: readonly RhythmMeter[]) {
  return [...new Set(barMeters.map(formatBarMeter))].join(", ");
}

function normalizeChordPlacement(value: unknown) {
  return chordPlacements.find((placement) => placement === value);
}

/** Each bar's time signature and places, however the progression was saved. */
function resolveBarPlaces(
  progression: ChordProgression,
  {
    barMeters,
    barPlacements,
    editingGridPositionCount,
  }: Record<string, unknown>,
): Pick<SavedChordProgression, "barMeters" | "barPlacements"> {
  const gridMeter =
    typeof editingGridPositionCount === "number"
      ? GRID_METERS[editingGridPositionCount]
      : undefined;

  const bars = getProgressionBarChords(progression).map(
    (chords, barIndex): BarPlaces => {
      const savedMeter = Array.isArray(barMeters)
        ? normalizeBarMeter(barMeters[barIndex])
        : undefined;
      const savedPlacement = Array.isArray(barPlacements)
        ? normalizeChordPlacement(barPlacements[barIndex])
        : undefined;

      if (savedMeter) {
        const placement =
          savedPlacement &&
          meterHasPlacement(savedMeter, savedPlacement) &&
          chordsFitPlacement(chords, {
            meter: savedMeter,
            placement: savedPlacement,
          })
            ? savedPlacement
            : findPlacement(chords, savedMeter);
        if (placement) return { meter: savedMeter, placement };
      }

      // The time signature whose beats, or largest parts of them, suit best.
      const meters = [
        ...(gridMeter ? [gridMeter] : []),
        DEFAULT_BAR_METER,
        ...([3, 5, 6, 7] as const).map((beats) => ({
          beats,
          beatUnit: 4 as const,
        })),
      ];
      const choices = meters.flatMap((meter) => {
        const placement = findPlacement(chords, meter);
        return placement ? [{ meter, placement }] : [];
      });

      return (
        choices.find(
          ({ placement }) => placement === "beat" || placement === "half-beat",
        ) ??
        choices[0] ?? { meter: DEFAULT_BAR_METER, placement: "beat" }
      );
    },
  );

  return {
    barMeters: bars.map(({ meter }) => meter),
    barPlacements: bars.map(({ placement }) => placement),
  };
}

export interface CustomProgressionBarPositionSelection {
  bar: CustomChordProgressionDraftBar;
  chordIndex: number;
  inserted: boolean;
}

/** Finds the chord that starts at a position, or starts a new one there. */
export function selectCustomProgressionBarPosition(
  bar: CustomChordProgressionDraftBar,
  positionIndex: number,
): CustomProgressionBarPositionSelection | undefined {
  const positionCount = getCustomProgressionBarPositionCount(bar);
  if (
    !Number.isInteger(positionIndex) ||
    positionIndex < 0 ||
    positionIndex >= positionCount ||
    !chordsFitPositions(bar.chords, positionCount)
  ) {
    return undefined;
  }

  const positionInBars = positionIndex / positionCount;
  let chordStartInBars = 0;

  for (let chordIndex = 0; chordIndex < bar.chords.length; chordIndex += 1) {
    const chord = bar.chords[chordIndex]!;
    const chordEndInBars = chordStartInBars + chord.durationInBars;

    if (valuesAreClose(positionInBars, chordStartInBars)) {
      return { bar, chordIndex, inserted: false };
    }

    if (
      positionInBars > chordStartInBars + DURATION_EPSILON &&
      positionInBars < chordEndInBars - DURATION_EPSILON
    ) {
      const leadingDuration = positionInBars - chordStartInBars;
      const trailingDuration = chordEndInBars - positionInBars;
      const nextBar = {
        ...bar,
        chords: [
          ...bar.chords.slice(0, chordIndex),
          { ...chord, durationInBars: leadingDuration },
          { ...chord, durationInBars: trailingDuration },
          ...bar.chords.slice(chordIndex + 1),
        ],
      };

      return {
        bar: nextBar,
        chordIndex: chordIndex + 1,
        inserted: true,
      };
    }

    chordStartInBars = chordEndInBars;
  }

  return undefined;
}

export function removeCustomProgressionDraftChord(
  bar: CustomChordProgressionDraftBar,
  chordIndex: number,
): CustomChordProgressionDraftBar | undefined {
  if (
    bar.chords.length <= 1 ||
    !Number.isInteger(chordIndex) ||
    chordIndex < 0 ||
    chordIndex >= bar.chords.length
  ) {
    return undefined;
  }

  const removedChord = bar.chords[chordIndex]!;
  const recipientIndex = chordIndex > 0 ? chordIndex - 1 : 1;

  return {
    ...bar,
    chords: bar.chords
      .map((chord, index) =>
        index === recipientIndex
          ? {
              ...chord,
              durationInBars:
                chord.durationInBars + removedChord.durationInBars,
            }
          : chord,
      )
      .filter((_, index) => index !== chordIndex),
  };
}

/** The chords in each bar. One that lasts longer is repeated in every bar. */
function getProgressionBarChords(
  progression: ChordProgression,
): CustomChordProgressionDraftChord[][] {
  return chordProgression.getTiming(progression).bars.map((bar) =>
    bar.segments.flatMap((segment) => {
      const chord = progression.chords[segment.eventIndex];

      return chord
        ? [
            {
              chordCollectionKey: chord.chordCollectionKey,
              degree: chord.degree,
              durationInBars: segment.durationInBars,
            },
          ]
        : [];
    }),
  );
}

function progressionHasValidBars(progression: ChordProgression) {
  if (!chordProgression.getTiming(progression).endsOnBarBoundary) return false;
  const bars = getProgressionBarChords(progression);

  return (
    bars.length >= 1 &&
    bars.length <= CUSTOM_CHORD_PROGRESSION_MAX_BARS &&
    bars.every((chords) =>
      barDivisions.some((count) => chordsFitPositions(chords, count)),
    )
  );
}

function normalizeCustomChordProgressionChord({
  chordCollectionKey,
  degree,
  durationInBars,
}: ChordProgressionChord): ChordProgressionChord {
  return { chordCollectionKey, degree, durationInBars };
}

export function createCustomProgressionFromBars(
  bars: readonly Pick<CustomChordProgressionDraftBar, "chords">[],
): ChordProgression | undefined {
  if (
    bars.length < 1 ||
    bars.length > CUSTOM_CHORD_PROGRESSION_MAX_BARS ||
    bars.some(
      (bar) =>
        bar.chords.length < 1 ||
        !valuesAreClose(
          bar.chords.reduce(
            (duration, chord) => duration + chord.durationInBars,
            0,
          ),
          1,
        ),
    )
  ) {
    return undefined;
  }

  return normalizeCustomChordProgression({
    chords: bars.flatMap((bar) => bar.chords.map((chord) => ({ ...chord }))),
  });
}

export function createCustomProgressionBars({
  barMeters,
  barPlacements,
  progression,
}: Pick<
  SavedChordProgression,
  "barMeters" | "barPlacements" | "progression"
>): CustomChordProgressionDraftBar[] {
  return getProgressionBarChords(progression).map((chords, barIndex) => ({
    chords,
    meter: barMeters[barIndex] ?? DEFAULT_BAR_METER,
    placement: barPlacements[barIndex] ?? "beat",
  }));
}

export function normalizeCustomChordProgression(
  value: unknown,
): ChordProgression | undefined {
  const result = chordProgression.parse(value);

  if (!result.success) {
    return undefined;
  }

  const [firstChord, ...remainingChords] = result.value.chords;
  const progression = {
    chords: [
      normalizeCustomChordProgressionChord(firstChord),
      ...remainingChords.map(normalizeCustomChordProgressionChord),
    ],
  } satisfies ChordProgression;

  if (
    !progression.chords.every((chord) =>
      isCustomChordProgressionChordCollectionKey(chord.chordCollectionKey),
    ) ||
    !progressionHasValidBars(progression)
  ) {
    return undefined;
  }

  return progression;
}

export function normalizeCustomChordProgressionName(value: unknown) {
  return normalizeString(value);
}

export function normalizeSavedChordProgression(
  value: unknown,
): SavedChordProgression | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const id = normalizeString(value.id);
  const definitionResult = chordProgression.parseDefinition({
    name: value.name,
    progression: value.progression,
  });

  if (!id || !definitionResult.success) {
    return undefined;
  }

  const progression = normalizeCustomChordProgression(
    definitionResult.value.progression,
  );

  if (!progression) {
    return undefined;
  }

  return {
    ...resolveBarPlaces(progression, value),
    id,
    name: definitionResult.value.name,
    progression,
  };
}

export function normalizeSavedChordProgressions(
  value: unknown,
): SavedChordProgression[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const progressions = ensureUniqueIds(
    value
      .map(normalizeSavedChordProgression)
      .filter(
        (progression): progression is SavedChordProgression =>
          progression !== undefined,
      ),
  );
  const usedNames = new Set<string>();
  const uniqueProgressions = progressions.filter((progression) => {
    const nameKey = normalizeChordProgressionNameForComparison(
      progression.name,
    );

    if (usedNames.has(nameKey)) {
      return false;
    }

    usedNames.add(nameKey);
    return true;
  });

  return uniqueProgressions.length > 0 ? uniqueProgressions : undefined;
}

export function normalizeSavedChordProgressionInput(
  value: SavedChordProgressionInput,
): SavedChordProgressionInput | undefined {
  const definitionResult = chordProgression.parseDefinition(value);

  if (!definitionResult.success) {
    return undefined;
  }

  const progression = normalizeCustomChordProgression(
    definitionResult.value.progression,
  );

  if (!progression) {
    return undefined;
  }

  return {
    ...resolveBarPlaces(progression, { ...value }),
    name: definitionResult.value.name,
    progression,
  };
}

export function normalizeChordProgressionNameForComparison(name: string) {
  return name.trim().toLocaleLowerCase();
}

export function savedChordProgressionNameIsAvailable(
  progressions: readonly SavedChordProgression[],
  name: string,
  excludedId?: string,
) {
  const nameKey = normalizeChordProgressionNameForComparison(name);

  return !progressions.some(
    (progression) =>
      progression.id !== excludedId &&
      normalizeChordProgressionNameForComparison(progression.name) === nameKey,
  );
}
