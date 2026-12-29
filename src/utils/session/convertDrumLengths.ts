import { createPartBarTimeline } from "@/utils/music-part/partBarTimeline";
import { getPartDurationInBars } from "@/utils/music-part/partDuration";
import { getAutomaticRhythmSelection } from "@/utils/rhythm/automaticRhythm";
import { normalizeBarMeter } from "@/utils/rhythm/barMeter";
import { fitRhythmToBeats } from "@/data/rhythmPresets";
import {
  normalizeRhythmSelection,
  rhythmRecipesAreEqual,
  rhythmSelectionsAreEqual,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { isRecord } from "@/utils/session/normalizationPrimitives";

type SavedRecord = Record<string, unknown>;

const DEFAULT_BEATS = 4;

interface SavedDrums {
  beats: number;
  selection: RhythmSelection;
}

function asRecord(value: unknown): SavedRecord {
  return isRecord(value) ? value : {};
}

function isDrumLength(beats: unknown): beats is number {
  return (
    typeof beats === "number" &&
    Number.isInteger(beats) &&
    beats >= 1 &&
    beats <= 8
  );
}

function readDrums(value: unknown): SavedDrums {
  const { beats } = asRecord(asRecord(value).recipe);

  return {
    beats: isDrumLength(beats) ? beats : DEFAULT_BEATS,
    selection: normalizeRhythmSelection(value),
  };
}

/**
 * Drums cut to fit a split bar kept a copy of the whole bar's, which plays
 * unless the cut ones were edited afterwards.
 */
function restoreWholeBarDrums({
  authoredBarRhythm,
  ...drumModule
}: SavedRecord): SavedRecord {
  if (!authoredBarRhythm) return drumModule;

  const cut = readDrums(drumModule.rhythm);
  const whole = readDrums(authoredBarRhythm);
  const wasEdited = !rhythmRecipesAreEqual(
    fitRhythmToBeats(whole.selection.recipe, cut.beats),
    cut.selection.recipe,
  );

  return wasEdited ? drumModule : { ...drumModule, rhythm: whole.selection };
}

function readPart(value: unknown) {
  const savedPart = asRecord(value);
  const savedModules = (
    Array.isArray(savedPart.modules) ? savedPart.modules : []
  ).map(asRecord);
  const drumModules = savedModules.filter(({ type }) => type === "rhythm");
  // Without a chosen source, a Part played its first drum module.
  const source = isRecord(savedPart.band)
    ? asRecord(savedPart.band.rhythm)
    : { mode: "module", moduleId: drumModules[0]?.id };
  const drumModule =
    source.mode === "module"
      ? drumModules.find(({ id }) => id === source.moduleId)
      : undefined;

  return {
    // Chords from a progression belong to a song. Any other Part is one that
    // was built from its modules.
    isFromProgression: isRecord(savedPart.authoredProgression),
    drums: drumModule && {
      beats: readDrums(drumModule.rhythm).beats,
      selection: readDrums(restoreWholeBarDrums(drumModule).rhythm).selection,
    },
    duration: getPartDurationInBars(
      typeof savedPart.durationInBars === "number"
        ? savedPart.durationInBars
        : undefined,
    ),
    hasMeter: normalizeBarMeter(savedPart.barMeter) !== undefined,
    isOff: source.mode === "off",
    sourceId: drumModule?.id,
    part: {
      ...savedPart,
      modules: savedModules.map((partModule) =>
        partModule.type === "rhythm"
          ? restoreWholeBarDrums(partModule)
          : partModule,
      ),
    } as SavedRecord,
  };
}

type SavedPart = ReturnType<typeof readPart>;

function getDrums(part: SavedPart, sessionDrums: SavedDrums | undefined) {
  return part.drums ?? (part.isOff ? undefined : sessionDrums);
}

/** How many beats a Part's drums gave the whole bar it was in. */
function getBarBeats(part: SavedPart, sessionDrums: SavedDrums | undefined) {
  return part.drums
    ? Math.round((part.drums.beats / part.duration) * 1e4) / 1e4
    : (getDrums(part, sessionDrums)?.beats ?? DEFAULT_BEATS);
}

/** The Session's drums could be split only between whole beats. */
function sessionDrumsFit(part: SavedPart, sessionDrums: SavedDrums) {
  const beats = sessionDrums.beats * part.duration;
  return Math.abs(beats - Math.round(beats)) < 1e-4;
}

/** Whether chords shared bars, or each played for the length of its drums. */
function chordsSharedBars(
  parts: readonly SavedPart[],
  sessionDrums: SavedDrums | undefined,
) {
  const { entries } = createPartBarTimeline(
    parts.map(({ duration }, index) => ({
      durationInBars: duration,
      id: String(index),
    })),
  );
  if (
    sessionDrums &&
    !parts.every(
      (part) =>
        part.hasMeter ||
        part.isOff ||
        part.drums ||
        sessionDrumsFit(part, sessionDrums),
    )
  ) {
    return false;
  }

  const beatsByBar = new Map<number, number>();

  return parts.every((part, index) => {
    const { barNumber, startInBars } = entries[index]!;
    const beats = getBarBeats(part, sessionDrums);
    const barBeats = beatsByBar.get(barNumber) ?? beats;
    beatsByBar.set(barNumber, barBeats);

    return (
      (part.hasMeter || beats === barBeats) &&
      startInBars + part.duration <= barNumber + 1e-4
    );
  });
}

function playsTriplets({ selection }: SavedDrums) {
  const { groove, timekeeper } = selection.recipe;

  return (
    groove !== "bluegrass" &&
    timekeeper.feel === "straight" &&
    timekeeper.subdivision === "3-per-beat"
  );
}

/**
 * Bars used to last as long as their drums. This gives a Session or Section
 * saved that way the time signatures that keep it sounding the same.
 */
export function convertDrumLengths(input: SavedRecord): SavedRecord {
  const band = asRecord(input.backingBand);
  if (normalizeBarMeter(band.meter)) return input;

  const parts = (Array.isArray(input.parts) ? input.parts : []).map(readPart);
  const rhythm = asRecord(band.rhythm);
  const sessionDrums =
    rhythm.mode === "custom" ? readDrums(rhythm.selection) : undefined;
  const sessionBeats = sessionDrums?.beats ?? DEFAULT_BEATS;
  const sharedBars = chordsSharedBars(parts, sessionDrums);
  const isSixEight =
    sessionDrums !== undefined &&
    sessionDrums.beats === 2 &&
    playsTriplets(sessionDrums) &&
    parts.every(
      (part) =>
        !part.hasMeter &&
        !part.isOff &&
        (!part.drums ||
          (keepsOwnDrums(part, sharedBars) && playsTriplets(part.drums))),
    );
  const { countInBeats = DEFAULT_BEATS, ...savedBand } = band;

  return {
    ...input,
    backingBand: {
      ...savedBand,
      countInBars:
        typeof countInBeats === "number" && countInBeats > 0
          ? Math.max(1, Math.round(countInBeats / sessionBeats))
          : 0,
      meter: isSixEight
        ? { beats: 6, beatUnit: 8 }
        : { beats: sessionBeats, beatUnit: 4 },
    },
    parts: parts.map((saved) => {
      const ownsLength = keepsOwnDrums(saved, sharedBars);
      const part = ownsLength
        ? saved.part
        : followSessionDrumsWhereEqual(saved, rhythm, sessionDrums);
      const drums = getDrums(saved, sessionDrums);
      const lastedAsLongAsDrums = !sharedBars && drums !== undefined;
      const beats = lastedAsLongAsDrums
        ? drums.beats
        : getBarBeats(saved, sessionDrums);
      const barMeter = saved.hasMeter
        ? normalizeBarMeter(part.barMeter)
        : beats !== sessionBeats && isDrumLength(beats) && !ownsLength
          ? { beats, beatUnit: 4 }
          : undefined;

      return {
        ...part,
        ...(lastedAsLongAsDrums && !saved.hasMeter
          ? { durationInBars: undefined }
          : {}),
        ...(barMeter ? { barMeter } : {}),
        modules: (part.modules as SavedRecord[]).map((drumModule) =>
          drumModule.type === "rhythm"
            ? keepModuleBeats(drumModule, {
                barBeats: barMeter?.beats ?? sessionBeats,
                isSixEight,
                ownsLength: ownsLength || drumModule.id !== saved.sourceId,
              })
            : drumModule,
        ),
      };
    }),
  };
}

/** A Part built around its own drums is still as long as they are. */
function keepsOwnDrums(
  { drums, duration, hasMeter, isFromProgression }: SavedPart,
  sharedBars: boolean,
) {
  return (
    drums !== undefined &&
    !hasMeter &&
    !isFromProgression &&
    (duration === 1 || !sharedBars)
  );
}

/**
 * Every drum module had its own number of beats. Drums that set their Part's
 * length keep theirs, and so do drums that are only played by hand.
 */
function keepModuleBeats(
  drumModule: SavedRecord,
  {
    barBeats,
    isSixEight,
    ownsLength,
  }: { barBeats: number; isSixEight: boolean; ownsLength: boolean },
): SavedRecord {
  const drums = readDrums(drumModule.rhythm);
  const { beats, selection } = drums;
  // Beats of triplets were named 6/8, 9/8 or 12/8, which a bar of quarter
  // notes is not.
  const hasOwnName = !isSixEight && beats > 1 && playsTriplets(drums);

  return {
    ...drumModule,
    ...(ownsLength && (beats !== barBeats || hasOwnName) ? { beats } : {}),
    ...(isSixEight
      ? {
          rhythm: {
            ...selection,
            recipe: { ...selection.recipe, beatEighths: 3 },
          },
        }
      : {}),
  };
}

/**
 * Many drum modules only made a bar shorter. Where one feels the same as the
 * Session's drums, the Part plays those, so later changes to them reach it.
 */
function followSessionDrumsWhereEqual(
  { drums, part }: SavedPart,
  sessionRhythm: SavedRecord,
  sessionDrums: SavedDrums | undefined,
): SavedRecord {
  if (!drums || !isRecord(part.band) || sessionRhythm.mode === "off") {
    return part;
  }

  const style = asRecord(part.automaticRhythm).style;
  const sessionSelection =
    sessionDrums?.selection ??
    getAutomaticRhythmSelection(style === "swing" ? "swing" : "standard");

  return rhythmSelectionsAreEqual(drums.selection, sessionSelection)
    ? { ...part, band: { ...part.band, rhythm: { mode: "session" } } }
    : part;
}
