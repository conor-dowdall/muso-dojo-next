import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/stores/appStore";
import { resolvePartBackingBand } from "@/utils/music-part/resolvePartBackingBand";
import { createDefaultMusicPartConfig } from "@/utils/session/createSessionEntities";
import { getUpdateableArrangementSections } from "@/utils/arrangement/arrangementSectionSource";

const waltz = { beats: 3, beatUnit: 4 } as const;

describe("setPartBarMeter", () => {
  let sessionId = "";
  const getParts = () => useAppStore.getState().sessions[sessionId]!.parts;

  beforeEach(() => {
    useAppStore.getState().clearDojo();
    sessionId = useAppStore.getState().addSession();
    useAppStore
      .getState()
      .addParts(sessionId, [
        createDefaultMusicPartConfig(),
        createDefaultMusicPartConfig({ durationInBars: 0.5 }),
        createDefaultMusicPartConfig({ durationInBars: 0.5 }),
      ]);
  });

  it("sets and clears the whole bar, leaving other bars alone", () => {
    const { setPartBarMeter } = useAppStore.getState();

    setPartBarMeter(sessionId, getParts()[2]!.id, waltz);
    expect(getParts().map(({ barMeter }) => barMeter)).toEqual([
      undefined,
      waltz,
      waltz,
    ]);

    setPartBarMeter(sessionId, getParts()[1]!.id, undefined);
    expect(getParts().some((part) => "barMeter" in part)).toBe(false);
  });

  it("lets one thing at a time set a Part's length", () => {
    const store = useAppStore.getState();
    const partId = getParts()[0]!.id;
    store.addPartModules(sessionId, partId, [{ type: "rhythm" }]);
    const moduleId = getParts()[0]!.modules.at(-1)!.id;
    const getLength = () => {
      const { durationBeats, lengthLeader, meterReadout } =
        resolvePartBackingBand(getParts()[0]!);
      return [lengthLeader, durationBeats, meterReadout.title];
    };

    // New drums start at the length the Part already had.
    expect(getLength()).toEqual(["session", 4, "4/4"]);
    store.setRhythmLength(sessionId, partId, moduleId, { beats: 5 });
    expect(getLength()).toEqual(["rhythm", 5, "5/4"]);
    store.setRhythmLength(sessionId, partId, moduleId, { beats: 9 });
    expect(getLength()).toEqual(["rhythm", 5, "5/4"]);
    store.setPartLengthLeader(sessionId, partId, "part");
    expect(getLength()).toEqual(["part", 4, "4/4"]);
    store.setPartBarMeter(sessionId, partId, waltz);
    store.setPartLengthLeader(sessionId, partId, "rhythm");
    expect(getLength()).toEqual(["rhythm", 3, "3/4"]);
    store.setPartLengthLeader(sessionId, partId, "session");
    expect(getLength()).toEqual(["session", 4, "4/4"]);
    expect(getParts()[0]).not.toHaveProperty("barMeter");
  });

  it("keeps the note value a drum module counts, and drops it with its beats", () => {
    const store = useAppStore.getState();
    const partId = getParts()[0]!.id;
    store.addPartModules(sessionId, partId, [
      { type: "exercise-looper" },
      { type: "rhythm" },
    ]);
    const moduleId = getParts()[0]!.modules.at(-1)!.id;
    const getLength = () => {
      const { durationBeats, lengthLeader, meterReadout } =
        resolvePartBackingBand(getParts()[0]!);
      return [lengthLeader, durationBeats, meterReadout.title];
    };

    store.setRhythmLength(sessionId, partId, moduleId, {
      beatEighths: 1,
      beats: 9,
    });
    expect(getLength()).toEqual(["rhythm", 4.5, "9/8"]);
    store.setPartLengthLeader(sessionId, partId, "looper");
    store.setPartLengthLeader(sessionId, partId, "rhythm");
    expect(getLength()).toEqual(["rhythm", 4.5, "9/8"]);

    store.setPartLengthLeader(sessionId, partId, "session");
    expect(getLength()).toEqual(["session", 4, "4/4"]);
    expect(getParts()[0]!.modules.at(-1)).not.toHaveProperty("beatEighths");

    // A quarter-note beat in an eighth-note bar has to say so.
    store.setPartBarMeter(sessionId, partId, { beats: 7, beatUnit: 8 });
    store.setPartLengthLeader(sessionId, partId, "rhythm");
    expect(getLength()).toEqual(["rhythm", 3.5, "7/8"]);
    store.setRhythmLength(sessionId, partId, moduleId, {
      beatEighths: 2,
      beats: 3,
    });
    expect(getLength()).toEqual(["rhythm", 3, "3/4"]);
  });

  it("gives the length back when a Looper stops setting it", () => {
    const store = useAppStore.getState();
    const partId = getParts()[0]!.id;
    store.addPartModules(sessionId, partId, [
      { type: "exercise-looper" },
      { settings: { beats: 3 }, type: "rhythm" },
    ]);
    const looperId = getParts()[0]!.modules.find(
      ({ type }) => type === "exercise-looper",
    )!.id;
    const getLeader = () => resolvePartBackingBand(getParts()[0]!).lengthLeader;

    expect(getLeader()).toBe("rhythm");
    store.setPartLengthLeader(sessionId, partId, "looper");
    expect(getLeader()).toBe("looper");
    store.setExerciseLooperSetsPartLength(sessionId, partId, looperId, false);
    expect(getLeader()).toBe("rhythm");
    store.setPartLengthLeader(sessionId, partId, "looper");
    store.setPartLengthLeader(sessionId, partId, "session");
    expect(getLeader()).toBe("session");
  });

  it("keeps a chord that shares a bar the length of its share", () => {
    const store = useAppStore.getState();
    const partId = getParts()[1]!.id;
    store.addPartModules(sessionId, partId, [
      { settings: { beats: 5 }, type: "rhythm" },
    ]);

    expect(resolvePartBackingBand(getParts()[1]!)).toMatchObject({
      durationBeats: 2,
      fillsBar: false,
      lengthLeader: "session",
    });
  });

  it("copies into Arrangements and marks Sections as changed", () => {
    const store = useAppStore.getState();
    const arrangementId = store.addArrangement();
    const getSections = () =>
      useAppStore.getState().arrangements[arrangementId]!.sections;

    store.addArrangementSectionFromSession(arrangementId, sessionId);
    store.setPartBarMeter(sessionId, getParts()[0]!.id, waltz);
    expect(
      getUpdateableArrangementSections(
        getSections(),
        useAppStore.getState().sessions,
      ),
    ).toHaveLength(1);

    store.updateChangedArrangementSections(arrangementId);
    expect(getSections()[0]!.parts[0]!.barMeter).toEqual(waltz);
  });
});
