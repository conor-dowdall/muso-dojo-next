import { expect, test } from "@playwright/test";
import { DEFAULT_SONG_PLAYBACK } from "@/utils/arrangement/arrangementPlayback";
import {
  createKeyboardWorkspaceSnapshot,
  expectWorkspacePersisted,
  seedDojoWorkspace,
} from "./fixtures/dojo";

const arrangementId = "settings-arrangement";

function createSongSnapshot() {
  const snapshot = createKeyboardWorkspaceSnapshot();
  const session = snapshot.sessions["e2e-session"]!;
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: arrangementId, kind: "arrangement" };
  snapshot.arrangements = {
    [arrangementId]: {
      ...DEFAULT_SONG_PLAYBACK,
      entries: ["1", "2"].map((id) => ({
        id: `entry-${id}`,
        playCount: 1,
        sectionId: `section-${id}`,
      })),
      id: arrangementId,
      lastModified: "2026-08-16T10:00:00.000Z",
      name: "Settings Arrangement",
      playbackMode: "once",
      sections: ["1", "2"].map((id) => ({
        backingBand: session.backingBand!,
        id: `section-${id}`,
        key: "C" as const,
        parts: [
          {
            id: `part-${id}`,
            modules: [],
            noteCollectionKey: "major",
            rootNote: "C",
          },
        ],
        source: {
          capturedAt: "2026-08-16T10:00:00.000Z",
          sessionId: session.id,
          sessionLastModified: session.lastModified,
          sessionName: session.name,
          sessionTempoBpm: 80,
        },
      })),
      tempoBpm: 80,
    },
  };
  return snapshot;
}

test("sets the key, time signature and rhythm for the song, then for one Section", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createSongSnapshot());
  await page.goto("/dojo");
  const songSettings = page.getByRole("button", {
    name: /^Settings for Arrangement/,
  });
  const dialog = page.getByRole("dialog");
  const chart = page.getByRole("region", { name: "Browser Session Chart" });

  await expect(songSettings).toHaveText("C4/4Band Chooses");
  await songSettings.click();
  await dialog.getByRole("button", { name: "Key. Current: C" }).click();
  await dialog.getByRole("button", { name: "E♭", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Time Signature. Current: 4/4" })
    .click();
  await dialog.getByRole("button", { name: "3/4", exact: true }).click();
  await dialog.getByRole("button", { name: /^Rhythm\. Current/ }).click();
  await dialog.getByRole("button", { name: "Turn Rhythm off" }).click();
  await page.keyboard.press("Escape");
  await expect(songSettings).toHaveText("E♭3/4No Rhythm");
  await expect(chart).toContainText("3/4");
  await expect(chart).toContainText("E♭");

  // The second Section goes its own way, and its tile says how.
  const secondTile = page.getByRole("button", { name: /^Section 2, / });
  await expect(secondTile).toHaveText("2Browser Session");
  await secondTile.click();
  const sectionSettings = page.getByRole("button", {
    name: /^Settings for Section 2/,
  });
  await sectionSettings.click();
  await dialog
    .getByRole("button", { name: "Key. Current: E♭. Follows Arrangement" })
    .click();
  await dialog.getByRole("button", { name: "F", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(secondTile).toHaveText("2FBrowser Session");
  await expect(chart).toContainText("F");

  // A new song key carries the key change with it.
  await songSettings.click();
  await dialog.getByRole("button", { name: "Key. Current: E♭" }).click();
  await dialog.getByRole("button", { name: "G", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(secondTile).toHaveText("2ABrowser Session");

  await sectionSettings.click();
  await dialog
    .getByRole("button", { name: "Key. Current: A. This Section Only" })
    .click();
  await dialog.getByRole("button", { name: "Follow Arrangement, G" }).click();
  await page.keyboard.press("Escape");
  await expect(secondTile).toHaveText("2Browser Session");
  await expectWorkspacePersisted(page, (snapshot) => {
    const song = snapshot.arrangements[arrangementId]!;
    return (
      song.key === "G" &&
      song.meter.beats === 3 &&
      song.rhythm.mode === "off" &&
      song.entries.every(({ keyOverride }) => keyOverride === undefined)
    );
  });
});

test("chooses when Backing Notes play, for the song and for one Section", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createSongSnapshot());
  await page.goto("/dojo");
  const dialog = page.getByRole("dialog");
  const secondTile = page.getByRole("button", { name: /^Section 2, / });

  await page.getByRole("button", { name: /^Settings for Arrangement/ }).click();
  await dialog
    .getByRole("button", { name: "Backing Notes. Current: Every Beat" })
    .click();
  await dialog.getByRole("button", { name: /^Strong Beats/ }).click();
  await page.keyboard.press("Escape");

  await secondTile.click();
  await page.getByRole("button", { name: /^Settings for Section 2/ }).click();
  await dialog
    .getByRole("button", {
      name: "Backing Notes. Current: Strong Beats. Follows Arrangement",
    })
    .click();
  await dialog.getByRole("button", { name: /^Once per Chord/ }).click();
  await page.keyboard.press("Escape");

  await expect(secondTile).toHaveText("2Backing NotesBrowser Session");
  await expectWorkspacePersisted(page, (snapshot) => {
    const song = snapshot.arrangements[arrangementId]!;
    return (
      song.backingNotesPattern === "strong-beats" &&
      song.entries[0]!.backingNotesPatternOverride === undefined &&
      song.entries[1]!.backingNotesPatternOverride === "once-per-chord"
    );
  });
});

test("chooses when Backing Notes play in a Session and in one Part", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createKeyboardWorkspaceSnapshot());
  await page.goto("/dojo");
  const dialog = page.getByRole("dialog");

  await page
    .getByRole("button", { name: /^Playback options for Session/ })
    .click();
  await dialog
    .getByRole("button", { name: /^Backing Notes\. Current: Every Beat/ })
    .click();
  await dialog.getByRole("button", { name: "Backing Notes settings" }).click();
  await dialog.getByRole("button", { name: /^Pattern\. Current/ }).click();
  await dialog.getByRole("button", { name: /^Strong Beats/ }).click();
  await page.keyboard.press("Escape");

  await page
    .getByRole("button", { name: /^Playback options for Part/ })
    .click();
  await dialog
    .getByRole("button", {
      name: "Backing Notes Pattern. Current: Strong Beats. Set by Session",
    })
    .click();
  await dialog.getByRole("button", { name: /^Once per Chord/ }).click();
  await expectWorkspacePersisted(page, (snapshot) => {
    const session = snapshot.sessions["e2e-session"]!;
    return (
      session.backingBand!.looper.pattern === "strong-beats" &&
      session.parts[0]!.backingNotesPattern === "once-per-chord"
    );
  });
});
