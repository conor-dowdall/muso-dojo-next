import {
  chordProgressionDefinitions,
  type RootNote,
} from "@musodojo/music-theory-data";
import {
  MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
  MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
  type ArrangementConfig,
  type ArrangementEndingConfig,
  type ArrangementEntryConfig,
  type ArrangementSectionConfig,
} from "@/types/arrangement";
import {
  type ChordProgressionSelection,
  type SavedChordProgression,
} from "@/types/custom-chord-progression";
import {
  type SessionBackingBandConfig,
  type SessionConfig,
} from "@/types/session";
import { createChordProgressionParts } from "@/utils/music-part/createChordProgressionParts";
import { getMainBarMeter } from "@/utils/music-theory/customChordProgressions";
import { cloneMusicPartGraph } from "@/utils/arrangement/cloneMusicPartGraph";
import { createEntityId } from "@/utils/session/createSessionEntities";
import {
  normalizeBandRhythm,
  normalizeSessionBackingBandConfig,
} from "@/utils/session/sessionBackingBand";
import { normalizeOptionalRootNote } from "@/utils/session/normalizationPrimitives";
import { barMetersAreEqual, normalizeBarMeter } from "@/utils/rhythm/barMeter";
import {
  DEFAULT_SONG_PLAYBACK,
  getOpeningKey,
  getProgressionKey,
  transposeKey,
} from "@/utils/arrangement/arrangementPlayback";
import { normalizeBackingNotesPattern } from "@/utils/music-part/backingNotesPattern";
import { normalizeArrangementEndingConfig } from "@/utils/arrangement/arrangementEnding";
import {
  getArrangementSectionSession,
  getUpdateableArrangementSections,
} from "@/utils/arrangement/arrangementSectionSource";
import {
  createEntityCopyName,
  createUniqueArrangementName,
  DEFAULT_ARRANGEMENT_NAME,
  normalizeEntityNameForComparison,
} from "./entityIds";
import {
  type AppStoreGet,
  type AppStoreSet,
  type ArrangementActions,
} from "./types";

function now() {
  return new Date().toISOString();
}

function copySerializable<T>(value: T): T {
  return typeof structuredClone === "function"
    ? structuredClone(value)
    : (JSON.parse(JSON.stringify(value)) as T);
}

function captureSection(
  session: SessionConfig,
  /** Used for loose chords, which say nothing about a key themselves. */
  looseKey: RootNote,
  sectionId = createEntityId("section"),
): ArrangementSectionConfig {
  const capturedAt = now();
  return {
    id: sectionId,
    source: {
      sessionId: session.id,
      sessionName: session.name,
      sessionLastModified: session.lastModified,
      sessionTempoBpm: session.tempoBpm ?? 80,
      capturedAt,
    },
    backingBand: normalizeSessionBackingBandConfig(session.backingBand),
    key: getProgressionKey(session.parts) ?? looseKey,
    parts: cloneMusicPartGraph(session.parts),
  };
}

/** What a Section made from a progression is called until it is renamed. */
function getProgressionSectionName(parts: ArrangementSectionConfig["parts"]) {
  const source = parts[0]?.authoredProgression?.source;
  return source?.kind === "built-in"
    ? chordProgressionDefinitions[source.progressionKey].name
    : source?.name;
}

/** A name the musician gave the Section stays, whatever it is made from. */
function keepOwnName(
  section: ArrangementSectionConfig,
  replacement: ArrangementSectionConfig,
): ArrangementSectionConfig {
  const { name, parts, source } = section;
  return name && (source || name !== getProgressionSectionName(parts))
    ? { ...replacement, name }
    : replacement;
}

function copySection(
  section: ArrangementSectionConfig,
): ArrangementSectionConfig {
  return {
    ...copySerializable(section),
    id: createEntityId("section"),
    parts: cloneMusicPartGraph(section.parts),
  };
}

/**
 * Writes a progression into a song, as if its Session had been made and added
 * in one go. Built-in progressions fit any time signature. One of the
 * musician's own keeps every bar it was written with: it follows the song when
 * any of its bars do, and otherwise brings the one that most of them use.
 */
function captureProgression({
  band,
  customProgressions = [],
  id = createEntityId("section"),
  key,
  leadsSong,
  selection,
  song,
}: {
  band: SessionBackingBandConfig;
  customProgressions?: readonly SavedChordProgression[];
  id?: string;
  key: RootNote;
  /** Nothing else in the song has a time signature to keep. */
  leadsSong: boolean;
  selection: ChordProgressionSelection;
  song: Pick<ArrangementConfig, "backingNotesPattern" | "meter" | "rhythm">;
}): ArrangementSectionConfig | undefined {
  const custom =
    selection.kind === "custom"
      ? customProgressions.find(({ id }) => id === selection.progressionId)
      : undefined;
  if (selection.kind === "custom" && !custom) return undefined;

  const followsSong =
    !custom ||
    (!leadsSong &&
      custom.barMeters.some((meter) => barMetersAreEqual(meter, song.meter)));
  const meter = followsSong ? song.meter : getMainBarMeter(custom.barMeters);
  const parts = createChordProgressionParts({
    chordListMode: "full-song-order",
    moduleRequests: [],
    rootNote: key,
    sessionMeter: meter,
    ...(selection.kind === "built-in"
      ? { progressionKey: selection.progressionKey }
      : {
          barMeters: custom!.barMeters,
          progression: custom!.progression,
          progressionName: custom!.name,
        }),
  });

  return {
    id,
    name: getProgressionSectionName(parts) ?? "Section",
    backingBand: {
      ...band,
      looper: { ...band.looper, pattern: song.backingNotesPattern },
      meter,
      rhythm: song.rhythm,
    },
    key,
    parts,
  };
}

/**
 * The key and time signature are part of what was written, so a Section keeps
 * its own when they differ from the song's. So does a pattern of Backing Notes,
 * which is chosen to suit the bars it plays in. Its rhythm and tempo are how the
 * song is played, so it follows those. When a Section is replaced, only what
 * changed is looked at again.
 */
function fitEntryToSong(
  {
    backingNotesPatternOverride,
    keyOverride,
    meterOverride,
    ...entry
  }: ArrangementEntryConfig,
  song: Pick<ArrangementConfig, "backingNotesPattern" | "key" | "meter">,
  section: ArrangementSectionConfig,
  replaced?: ArrangementSectionConfig,
): ArrangementEntryConfig {
  const { looper, meter } = section.backingBand;
  let pattern = backingNotesPatternOverride;
  let key = keyOverride;
  let ownMeter = meterOverride;
  if (section.key !== replaced?.key) {
    key = section.key === song.key ? undefined : section.key;
  }
  if (!barMetersAreEqual(meter, replaced?.backingBand.meter)) {
    ownMeter = barMetersAreEqual(meter, song.meter) ? undefined : meter;
  }
  if (looper.pattern !== replaced?.backingBand.looper.pattern) {
    pattern =
      looper.pattern === song.backingNotesPattern ? undefined : looper.pattern;
  }
  return {
    ...entry,
    ...(pattern ? { backingNotesPatternOverride: pattern } : {}),
    ...(key ? { keyOverride: key } : {}),
    ...(ownMeter ? { meterOverride: ownMeter } : {}),
  };
}

function replaceSections(
  arrangement: ArrangementConfig,
  /** Writes a Section again, or leaves it as it is. */
  recapture: (
    section: ArrangementSectionConfig,
    isOnlySection: boolean,
  ) => ArrangementSectionConfig | undefined,
): Pick<
  ArrangementConfig,
  "backingNotesPattern" | "entries" | "key" | "meter" | "sections"
> {
  const replacedById = new Map(
    arrangement.sections.map((section) => [section.id, section]),
  );
  // A song of one Section still takes what it can from it.
  const isOnlySection = arrangement.sections.length === 1;
  const sections = arrangement.sections.map((section) => {
    const replacement = recapture(section, isOnlySection);
    return replacement ? keepOwnName(section, replacement) : section;
  });
  const sectionById = new Map(sections.map((section) => [section.id, section]));

  let { backingNotesPattern, key, meter } = arrangement;
  const only = isOnlySection ? sections[0] : undefined;
  if (only) {
    const replaced = replacedById.get(only.id)!;
    if (only.key !== replaced.key) key = only.key;
    if (!barMetersAreEqual(only.backingBand.meter, replaced.backingBand.meter))
      meter = only.backingBand.meter;
    const { pattern } = only.backingBand.looper;
    if (pattern !== replaced.backingBand.looper.pattern)
      backingNotesPattern = pattern;
  }

  return {
    entries: arrangement.entries.map((entry) =>
      fitEntryToSong(
        entry,
        { backingNotesPattern, key, meter },
        sectionById.get(entry.sectionId)!,
        replacedById.get(entry.sectionId),
      ),
    ),
    backingNotesPattern,
    key,
    meter,
    sections,
  };
}

function replaceSectionSessions(
  arrangement: ArrangementConfig,
  sessionBySectionId: ReadonlyMap<string, SessionConfig>,
) {
  return replaceSections(arrangement, (section, isOnlySection) => {
    const session = sessionBySectionId.get(section.id);
    if (!session) return undefined;
    const looseKey = isOnlySection
      ? getOpeningKey(session.parts)
      : section.source?.sessionId === session.id
        ? section.key
        : arrangement.key;
    return captureSection(session, looseKey, section.id);
  });
}

function touchArrangement(
  arrangement: ArrangementConfig,
  patch: Partial<ArrangementConfig>,
): ArrangementConfig {
  return { ...arrangement, ...patch, lastModified: now() };
}

export function createArrangementActions(
  set: AppStoreSet,
  get: AppStoreGet,
): ArrangementActions {
  return {
    addArrangement: (settings) => {
      const state = get();
      const id = createEntityId("arrangement");
      const arrangement: ArrangementConfig = {
        id,
        name: createUniqueArrangementName(
          settings?.name ?? DEFAULT_ARRANGEMENT_NAME,
          Object.values(state.arrangements).map(({ name }) => name),
        ),
        lastModified: now(),
        ...DEFAULT_SONG_PLAYBACK,
        tempoBpm: 80,
        playbackMode: "once",
        ending: {},
        sections: [],
        entries: [],
      };
      set((current) => ({
        activeWorkspace: { kind: "arrangement", id },
        activeSessionId: null,
        arrangements: { ...current.arrangements, [id]: arrangement },
      }));
      return id;
    },
    cloneArrangement: (arrangementId) => {
      const state = get();
      const source = state.arrangements[arrangementId];
      if (!source) return undefined;

      const id = createEntityId("arrangement");
      const sectionIds = new Map(
        source.sections.map((section) => [
          section.id,
          createEntityId("section"),
        ]),
      );
      const arrangement: ArrangementConfig = {
        ...copySerializable(source),
        id,
        name: createUniqueArrangementName(
          createEntityCopyName(source.name),
          Object.values(state.arrangements).map(({ name }) => name),
        ),
        lastModified: now(),
        sections: source.sections.map((section) => ({
          ...copySerializable(section),
          id: sectionIds.get(section.id)!,
          parts: cloneMusicPartGraph(section.parts),
        })),
        entries: source.entries.map((entry) => ({
          ...entry,
          id: createEntityId("entry"),
          sectionId: sectionIds.get(entry.sectionId)!,
        })),
      };
      set((current) => ({
        activeWorkspace: { kind: "arrangement", id },
        activeSessionId: null,
        arrangements: { ...current.arrangements, [id]: arrangement },
      }));
      return id;
    },
    removeArrangement: (arrangementId) => {
      if (!get().arrangements[arrangementId]) return;
      set((state) => {
        const arrangements = { ...state.arrangements };
        delete arrangements[arrangementId];
        if (
          state.activeWorkspace?.kind !== "arrangement" ||
          state.activeWorkspace.id !== arrangementId
        ) {
          return { arrangements };
        }
        const sessionId = Object.keys(state.sessions)[0];
        const nextArrangementId = Object.keys(arrangements)[0];
        const activeWorkspace = sessionId
          ? ({ kind: "session", id: sessionId } as const)
          : nextArrangementId
            ? ({ kind: "arrangement", id: nextArrangementId } as const)
            : null;
        return {
          activeWorkspace,
          activeSessionId:
            activeWorkspace?.kind === "session" ? sessionId! : null,
          arrangements,
        };
      });
    },
    renameArrangement: (arrangementId, name) => {
      const trimmed = name.trim();
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      if (
        !arrangement ||
        !trimmed ||
        trimmed === arrangement.name ||
        Object.values(state.arrangements).some(
          (candidate) =>
            candidate.id !== arrangementId &&
            normalizeEntityNameForComparison(candidate.name) ===
              normalizeEntityNameForComparison(trimmed),
        )
      ) {
        return;
      }
      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(arrangement, { name: trimmed }),
        },
      }));
    },
    setArrangementTempoBpm: (arrangementId, tempoBpm) => {
      const arrangement = get().arrangements[arrangementId];
      if (
        !arrangement ||
        !Number.isInteger(tempoBpm) ||
        tempoBpm < 30 ||
        tempoBpm > 300 ||
        arrangement.tempoBpm === tempoBpm
      )
        return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, { tempoBpm }),
        },
      }));
    },
    setArrangementKey: (arrangementId, value) => {
      const arrangement = get().arrangements[arrangementId];
      const key = normalizeOptionalRootNote(value);
      if (!arrangement || !key || arrangement.key === key) return;

      // The whole song moves together, key changes and chosen Ending included.
      const { ending } = arrangement;
      const move = (
        note: RootNote,
        entry: ArrangementEntryConfig | undefined,
      ) =>
        transposeKey(
          note,
          arrangement.key,
          key,
          arrangement.sections.find(({ id }) => id === entry?.sectionId)
            ?.parts ?? [],
        );
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries: arrangement.entries.map((entry) =>
              entry.keyOverride
                ? { ...entry, keyOverride: move(entry.keyOverride, entry) }
                : entry,
            ),
            ...(ending?.rootNote
              ? {
                  ending: {
                    ...ending,
                    rootNote: move(ending.rootNote, arrangement.entries.at(-1)),
                  },
                }
              : {}),
            key,
          }),
        },
      }));
    },
    setArrangementMeter: (arrangementId, value) => {
      const arrangement = get().arrangements[arrangementId];
      const meter = normalizeBarMeter(value);
      if (!arrangement || !meter || barMetersAreEqual(arrangement.meter, meter))
        return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, { meter }),
        },
      }));
    },
    setArrangementRhythm: (arrangementId, value) => {
      const arrangement = get().arrangements[arrangementId];
      const rhythm = normalizeBandRhythm(value);
      if (
        !arrangement ||
        JSON.stringify(arrangement.rhythm) === JSON.stringify(rhythm)
      )
        return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, { rhythm }),
        },
      }));
    },
    setArrangementBackingNotesPattern: (arrangementId, value) => {
      const arrangement = get().arrangements[arrangementId];
      const backingNotesPattern = normalizeBackingNotesPattern(value);
      if (
        !arrangement ||
        !backingNotesPattern ||
        arrangement.backingNotesPattern === backingNotesPattern
      )
        return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            backingNotesPattern,
          }),
        },
      }));
    },
    setArrangementPlaybackMode: (arrangementId, playbackMode) => {
      const arrangement = get().arrangements[arrangementId];
      if (
        !arrangement ||
        (playbackMode !== "once" && playbackMode !== "loop") ||
        arrangement.playbackMode === playbackMode
      )
        return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, { playbackMode }),
        },
      }));
    },
    setArrangementEnding: (arrangementId, value) => {
      const arrangement = get().arrangements[arrangementId];
      if (!arrangement) return;

      const ending: ArrangementEndingConfig | undefined =
        normalizeArrangementEndingConfig(value);
      if (JSON.stringify(arrangement.ending) === JSON.stringify(ending)) return;

      let nextArrangement: ArrangementConfig;
      if (ending) {
        nextArrangement = touchArrangement(arrangement, { ending });
      } else {
        const { ending: _removed, ...withoutEnding } = arrangement;
        nextArrangement = { ...withoutEnding, lastModified: now() };
      }
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: nextArrangement,
        },
      }));
    },
    addArrangementSectionFromSession: (arrangementId, sessionId) => {
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      const session = state.sessions[sessionId];
      if (!arrangement || !session || session.parts.length === 0) {
        return undefined;
      }
      const firstCapture = arrangement.entries.length === 0;
      const { looper, meter, rhythm } = normalizeSessionBackingBandConfig(
        session.backingBand,
      );
      const song = firstCapture
        ? {
            backingNotesPattern: looper.pattern,
            key: getOpeningKey(session.parts),
            meter,
            rhythm,
            tempoBpm: session.tempoBpm ?? 80,
          }
        : {
            backingNotesPattern: arrangement.backingNotesPattern,
            key: arrangement.key,
            meter: arrangement.meter,
          };
      const section = captureSection(session, song.key);
      const entryId = createEntityId("entry");
      const entry = fitEntryToSong(
        { id: entryId, sectionId: section.id, playCount: 1 },
        song,
        section,
      );
      const sections = [...arrangement.sections, section];
      const entries = [...arrangement.entries, entry];
      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            ...song,
            sections,
            entries,
          }),
        },
      }));
      return { sectionId: section.id, entryId };
    },
    addArrangementSectionFromProgression: (
      arrangementId,
      selection,
      firstKey,
    ) => {
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      if (!arrangement) return undefined;

      const { entries, sections } = arrangement;
      const isFirst = entries.length === 0;
      const key = (isFirst ? firstKey : undefined) ?? arrangement.key;
      const section = captureProgression({
        // The band sounds the way it does when the song starts.
        band: normalizeSessionBackingBandConfig(
          sections.find(({ id }) => id === entries[0]?.sectionId)?.backingBand,
        ),
        customProgressions: state.dojoSettings.customChordProgressions,
        key,
        leadsSong: isFirst,
        selection,
        song: arrangement,
      });
      if (!section) return undefined;

      const song = {
        backingNotesPattern: arrangement.backingNotesPattern,
        key,
        meter: isFirst ? section.backingBand.meter : arrangement.meter,
      };
      const entryId = createEntityId("entry");
      const entry = fitEntryToSong(
        { id: entryId, sectionId: section.id, playCount: 1 },
        song,
        section,
      );
      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            ...song,
            sections: [...sections, section],
            entries: [...entries, entry],
          }),
        },
      }));
      return { sectionId: section.id, entryId };
    },
    replaceArrangementSectionProgression: (
      arrangementId,
      sectionId,
      selection,
    ) => {
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      const section = arrangement?.sections.find(({ id }) => id === sectionId);
      if (!arrangement || !section) return false;

      const replacement = captureProgression({
        band: section.backingBand,
        customProgressions: state.dojoSettings.customChordProgressions,
        id: section.id,
        key: section.key,
        leadsSong: arrangement.sections.length === 1,
        selection,
        song: arrangement,
      });
      if (!replacement) return false;

      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(
            arrangement,
            replaceSections(arrangement, ({ id }) =>
              id === sectionId ? replacement : undefined,
            ),
          ),
        },
      }));
      return true;
    },
    renameArrangementEntry: (arrangementId, entryId, value) => {
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      const entry = arrangement?.entries.find(({ id }) => id === entryId);
      const saved = arrangement?.sections.find(
        ({ id }) => id === entry?.sectionId,
      );
      const name = value.trim();
      if (!arrangement || !entry || !saved || !name) return;

      const followsSession =
        name === getArrangementSectionSession(saved, state.sessions)?.name;
      if (followsSession ? !saved.name : saved.name === name) return;

      const isShared = arrangement.entries.some(
        ({ id, sectionId }) => id !== entryId && sectionId === saved.id,
      );
      const { name: _replaced, ...section } = isShared
        ? copySection(saved)
        : saved;
      const renamed = followsSession ? section : { ...section, name };
      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(
            arrangement,
            isShared
              ? {
                  entries: arrangement.entries.map((candidate) =>
                    candidate.id === entryId
                      ? { ...candidate, sectionId: renamed.id }
                      : candidate,
                  ),
                  sections: [...arrangement.sections, renamed],
                }
              : {
                  sections: arrangement.sections.map((candidate) =>
                    candidate.id === saved.id ? renamed : candidate,
                  ),
                },
          ),
        },
      }));
    },
    appendArrangementSectionEntry: (arrangementId, sectionId) => {
      const arrangement = get().arrangements[arrangementId];
      if (
        !arrangement ||
        !arrangement.sections.some(({ id }) => id === sectionId)
      )
        return undefined;
      const entryId = createEntityId("entry");
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries: [
              ...arrangement.entries,
              { id: entryId, sectionId, playCount: 1 },
            ],
          }),
        },
      }));
      return entryId;
    },
    replaceArrangementSectionFromSession: (
      arrangementId,
      sectionId,
      sessionId,
    ) => {
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      const session = state.sessions[sessionId];
      const section = arrangement?.sections.find(({ id }) => id === sectionId);
      if (!arrangement || !section || !session || session.parts.length === 0) {
        return false;
      }
      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(
            arrangement,
            replaceSectionSessions(
              arrangement,
              new Map([[sectionId, session]]),
            ),
          ),
        },
      }));
      return true;
    },
    updateChangedArrangementSections: (arrangementId) => {
      const state = get();
      const arrangement = state.arrangements[arrangementId];
      if (!arrangement) return 0;

      const sections = getUpdateableArrangementSections(
        arrangement.sections,
        state.sessions,
      );
      if (sections.length === 0) return 0;

      const sessionBySectionId = new Map(
        sections.map((section) => [
          section.id,
          getArrangementSectionSession(section, state.sessions)!,
        ]),
      );
      set((current) => ({
        arrangements: {
          ...current.arrangements,
          [arrangementId]: touchArrangement(
            arrangement,
            replaceSectionSessions(arrangement, sessionBySectionId),
          ),
        },
      }));

      return sections.length;
    },
    moveArrangementEntry: (arrangementId, entryId, direction) => {
      const arrangement = get().arrangements[arrangementId];
      if (!arrangement) return;
      const index = arrangement.entries.findIndex(({ id }) => id === entryId);
      const target = direction === "earlier" ? index - 1 : index + 1;
      if (index < 0 || target < 0 || target >= arrangement.entries.length)
        return;
      const entries = [...arrangement.entries];
      [entries[index], entries[target]] = [entries[target]!, entries[index]!];
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, { entries }),
        },
      }));
    },
    moveArrangementEntryToIndex: (arrangementId, entryId, targetIndex) => {
      const arrangement = get().arrangements[arrangementId];
      if (!arrangement) return;
      const index = arrangement.entries.findIndex(({ id }) => id === entryId);
      if (
        index < 0 ||
        !Number.isInteger(targetIndex) ||
        targetIndex < 0 ||
        targetIndex >= arrangement.entries.length ||
        targetIndex === index
      )
        return;
      const entries = [...arrangement.entries];
      const [entry] = entries.splice(index, 1);
      entries.splice(targetIndex, 0, entry!);
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, { entries }),
        },
      }));
    },
    cloneArrangementEntry: (arrangementId, entryId) => {
      const arrangement = get().arrangements[arrangementId];
      const index = arrangement?.entries.findIndex(({ id }) => id === entryId);
      if (!arrangement || index === undefined || index < 0) return undefined;
      const sourceEntry = arrangement.entries[index]!;
      const sourceSection = arrangement.sections.find(
        ({ id }) => id === sourceEntry.sectionId,
      );
      if (!sourceSection) return undefined;

      const id = createEntityId("entry");
      const section = copySection(sourceSection);
      const entries = [...arrangement.entries];
      entries.splice(index + 1, 0, {
        ...sourceEntry,
        id,
        sectionId: section.id,
      });
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries,
            sections: [...arrangement.sections, section],
          }),
        },
      }));
      return id;
    },
    setArrangementEntryPlayCount: (arrangementId, entryId, playCount) => {
      const arrangement = get().arrangements[arrangementId];
      const entry = arrangement?.entries.find(({ id }) => id === entryId);
      if (
        !arrangement ||
        !entry ||
        !Number.isInteger(playCount) ||
        playCount < MIN_ARRANGEMENT_ENTRY_PLAY_COUNT ||
        playCount > MAX_ARRANGEMENT_ENTRY_PLAY_COUNT ||
        entry.playCount === playCount
      )
        return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries: arrangement.entries.map((candidate) =>
              candidate.id === entryId
                ? { ...candidate, playCount }
                : candidate,
            ),
          }),
        },
      }));
    },
    setArrangementEntryTempoOverrideBpm: (arrangementId, entryId, tempoBpm) => {
      const arrangement = get().arrangements[arrangementId];
      const entry = arrangement?.entries.find(({ id }) => id === entryId);
      if (
        !arrangement ||
        !entry ||
        (tempoBpm !== undefined &&
          (!Number.isInteger(tempoBpm) || tempoBpm < 30 || tempoBpm > 300)) ||
        entry.tempoOverrideBpm === tempoBpm
      ) {
        return;
      }
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries: arrangement.entries.map((candidate) => {
              if (candidate.id !== entryId) return candidate;
              if (tempoBpm === undefined) {
                const { tempoOverrideBpm: _removed, ...inheritedEntry } =
                  candidate;
                return inheritedEntry;
              }
              return { ...candidate, tempoOverrideBpm: tempoBpm };
            }),
          }),
        },
      }));
    },
    setArrangementEntryPlayback: (arrangementId, entryId, change) => {
      const arrangement = get().arrangements[arrangementId];
      if (!arrangement?.entries.some(({ id }) => id === entryId)) return;
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries: arrangement.entries.map((entry) => {
              if (entry.id !== entryId) return entry;
              const {
                backingNotesPatternOverride,
                keyOverride,
                meterOverride,
                rhythmOverride,
                ...rest
              } = { ...entry, ...change };
              return {
                ...rest,
                ...(backingNotesPatternOverride
                  ? { backingNotesPatternOverride }
                  : {}),
                ...(keyOverride ? { keyOverride } : {}),
                ...(meterOverride ? { meterOverride } : {}),
                ...(rhythmOverride ? { rhythmOverride } : {}),
              };
            }),
          }),
        },
      }));
    },
    removeArrangementEntry: (arrangementId, entryId) => {
      const arrangement = get().arrangements[arrangementId];
      if (!arrangement?.entries.some(({ id }) => id === entryId)) return;
      const entries = arrangement.entries.filter(({ id }) => id !== entryId);
      const sectionIds = new Set(entries.map(({ sectionId }) => sectionId));
      set((state) => ({
        arrangements: {
          ...state.arrangements,
          [arrangementId]: touchArrangement(arrangement, {
            entries,
            sections: arrangement.sections.filter(({ id }) =>
              sectionIds.has(id),
            ),
          }),
        },
      }));
    },
  };
}
