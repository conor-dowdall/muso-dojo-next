import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/stores/appStore";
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
