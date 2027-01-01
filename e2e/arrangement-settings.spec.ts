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

test("sets the key, time signature and drums for the song, then for one Section", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createSongSnapshot());
  await page.goto("/dojo");
  const songSettings = page.getByRole("button", {
    name: /^Settings for Arrangement/,
  });
  const dialog = page.getByRole("dialog");
  const chart = page.getByRole("region", { name: "Browser Session Chart" });
  const choose = (setting: string, name: string) =>
    dialog
      .getByRole("group", { name: setting, exact: true })
      .getByRole("button", { name, exact: true })
      .click();

  // Every choice is in view, so each takes one press and moves nothing.
  await expect(songSettings).toHaveText("C4/4");
  await songSettings.click();
  await choose("Key", "E♭");
  await choose("Time Signature", "3/4");
  await choose("Drums", "Off");
  await page.keyboard.press("Escape");
  await expect(songSettings).toHaveText("E♭3/4");
  await expect(chart).toContainText("3/4");
  await expect(chart).toContainText("E♭");

  // The second Section goes its own way, and its tile says how.
  const secondTile = page.getByRole("button", { name: /^Section 2, / });
  await expect(secondTile).toHaveText("2Browser Session");
  await secondTile.click();
  const sectionSettings = page.getByRole("button", {
    name: /^Settings for Section 2/,
  });
  const followKey = dialog.getByRole("button", {
    name: "Key: Follow Arrangement",
  });
  await sectionSettings.click();
  await expect(followKey).toHaveAttribute("aria-pressed", "true");
  await choose("Key", "F");
  await expect(followKey).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(secondTile).toHaveText("2FBrowser Session");
  await expect(chart).toContainText("F");

  // A new song key carries the key change with it.
  await songSettings.click();
  await choose("Key", "G");
  await page.keyboard.press("Escape");
  await expect(secondTile).toHaveText("2ABrowser Session");

  await sectionSettings.click();
  await followKey.click();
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

test("names a key in sharps, and customizes the drums from a feel", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createSongSnapshot());
  await page.goto("/dojo");
  const songSettings = page.getByRole("button", {
    name: /^Settings for Arrangement/,
  });
  const dialog = page.getByRole("dialog");
  const press = (name: string) =>
    dialog.getByRole("button", { name, exact: true }).click();

  await songSettings.click();
  await press("F♯");
  await expect(
    dialog.getByRole("button", { name: "F♯", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // Custom starts from the feel in use, and brings its settings into view.
  await press("Swing");
  await press("Custom");
  const pattern = dialog.getByRole("button", {
    name: "Timekeeper Pattern. Current: Swing",
  });
  await expect(pattern).toBeInViewport();
  await dialog.getByRole("button", { name: /^Foundation\. Current/ }).click();
  await dialog.getByRole("button", { name: /kick pulse/ }).click();
  await page.keyboard.press("Escape");

  await expect(songSettings).toHaveText("F♯4/4");
  await expectWorkspacePersisted(page, (snapshot) => {
    const { key, rhythm } = snapshot.arrangements[arrangementId]!;
    return (
      key === "F♯" &&
      rhythm.mode === "custom" &&
      rhythm.selection.recipe.groove === "pulse" &&
      rhythm.selection.recipe.timekeeper.feel === "swing"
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
  await dialog.getByRole("button", { name: "Strong Beats" }).click();
  await page.keyboard.press("Escape");

  await secondTile.click();
  await page.getByRole("button", { name: /^Settings for Section 2/ }).click();
  await expect(
    dialog.getByRole("button", { name: "Backing Notes: Follow Arrangement" }),
  ).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Once per Chord" }).click();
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
