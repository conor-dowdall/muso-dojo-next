import { describe, expect, it } from "vitest";
import { createArrangementPlaybackRequest } from "@/audio";
import { type RootNote } from "@musodojo/music-theory-data";
import { resolveArrangementEntrySection } from "@/utils/arrangement/arrangementPlayback";
import { getArrangementSectionSourceStatus } from "@/utils/arrangement/arrangementSectionSource";
import { type MusicPartConfig } from "@/types/session";
import { createChordProgressionParts } from "@/utils/music-part/createChordProgressionParts";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { createTestStore, sessionId } from "./appStoreTestUtils";

const waltz = { beats: 3, beatUnit: 4 } as const;

const listChords = (parts: readonly MusicPartConfig[]) => [
  ...new Set(parts.map(({ rootNote }) => rootNote)),
];

/** A store whose Session can be rewritten and added as often as needed. */
function createSong() {
  const store = createTestStore();
  const arrangementId = store.getState().addArrangement();
  const getSong = () => store.getState().arrangements[arrangementId]!;
  const write = (rootNote: RootNote) =>
    store.setState((state) => ({
      sessions: {
        ...state.sessions,
        [sessionId]: {
          ...state.sessions[sessionId]!,
          parts: createChordProgressionParts({
            chordListMode: "full-song-order",
            moduleRequests: [],
            progressionKey: "authenticCadence",
            rootNote,
          }),
        },
      },
    }));
  const setBand = (
    change: Partial<ReturnType<typeof getSessionBackingBandConfig>>,
  ) =>
    store.getState().setSessionBackingBand(sessionId, {
      ...getSessionBackingBandConfig(
        store.getState().sessions[sessionId]!.backingBand,
      ),
      ...change,
    });
  const add = () =>
    store.getState().addArrangementSectionFromSession(arrangementId, sessionId)!
      .entryId;
  const getChords = (entryId: string) => {
    const song = getSong();
    const entry = song.entries.find(({ id }) => id === entryId)!;
    return listChords(resolveArrangementEntrySection(song, entry)!.parts);
  };

  return {
    actions: store.getState(),
    add,
    arrangementId,
    getChords,
    getEntry: (entryId: string) =>
      getSong().entries.find(({ id }) => id === entryId)!,
    getSong,
    getSession: () => store.getState().sessions[sessionId]!,
    setBand,
    write,
  };
}

describe("Arrangement key, time signature and rhythm", () => {
  it("come from the first Session, and Sections follow them", () => {
    const { add, getEntry, getSong, setBand, write } = createSong();
    write("G");
    setBand({ meter: waltz });
    add();
    expect(getSong()).toMatchObject({ key: "G", meter: waltz });

    // What was written stays as written; how it is played follows the song.
    write("A");
    setBand({
      meter: { beats: 4, beatUnit: 4 },
      rhythm: { ...getSong().rhythm, mode: "off" },
    });
    const entry = getEntry(add());
    expect(entry).toMatchObject({
      keyOverride: "A",
      meterOverride: { beats: 4, beatUnit: 4 },
    });
    expect(entry).not.toHaveProperty("rhythmOverride");
  });

  it("moves the whole song to a new key, key changes and Ending included", () => {
    const { actions, add, arrangementId, getChords, getEntry, getSong, write } =
      createSong();
    write("G");
    const verse = add();
    write("A");
    const lift = add();
    actions.setArrangementEnding(arrangementId, { rootNote: "A" });
    expect(getChords(verse)).toEqual(["D", "G"]);

    actions.setArrangementKey(arrangementId, "B");

    expect(getChords(verse)).toEqual(["F♯", "B"]);
    // A tone above B, written the simpler way.
    expect(getEntry(lift).keyOverride).toBe("D♭");
    expect(getChords(lift)).toEqual(["A♭", "D♭"]);
    expect(getSong().ending).toEqual({ rootNote: "D♭" });
    // The Sections themselves keep their Session's chords.
    expect(listChords(getSong().sections[0]!.parts)).toEqual(["D", "G"]);
  });

  it("gives a Section its own, and lets it follow the song again", () => {
    const { actions, add, arrangementId, getChords, getEntry, write } =
      createSong();
    write("G");
    const verse = add();
    actions.setArrangementEntryPlayback(arrangementId, verse, {
      keyOverride: "C",
      meterOverride: waltz,
    });
    expect(getChords(verse)).toEqual(["G", "C"]);

    actions.setArrangementEntryPlayback(arrangementId, verse, {
      keyOverride: undefined,
    });
    expect(getChords(verse)).toEqual(["D", "G"]);
    expect(getEntry(verse)).toEqual({
      id: verse,
      meterOverride: waltz,
      playCount: 1,
      sectionId: expect.any(String),
    });
  });

  it("plays each Section in the time signature and rhythm in force", () => {
    const { actions, add, arrangementId, getSong, write } = createSong();
    write("G");
    add();
    const last = add();
    const getSteps = () =>
      createArrangementPlaybackRequest(getSong())!.plan.parts.slice(0, -1);
    const wholeSong = getSteps().reduce(
      (sum, step) => sum + step.durationBeats,
      0,
    );

    actions.setArrangementMeter(arrangementId, waltz);
    actions.setArrangementEntryPlayback(arrangementId, last, {
      rhythmOverride: { ...getSong().rhythm, mode: "off" },
    });

    const steps = getSteps();
    expect(steps.reduce((sum, step) => sum + step.durationBeats, 0)).toBe(
      (wholeSong * 3) / 4,
    );
    expect(steps[0]!.rhythmRequests).toHaveLength(1);
    expect(steps.at(-1)!.rhythmRequests).toHaveLength(0);
  });

  it("keeps a moved song in place when a Session's chords are updated", () => {
    const { actions, add, arrangementId, getEntry, getSong, write } =
      createSong();
    write("G");
    const verse = add();
    add();
    actions.setArrangementKey(arrangementId, "B");
    const update = () =>
      actions.replaceArrangementSectionFromSession(
        arrangementId,
        getEntry(verse).sectionId,
        sessionId,
      );

    update();
    expect(getEntry(verse)).not.toHaveProperty("keyOverride");
    expect(getSong().key).toBe("B");

    // A Session rewritten in another key brings that key with it.
    write("C");
    update();
    expect(getEntry(verse).keyOverride).toBe("C");
  });

  it("does not report a Session as changed for its rhythm alone", () => {
    const { add, getSession, getSong, setBand, write } = createSong();
    write("G");
    add();
    const getStatus = () =>
      getArrangementSectionSourceStatus(getSong().sections[0]!, getSession());

    setBand({ rhythm: { ...getSong().rhythm, mode: "off" } });
    expect(getStatus()).toBe("current");
    setBand({ meter: waltz });
    expect(getStatus()).toBe("changed");
  });

  it("keeps the Backing Notes pattern a Session was given", () => {
    const { actions, add, arrangementId, getEntry, getSong, setBand, write } =
      createSong();
    const { looper } = getSessionBackingBandConfig(undefined);
    const getNoteCounts = () =>
      createArrangementPlaybackRequest(getSong())!
        .plan.parts.slice(0, -1)
        .map(({ exerciseRequests }) => exerciseRequests[0]!.events.length);
    write("G");
    const verse = add();
    setBand({ looper: { ...looper, pattern: "once-per-chord" } });
    const bridge = add();

    expect(getSong().backingNotesPattern).toBe("every-beat");
    expect(getEntry(verse)).not.toHaveProperty("backingNotesPatternOverride");
    expect(getEntry(bridge).backingNotesPatternOverride).toBe("once-per-chord");
    const counts = getNoteCounts();
    const half = counts.length / 2;
    expect(counts.slice(0, half).every((count) => count > 1)).toBe(true);
    expect(counts.slice(half).every((count) => count === 1)).toBe(true);

    // The song's own choice reaches only the Sections that follow it.
    actions.setArrangementBackingNotesPattern(arrangementId, "strong-beats");
    expect(
      getNoteCounts()
        .slice(0, half)
        .every((n) => n === 2),
    ).toBe(true);
    actions.setArrangementEntryPlayback(arrangementId, bridge, {
      backingNotesPatternOverride: undefined,
    });
    expect(getNoteCounts().every((n) => n === 2)).toBe(true);
  });

  it("takes a new Backing Notes pattern when its Session is updated", () => {
    const { actions, add, arrangementId, getEntry, getSong, setBand, write } =
      createSong();
    const { looper } = getSessionBackingBandConfig(undefined);
    write("G");
    const verse = add();
    add();
    setBand({ looper: { ...looper, pattern: "strong-beats" } });
    actions.replaceArrangementSectionFromSession(
      arrangementId,
      getEntry(verse).sectionId,
      sessionId,
    );

    expect(getEntry(verse).backingNotesPatternOverride).toBe("strong-beats");
    expect(getSong().backingNotesPattern).toBe("every-beat");
  });
});
