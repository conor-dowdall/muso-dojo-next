import { expect, test } from "@playwright/test";
import {
  createKeyboardWorkspaceSnapshot,
  expectWorkspacePersisted,
  seedDojoWorkspace,
  seedDojoWorkspaceOnce,
} from "./fixtures/dojo";
import { DEFAULT_SONG_PLAYBACK } from "@/utils/arrangement/arrangementPlayback";

function createTwoSessionArrangement() {
  const snapshot = createKeyboardWorkspaceSnapshot();
  const verse = snapshot.sessions["e2e-session"]!;
  verse.name = "Verse";
  const chorus = structuredClone(verse);
  chorus.id = "e2e-chorus";
  chorus.name = "Chorus";
  chorus.parts[0]!.id = "e2e-chorus-part";
  chorus.parts[0]!.modules[0]!.id = "e2e-chorus-keyboard";
  chorus.parts[0]!.rootNote = "F";
  snapshot.sessions[chorus.id] = chorus;
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: "e2e-arrangement", kind: "arrangement" };
  snapshot.arrangements = {
    "e2e-arrangement": {
      entries: [{ id: "entry-1", sectionId: "section-1", playCount: 1 }],
      id: "e2e-arrangement",
      lastModified: "2026-01-01T00:00:00.000Z",
      name: "Browser Arrangement",
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      sections: [
        {
          backingBand: structuredClone(verse.backingBand!),
          key: "C" as const,
          id: "section-1",
          parts: structuredClone(verse.parts),
          source: {
            capturedAt: "2026-01-01T00:00:00.000Z",
            sessionId: verse.id,
            sessionLastModified: verse.lastModified,
            sessionName: verse.name,
            sessionTempoBpm: 80,
          },
        },
      ],
      tempoBpm: 80,
    },
  };
  return snapshot;
}

test("a song can be built from Chord Progressions alone", async ({ page }) => {
  const snapshot = createKeyboardWorkspaceSnapshot();
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: "e2e-arrangement", kind: "arrangement" };
  snapshot.sessions = {};
  snapshot.arrangements = {
    "e2e-arrangement": {
      entries: [],
      id: "e2e-arrangement",
      lastModified: "2026-01-01T00:00:00.000Z",
      name: "Browser Arrangement",
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      sections: [],
      tempoBpm: 80,
    },
  };
  await seedDojoWorkspaceOnce(page, snapshot);
  const dialog = page.getByRole("dialog");
  const tile = (section: number) =>
    page.getByRole("button", { name: new RegExp(`^Section ${section}, `) });

  // The first Section chooses the key, and a built-in progression goes in.
  await page.getByRole("button", { name: "Add First Section" }).click();
  await dialog.getByRole("button", { name: "G", exact: true }).click();
  await dialog.getByRole("button", { name: "Blues Forms" }).click();
  await dialog.getByRole("button", { name: /^12-Bar Blues I7/ }).click();
  await expect(tile(1)).toHaveText("112-Bar Blues");
  await expect(tile(1)).toBeFocused();
  await expect(
    page.getByRole("button", { name: /^Settings for Arrangement/ }),
  ).toContainText("G4/4");

  // The second is written on the spot, and follows the song's key.
  await page.getByRole("button", { name: "Add Section to end" }).click();
  await expect(dialog.getByRole("group", { name: "Key" })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Create a custom progression" })
    .click();
  const editor = page.getByRole("dialog", { name: "New Progression" });
  await editor
    .getByRole("button", { name: "Edit I on beat 1 of bar 1" })
    .click();
  await editor.getByRole("button", { name: "Use 4 (IV)", exact: true }).click();
  await editor.getByRole("button", { name: "Save progression" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(tile(2)).toBeFocused();
  await expect(tile(2)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: / Chart$/ })).toContainText(
    "C",
  );

  // It is named here, and can take another progression in place.
  await page.getByRole("button", { name: "Section 2 menu" }).click();
  await dialog.getByRole("button", { name: /^Rename Section 2/ }).click();
  await dialog.getByRole("textbox", { name: "Section Name" }).fill("Bridge");
  await page.keyboard.press("Enter");
  await expect(tile(2)).toHaveText("2Bridge");
  await dialog.getByRole("button", { name: /^Change Section 2/ }).click();
  await expect(
    dialog.getByRole("button", { name: "Current progression: My Progression" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", {
      name: "Open actions for My Progression",
    }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Blues Forms" }).click();
  await dialog.getByRole("button", { name: /^Minor Blues/ }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(tile(2)).toHaveText("2Bridge");
  await expectWorkspacePersisted(page, (saved) => {
    const song = saved.arrangements["e2e-arrangement"]!;
    return (
      song.key === "G" &&
      song.sections.length === 2 &&
      song.sections.every(({ source }) => source === undefined) &&
      song.sections[1]!.name === "Bridge" &&
      song.sections[1]!.parts.length > 1
    );
  });
  await page.reload();
  await expect(tile(2)).toHaveText("2Bridge");
});

test("the first Section replaces the instructional empty state", async ({
  page,
}) => {
  const snapshot = createKeyboardWorkspaceSnapshot();
  const arrangementId = "e2e-arrangement";
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: arrangementId, kind: "arrangement" };
  snapshot.arrangements = {
    [arrangementId]: {
      entries: [],
      id: arrangementId,
      lastModified: "2026-01-01T00:00:00.000Z",
      name: "Browser Arrangement",
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      sections: [],
      tempoBpm: 80,
    },
  };

  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");

  await page.getByRole("button", { name: "Add First Section" }).click();
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await page.getByRole("button", { name: "Add Browser Session" }).click();

  await expect(
    page.getByRole("button", { name: /^Section 1, Browser Session/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add Section to end" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", { name: "Arrangement actions" })
      .getByRole("button", { name: /Add/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Play Arrangement", exact: true }),
  ).toHaveAttribute("aria-keyshortcuts", "Shift+Space");
  await expect(
    page.getByRole("button", { name: "Add First Section" }),
  ).toHaveCount(0);
});

test("Section playback options persist independent tempo overrides", async ({
  page,
}) => {
  await page.goto("/dojo");
  await page
    .getByRole("button", { name: "Add to session", exact: true })
    .click();
  await page.getByRole("button", { name: "Add Keyboard module" }).click();
  await page.getByRole("button", { name: "Add Part" }).click();
  await page.getByRole("button", { name: "Session menu", exact: true }).click();
  await page.getByRole("button", { name: /^Library/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /New Arrangement/ })
    .click();
  await page.getByRole("button", { name: "Add First Section" }).click();
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await page.getByRole("button", { name: "Add My Session" }).click();

  await expect(
    page.getByRole("button", { name: /^Set arrangement tempo/ }),
  ).toHaveText("80bpm");

  // Play always starts; Loop only decides whether it stays in the Section.
  const stop = page.getByRole("button", {
    name: "Stop Arrangement",
    exact: true,
  });
  const loopSection = page.getByRole("button", { name: "Loop Section" });
  await loopSection.click();
  await expect(loopSection).toHaveAttribute("aria-pressed", "true");
  await expect(stop).toHaveCount(0);
  await page.getByRole("button", { name: "Play Section 1 in a loop" }).click();
  await stop.click();
  await loopSection.click();
  await page.getByRole("button", { name: "Play from Section 1" }).click();
  await stop.click();

  const tempoDialog = page.getByRole("dialog", { name: "Section Tempo" });
  const setTempo = async (section: number, tempo: string) => {
    await page
      .getByRole("button", { name: `Set tempo for Section ${section}.` })
      .click();
    await tempoDialog
      .getByRole("spinbutton", { name: "Exact tempo in beats per minute" })
      .fill(tempo);
    await tempoDialog
      .getByRole("button", { name: "Close", exact: true })
      .click();
  };
  const tile = (section: number) =>
    page
      .getByRole("list", { name: "Sections" })
      .getByRole("button", { name: new RegExp(`^Section ${section},`) });

  await expect(tile(1)).not.toContainText("bpm");
  await setTempo(1, "126");
  await expect(tile(1)).toContainText("126bpm");
  await page.getByRole("button", { name: "Section 1 menu" }).click();
  await page.getByRole("button", { name: "Duplicate Section 1" }).click();
  await setTempo(2, "140");

  await expectWorkspacePersisted(page, (snapshot) => {
    const arrangement = Object.values(snapshot.arrangements)[0];
    const entries = arrangement?.entries;
    return (
      entries?.[0]?.tempoOverrideBpm === 126 &&
      entries?.[1]?.tempoOverrideBpm === 140 &&
      entries[0].sectionId !== entries[1].sectionId &&
      arrangement?.sections.length === 2
    );
  });
  await page.reload();
  await expect(tile(1)).toContainText("126bpm");
  await expect(tile(2)).toContainText("140bpm");

  // Following the Arrangement again removes the Section's own tempo.
  await page.getByRole("button", { name: "Set tempo for Section 1." }).click();
  await tempoDialog
    .getByRole("button", { name: "Follow Arrangement, 80bpm" })
    .click();
  await tempoDialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(tile(1)).not.toContainText("bpm");
});

test("one screen edits, orders, and repeats Sections", async ({ page }) => {
  await seedDojoWorkspace(page, createTwoSessionArrangement());
  await page.goto("/dojo");
  const tiles = page.getByRole("list", { name: "Sections" });
  // Each Section reads as its number, its repeats, then its name.
  const expectOrder = (titles: string[]) =>
    expect(tiles.getByRole("button", { name: /^Section / })).toHaveText(
      titles.map((title, index) => `${index + 1}${title}`),
    );

  await expectOrder(["Verse"]);

  // Adding always asks, and lands on the Section it added.
  await page.getByRole("button", { name: "Add Section to end" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expectOrder(["Verse"]);
  await page.getByRole("button", { name: "Add Section to end" }).click();
  await page.getByRole("button", { name: "Add Verse" }).click();
  await expectOrder(["Verse", "Verse"]);
  const secondTile = page.getByRole("button", { name: /^Section 2, / });
  await expect(secondTile).toHaveAttribute("aria-pressed", "true");
  await expect(secondTile).toBeFocused();

  await page.getByRole("button", { name: "Section 2 menu" }).click();
  await page.getByRole("button", { name: /^Change Section 2/ }).click();
  await page.getByRole("button", { name: "Use Chorus for Section 2" }).click();
  await expectOrder(["Verse", "Chorus"]);
  await expect(
    page.getByRole("region", { name: "Chorus Chart" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Increase plays for section 2" })
    .click();
  const openMenu = (section: number) =>
    page
      .getByRole("button", {
        name: `Section ${section} menu`,
      })
      .click();
  await openMenu(2);
  await page.getByRole("button", { name: "Duplicate Section 2" }).click();
  await expectOrder(["Verse", "×2Chorus", "×2Chorus"]);

  // The selection travels with the Section being moved.
  // The menu stays open, so one visit can move it several places.
  await openMenu(3);
  await page.getByRole("button", { name: "Move Section 3 earlier" }).click();
  await page.getByRole("button", { name: "Move Section 2 earlier" }).click();
  await expectOrder(["×2Chorus", "Verse", "×2Chorus"]);
  await expect(
    page.getByRole("button", { name: "Move Section 1 earlier" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Move Section 1 later" }).click();
  await expectOrder(["Verse", "×2Chorus", "×2Chorus"]);

  await page.getByRole("button", { name: "Close", exact: true }).click();

  await openMenu(2);
  await page
    .getByRole("button", { name: "Remove Section 2 from Arrangement" })
    .click();
  await expectOrder(["Verse", "×2Chorus"]);
  await expect(
    page.getByRole("button", { name: /^Section 2, Chorus/ }),
  ).toBeFocused();

  await expectWorkspacePersisted(page, (snapshot) => {
    const entries = Object.values(snapshot.arrangements)[0]?.entries;
    return (
      entries?.length === 2 &&
      entries[0]?.playCount === 1 &&
      entries[1]?.playCount === 2
    );
  });
});

test("a Section takes any name, and either source can replace the other", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createTwoSessionArrangement());
  await page.goto("/dojo");
  const dialog = page.getByRole("dialog");
  const tile = page.getByRole("button", { name: /^Section 1, / });
  const openMenu = () =>
    page.getByRole("button", { name: "Section 1 menu" }).click();
  const change = async () => {
    await openMenu();
    await dialog.getByRole("button", { name: /^Change Section 1/ }).click();
  };

  // A Session gives way to a progression, and the name follows.
  await change();
  await expect(
    dialog.getByRole("button", { name: "Current Session: Verse" }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: "Chord Progression", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Blues Forms" }).click();
  await dialog.getByRole("button", { name: /^Minor Blues/ }).click();
  await expect(tile).toHaveText("1Minor Blues");

  // And back to a Session, which can then have a name of its own.
  await change();
  await dialog.getByRole("button", { name: "Session", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Use Chorus for Section 1" })
    .click();
  await expect(tile).toHaveText("1Chorus");
  await openMenu();
  await dialog.getByRole("button", { name: /^Rename Section 1/ }).click();
  await dialog.getByRole("textbox", { name: "Section Name" }).fill("Outro");
  await page.keyboard.press("Enter");
  await expect(tile).toHaveText("1Outro");
  await expectWorkspacePersisted(page, (saved) => {
    const section = saved.arrangements["e2e-arrangement"]!.sections[0]!;
    return (
      section.name === "Outro" &&
      section.source?.sessionId === "e2e-chorus" &&
      saved.sessions["e2e-chorus"]!.name === "Chorus"
    );
  });
});

test("dragging a Section reorders it, and Escape puts it back", async ({
  page,
}) => {
  const snapshot = createTwoSessionArrangement();
  const arrangement = snapshot.arrangements["e2e-arrangement"]!;
  const [entry] = arrangement.entries;
  const [section] = arrangement.sections;
  ["Intro", "Bridge", "Outro"].forEach((name, index) => {
    const id = `section-extra-${index}`;
    snapshot.sessions[name] = {
      ...structuredClone(snapshot.sessions["e2e-chorus"]!),
      id: name,
      name,
    };
    arrangement.sections.push({
      ...structuredClone(section!),
      id,
      source: { ...section!.source!, sessionId: name, sessionName: name },
    });
    arrangement.entries.push({ ...entry!, id: `entry-${name}`, sectionId: id });
  });
  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");
  const tiles = page.getByRole("list", { name: "Sections" });
  const tile = (name: string) =>
    tiles.getByRole("button", { name: new RegExp(`^Section \\d+, ${name}`) });
  const hold = async (name: string, target: string) => {
    const from = (await tile(name).boundingBox())!;
    const to = (await tile(target).boundingBox())!;
    await page.mouse.move(from.x + 20, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 8 });
  };

  await hold("Verse", "Bridge");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(tile("Verse")).toHaveAccessibleName(/^Section 1,/);

  await hold("Verse", "Bridge");
  await page.mouse.up();
  await expect(tile("Intro")).toHaveAccessibleName(/^Section 1,/);
  await expect(tile("Bridge")).toHaveAccessibleName(/^Section 2,/);
  await expect(tile("Verse")).toHaveAccessibleName(/^Section 3,/);
  await expect(tile("Outro")).toHaveAccessibleName(/^Section 4,/);
  await expect(tile("Verse")).toHaveAttribute("aria-pressed", "true");

  // A drop never counts as a click, and the next click still selects.
  await tile("Outro").click();
  await expect(tile("Outro")).toHaveAttribute("aria-pressed", "true");
  await expectWorkspacePersisted(
    page,
    (persisted) =>
      Object.values(persisted.arrangements)[0]?.entries[2]?.id === "entry-1",
  );
});

test("playing keeps every control in place and pauses editing", async ({
  page,
}) => {
  const snapshot = createTwoSessionArrangement();
  const arrangement = snapshot.arrangements["e2e-arrangement"]!;
  arrangement.entries[0]!.playCount = 2;
  arrangement.ending = {};
  // A source notice above the Sections must hold its place too.
  snapshot.sessions[arrangement.sections[0]!.source!.sessionId]!.lastModified =
    "2026-01-02T00:00:00.000Z";
  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");

  const selected = page.getByRole("group", { name: "Selected Section" });
  const nowPlaying = page.getByRole("group", { name: "Now playing" });
  const editing = [
    page.getByRole("button", { name: /^Settings for Section 1/ }),
    page.getByRole("button", { name: "Add Section to end" }),
    page.getByRole("button", { name: "Section 1 menu" }),
    page.getByRole("button", { name: /^Set tempo for Section 1/ }),
    page.getByRole("button", { name: "Increase plays for section 1" }),
  ];
  const getLayout = () =>
    page
      .getByRole("region", { name: "Arrangement", exact: true })
      .evaluate((surface) =>
        Array.from(surface.querySelectorAll("button, h2, li"), (element) => {
          const { height, width, x, y } = element.getBoundingClientRect();
          return [x, y, width, height].map(Math.round).join(" ");
        }),
      );

  for (const viewport of [
    { height: 800, width: 1280 },
    { height: 390, width: 844 },
    { height: 844, width: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(selected).toBeVisible();
    for (const control of editing) await expect(control).toBeEnabled();
    const before = await getLayout();

    await page
      .getByRole("button", { name: "Play Arrangement", exact: true })
      .click();
    await expect(nowPlaying).toContainText("Verse");
    for (const control of editing) await expect(control).toBeDisabled();
    expect(await getLayout()).toEqual(before);

    await nowPlaying.getByRole("button", { exact: true, name: "Stop" }).click();
    await expect(selected).toBeVisible();
    expect(await getLayout()).toEqual(before);
  }

  // Any Section stays reachable without interrupting the music.
  await page
    .getByRole("button", { name: "Play Arrangement", exact: true })
    .click();
  await page.getByRole("button", { name: /^Section 1, Verse/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Playback for Verse" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // The bar, and its Stop, stay in reach once the page scrolls.
  await page.setViewportSize({ height: 320, width: 390 });
  await nowPlaying.evaluate((bar) => {
    document.body.style.paddingBottom = "100vh";
    window.scrollTo(0, bar.getBoundingClientRect().top + window.scrollY + 40);
  });
  const stop = nowPlaying.getByRole("button", { exact: true, name: "Stop" });
  await expect(stop).toBeInViewport({ ratio: 1 });
  await stop.click();
  await expect(nowPlaying).toHaveCount(0);
  await expect(
    selected.getByRole("button", { name: "Play from Section 1" }),
  ).toBeFocused();
});

test("changed Arrangement Sections can be updated together", async ({
  page,
}) => {
  const snapshot = createKeyboardWorkspaceSnapshot();
  const session = snapshot.sessions["e2e-session"]!;
  const arrangementId = "e2e-arrangement";
  const sourcePart = structuredClone(session.parts[0]!);
  const createCapturedPart = (suffix: string) => ({
    ...structuredClone(sourcePart),
    id: `captured-part-${suffix}`,
    modules: sourcePart.modules.map((module, index) => ({
      ...structuredClone(module),
      id: `captured-module-${suffix}-${index + 1}`,
    })),
  });

  session.parts[0]!.rootNote = "D";
  session.lastModified = "2026-01-02T00:00:00.000Z";
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: arrangementId, kind: "arrangement" };
  snapshot.arrangements = {
    [arrangementId]: {
      entries: [
        { id: "entry-1", sectionId: "section-1", playCount: 1 },
        { id: "entry-2", sectionId: "section-2", playCount: 1 },
      ],
      id: arrangementId,
      lastModified: "2026-01-01T00:00:00.000Z",
      name: "Browser Arrangement",
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      sections: ["1", "2"].map((suffix) => ({
        backingBand: structuredClone(session.backingBand!),
        key: "C" as const,
        id: `section-${suffix}`,
        parts: [createCapturedPart(suffix)],
        source: {
          capturedAt: "2026-01-01T00:00:00.000Z",
          sessionId: session.id,
          sessionLastModified: "2026-01-01T00:00:00.000Z",
          sessionName: session.name,
          sessionTempoBpm: session.tempoBpm ?? 80,
        },
      })),
      tempoBpm: 80,
    },
  };

  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");

  const tiles = page.getByRole("list", { name: "Sections" });
  await expect(tiles.getByText("Changed", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Update All" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Update Changed Sections",
  });
  await dialog.getByRole("button", { name: "Update 2 Sections" }).click();

  await expect(page.getByRole("button", { name: "Update All" })).toHaveCount(0);
  await expect(page.getByText("Changed", { exact: true })).toHaveCount(0);
  await expectWorkspacePersisted(
    page,
    (persisted) =>
      Object.values(persisted.arrangements)[0]?.sections.every(
        (section) => section.parts[0]?.rootNote === "D",
      ) === true,
  );
});
