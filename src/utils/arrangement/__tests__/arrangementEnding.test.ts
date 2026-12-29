import { describe, expect, it } from "vitest";
import { type ArrangementConfig } from "@/types/arrangement";
import {
  getArrangementEndingVoice,
  normalizeArrangementEndingConfig,
  releaseCopiedArrangementEnding,
  resolveArrangementEnding,
} from "@/utils/arrangement/arrangementEnding";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { DEFAULT_SONG_PLAYBACK } from "@/utils/arrangement/arrangementPlayback";

describe("getArrangementEndingVoice", () => {
  it("plays the song's key in the first Section's backing-note voice", () => {
    const arrangement: ArrangementConfig = {
      id: "arrangement",
      name: "Song",
      lastModified: "2026-08-16T00:00:00.000Z",
      tempoBpm: 120,
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      entries: [{ id: "entry", sectionId: "section", playCount: 1 }],
      sections: [
        {
          id: "section",
          backingBand: createDefaultSessionBackingBandConfig(),
          key: "C",
          parts: [
            {
              authoredProgression: {
                kind: "chord-progression",
                noteCollectionKey: "dominant7",
                progressionInstanceId: "cadence",
                romanSymbol: "V7",
                rootNote: "G",
                source: {
                  kind: "built-in",
                  progressionKey: "authenticCadence",
                },
                tonalCenter: "C",
              },
              band: {
                backingNotes: { mode: "module", moduleId: "looper" },
                rhythm: { mode: "session" },
              },
              id: "part",
              modules: [
                {
                  audioPresetId: "piano",
                  id: "looper",
                  octaveOffset: 1,
                  type: "exercise-looper",
                },
              ],
              noteCollectionKey: "dominant7",
              rootNote: "G",
            },
          ],
          source: {
            capturedAt: "2026-08-16T00:00:00.000Z",
            sessionId: "session",
            sessionLastModified: "2026-08-16T00:00:00.000Z",
            sessionName: "Cadence",
            sessionTempoBpm: 120,
          },
        },
      ],
    };

    expect(getArrangementEndingVoice(arrangement)).toEqual({
      audioPresetId: "piano",
      octaveOffset: 1,
      rootNote: "C",
    });
  });

  it("falls back to the app's simple band-ending defaults", () => {
    const arrangement = {
      id: "empty",
      name: "Empty",
      lastModified: "2026-08-16T00:00:00.000Z",
      tempoBpm: 80,
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      entries: [],
      sections: [],
    } satisfies ArrangementConfig;

    expect(getArrangementEndingVoice(arrangement)).toEqual({
      audioPresetId: "acoustic-bass",
      octaveOffset: -1,
      rootNote: "C",
    });
  });
});

function createSong(rootNote: "C" | "D"): ArrangementConfig {
  return {
    ending: {},
    entries: [{ id: "entry", playCount: 1, sectionId: "section" }],
    id: "song",
    lastModified: "2026-08-16T00:00:00.000Z",
    name: "Song",
    ...DEFAULT_SONG_PLAYBACK,
    key: rootNote,
    playbackMode: "once",
    sections: [
      {
        backingBand: createDefaultSessionBackingBandConfig(),
        key: "C",
        id: "section",
        parts: [
          { id: "part", modules: [], noteCollectionKey: "major", rootNote },
        ],
        source: {
          capturedAt: "2026-08-16T00:00:00.000Z",
          sessionId: "session",
          sessionLastModified: "2026-08-16T00:00:00.000Z",
          sessionName: "Verse",
          sessionTempoBpm: 120,
        },
      },
    ],
    tempoBpm: 120,
  };
}

describe("resolveArrangementEnding", () => {
  it("follows the song when its key changes, unless a note was chosen", () => {
    expect(resolveArrangementEnding(createSong("C"))?.rootNote).toBe("C");
    expect(resolveArrangementEnding(createSong("D"))?.rootNote).toBe("D");
    expect(
      resolveArrangementEnding({
        ...createSong("D"),
        ending: { rootNote: "G" },
      }),
    ).toEqual({
      audioPresetId: "acoustic-bass",
      lengthSeconds: 5,
      octaveOffset: -1,
      rootNote: "G",
    });
    expect(
      resolveArrangementEnding({ ...createSong("D"), ending: undefined }),
    ).toBeUndefined();
  });
});

describe("releaseCopiedArrangementEnding", () => {
  const copied = {
    audioPresetId: "acoustic-bass",
    octaveOffset: -1,
    rootNote: "C",
  } as const;

  it("lets an Ending saved as a copy of the song follow it again", () => {
    expect(releaseCopiedArrangementEnding(copied, createSong("C"))).toEqual({});
  });

  it("keeps values that differ, and anything saved as a choice", () => {
    expect(releaseCopiedArrangementEnding(copied, createSong("D"))).toEqual({
      rootNote: "C",
    });
    expect(
      releaseCopiedArrangementEnding({ rootNote: "C" }, createSong("C")),
    ).toEqual({ rootNote: "C" });
  });
});

describe("normalizeArrangementEndingConfig", () => {
  it("keeps whole-second lengths in range and drops the rest", () => {
    expect(normalizeArrangementEndingConfig({ lengthSeconds: 8 })).toEqual({
      lengthSeconds: 8,
    });
    for (const lengthSeconds of [1, 21, 4.5, "5"]) {
      expect(normalizeArrangementEndingConfig({ lengthSeconds })).toEqual({});
    }
  });
});
