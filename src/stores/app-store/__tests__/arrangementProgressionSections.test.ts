import {
  chordProgressionDefinitions,
  type ChordProgressionChords,
} from "@musodojo/music-theory-data";
import { describe, expect, it } from "vitest";
import { createArrangementPlaybackRequest } from "@/audio";
import {
  getArrangementSectionTitle,
  summarizeArrangementSources,
} from "@/components/arrangement/arrangementSectionPresentation";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { normalizeArrangementConfig } from "@/utils/arrangement/normalizeArrangementConfig";
import { createTestStore, sessionId } from "./appStoreTestUtils";

const cadence = {
  kind: "built-in",
  progressionKey: "authenticCadence",
} as const;
const cadenceName = chordProgressionDefinitions.authenticCadence.name;
const four = { beats: 4, beatUnit: 4 } as const;
const three = { beats: 3, beatUnit: 4 } as const;
const seven = { beats: 7, beatUnit: 8 } as const;

function createSong() {
  const store = createTestStore();
  const actions = store.getState();
  const id = actions.addArrangement();
  const getSong = () => store.getState().arrangements[id]!;

  return {
    actions,
    add: (
      selection: Parameters<
        typeof actions.addArrangementSectionFromProgression
      >[1],
    ) => actions.addArrangementSectionFromProgression(id, selection)!,
    getEntry: (entryId: string) =>
      getSong().entries.find((entry) => entry.id === entryId)!,
    getSection: (sectionId: string) =>
      getSong().sections.find((section) => section.id === sectionId)!,
    getSong,
    id,
    /** Saves one chord per bar, each bar in its own time signature. */
    save: (name: string, barMeters: readonly RhythmMeter[]) => ({
      kind: "custom" as const,
      progressionId: actions.addCustomChordProgression({
        barMeters,
        barPlacements: barMeters.map(() => "bar" as const),
        name,
        progression: {
          chords: barMeters.map((_, index) => ({
            chordCollectionKey: "major",
            degree: index % 2 ? "4" : "1",
            durationInBars: 1,
          })) as unknown as ChordProgressionChords,
        },
      })!,
    }),
    store,
  };
}

describe("Sections made from a Chord Progression", () => {
  it("start a song in the key chosen, without any Session", () => {
    const { actions, getSong, id, store } = createSong();
    store.setState({ sessions: {} });

    const added = actions.addArrangementSectionFromProgression(
      id,
      cadence,
      "E♭",
    )!;

    expect(getSong()).toMatchObject({ key: "E♭", meter: four, tempoBpm: 80 });
    expect(getSong().entries).toEqual([
      { id: added.entryId, playCount: 1, sectionId: added.sectionId },
    ]);
    const section = getSong().sections[0]!;
    expect(section).toMatchObject({ key: "E♭", name: cadenceName });
    expect(section).not.toHaveProperty("source");
    expect(section.parts.map(({ rootNote }) => rootNote)).toContain("B♭");
    expect(createArrangementPlaybackRequest(getSong())).toBeDefined();
  });

  it("join a song in its key, time signature, rhythm, pattern and sound", () => {
    const { actions, add, getEntry, getSection, getSong, id, store } =
      createSong();
    const band = store.getState().sessions[sessionId]!.backingBand;
    actions.addArrangementSectionFromSession(id, sessionId);
    actions.setArrangementKey(id, "G");
    actions.setArrangementMeter(id, three);
    actions.setArrangementBackingNotesPattern(id, "strong-beats");

    const { entryId, sectionId } = add(cadence);

    expect(getEntry(entryId)).toEqual({ id: entryId, playCount: 1, sectionId });
    expect(getSection(sectionId)).toMatchObject({ key: "G" });
    expect(getSection(sectionId).backingBand).toMatchObject({
      looper: {
        audioPresetId:
          band?.looper.audioPresetId ??
          getSong().sections[0]!.backingBand.looper.audioPresetId,
        pattern: "strong-beats",
      },
      meter: three,
    });
    // Nothing about the song itself changes.
    expect(getSong()).toMatchObject({ key: "G", meter: three });
  });

  it("keep the time signatures they were written in", () => {
    const { add, getEntry, getSection, getSong, save } = createSong();
    add(cadence);
    const getMeters = (sectionId: string) =>
      getSection(sectionId).parts.map(({ barMeter }) => barMeter);

    // Written in another time signature throughout, so the Section has its own.
    const waltz = add(save("Waltz", [three, three, three]));
    expect(getEntry(waltz.entryId).meterOverride).toEqual(three);
    expect(getMeters(waltz.sectionId)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);

    // Some bars are the song's, so only the odd ones say otherwise.
    const bridge = add(save("Bridge", [seven, seven, four]));
    expect(getEntry(bridge.entryId)).not.toHaveProperty("meterOverride");
    expect(getMeters(bridge.sectionId)).toEqual([seven, seven, undefined]);
    expect(getSong().meter).toEqual(four);
  });

  it("lead a new song with the time signature most bars use", () => {
    const { add, getSong, save } = createSong();
    add(save("Bridge", [seven, seven, four]));

    expect(getSong().meter).toEqual(seven);
  });

  it("keep their chords when the progression changes or goes", () => {
    const { actions, add, getSection, save, store } = createSong();
    const saved = save("Verse", [four, four]);
    const { sectionId } = add(saved);
    const before = getSection(sectionId);

    actions.removeCustomChordProgression(saved.progressionId);

    expect(store.getState().dojoSettings.customChordProgressions ?? []).toEqual(
      [],
    );
    expect(getSection(sectionId)).toBe(before);
    expect(add(saved)).toBeUndefined();
  });

  it("change progression in place, keeping what the Section was given", () => {
    const { actions, add, getEntry, getSection, getSong, id, save } =
      createSong();
    add(cadence);
    const { entryId, sectionId } = add(cadence);
    actions.setArrangementEntryPlayCount(id, entryId, 3);
    actions.setArrangementEntryPlayback(id, entryId, { keyOverride: "F" });

    actions.replaceArrangementSectionProgression(
      id,
      sectionId,
      save("Verse", [four, four, four]),
    );
    expect(getSection(sectionId)).toMatchObject({ name: "Verse" });
    expect(getSection(sectionId).parts).toHaveLength(3);
    expect(getEntry(entryId)).toMatchObject({ keyOverride: "F", playCount: 3 });

    // A name of the musician's own outlives the progression.
    actions.renameArrangementEntry(id, entryId, " Last Verse ");
    actions.replaceArrangementSectionProgression(id, sectionId, cadence);
    expect(getSection(sectionId).name).toBe("Last Verse");
    expect(getSong().sections[0]!.name).toBe(cadenceName);
  });

  it("are never out of date", () => {
    const { actions, add, getSong, id, store } = createSong();
    actions.addArrangementSectionFromSession(id, sessionId);
    add(cadence);

    expect(
      summarizeArrangementSources(getSong(), store.getState().sessions),
    ).toMatchObject({
      unavailablePositionCount: 0,
      updateablePositionCount: 0,
    });
  });

  it("swap places with Sections made from a Session", () => {
    const { actions, add, getEntry, getSection, getSong, id, store } =
      createSong();
    add(cadence);
    const { entryId, sectionId } = add(cadence);
    actions.setArrangementEntryPlayCount(id, entryId, 3);
    const getTitle = () =>
      getArrangementSectionTitle(
        getSection(sectionId),
        store.getState().sessions,
      );
    const sessionName = store.getState().sessions[sessionId]!.name;

    // Without a name of its own, it is called what it is made from.
    actions.replaceArrangementSectionFromSession(id, sectionId, sessionId);
    expect(getSection(sectionId).source?.sessionId).toBe(sessionId);
    expect(getTitle()).toBe(sessionName);
    actions.replaceArrangementSectionProgression(id, sectionId, cadence);
    expect(getSection(sectionId)).not.toHaveProperty("source");
    expect(getTitle()).toBe(cadenceName);

    // With one, it keeps it through both, along with its repeats.
    actions.renameArrangementEntry(id, entryId, "Bridge");
    actions.replaceArrangementSectionFromSession(id, sectionId, sessionId);
    expect(getTitle()).toBe("Bridge");
    actions.replaceArrangementSectionProgression(id, sectionId, cadence);
    expect(getTitle()).toBe("Bridge");
    expect(getEntry(entryId).playCount).toBe(3);
    expect(createArrangementPlaybackRequest(getSong())).toBeDefined();
  });
});

describe("Renaming a Section made from a Session", () => {
  it("leaves the Session alone, and can follow it again", () => {
    const { actions, getSection, id, store } = createSong();
    const { entryId, sectionId } = actions.addArrangementSectionFromSession(
      id,
      sessionId,
    )!;
    const getSession = () => store.getState().sessions[sessionId]!;
    const getTitle = () =>
      getArrangementSectionTitle(
        getSection(sectionId),
        store.getState().sessions,
      );
    const session = getSession();

    actions.renameArrangementEntry(id, entryId, "Verse");
    expect(getTitle()).toBe("Verse");
    expect(getSession()).toBe(session);
    actions.renameSession(sessionId, "Riff");
    expect(getTitle()).toBe("Verse");

    actions.renameArrangementEntry(id, entryId, "Riff");
    expect(getSection(sectionId)).not.toHaveProperty("name");
    actions.renameSession(sessionId, "Groove");
    expect(getTitle()).toBe("Groove");
  });

  it("names one position where the Section plays in several", () => {
    const { actions, getEntry, getSection, getSong, id } = createSong();
    const first = actions.addArrangementSectionFromSession(id, sessionId)!;
    const againId = actions.appendArrangementSectionEntry(id, first.sectionId)!;

    actions.renameArrangementEntry(id, againId, "Last Verse");

    expect(getSection(first.sectionId)).not.toHaveProperty("name");
    expect(getSection(getEntry(againId).sectionId).name).toBe("Last Verse");
    const partIds = getSong().sections.flatMap(({ parts }) =>
      parts.map((part) => part.id),
    );
    expect(new Set(partIds).size).toBe(partIds.length);
  });

  it("survive being saved, loaded and copied", () => {
    const { actions, add, getSong, id, store } = createSong();
    const { entryId } = add(cadence);
    actions.renameArrangementEntry(id, entryId, "Verse");
    const fromSession = actions.addArrangementSectionFromSession(
      id,
      sessionId,
    )!;
    actions.renameArrangementEntry(id, fromSession.entryId, "Chorus");

    const saved = JSON.parse(JSON.stringify(getSong()));
    expect(normalizeArrangementConfig(saved)).toEqual(getSong());
    const copyId = actions.cloneArrangement(id)!;
    expect(
      store.getState().arrangements[copyId]!.sections.map(({ name }) => name),
    ).toEqual(["Verse", "Chorus"]);
  });
});
