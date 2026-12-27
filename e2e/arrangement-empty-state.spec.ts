import { expect, test, type Page } from "@playwright/test";
import {
  createKeyboardWorkspaceSnapshot,
  expectWorkspacePersisted,
  seedDojoWorkspace,
} from "./fixtures/dojo";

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
      playbackMode: "once",
      sections: [
        {
          backingBand: structuredClone(verse.backingBand!),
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
      workspaceViewMode: "build",
    },
  };
  return snapshot;
}

test("an empty Arrangement directs the user to add a Part to a Session", async ({
  page,
}) => {
  await page.goto("/dojo");
  await expect(page.getByRole("heading", { name: "My Session" })).toBeVisible();

  await page.getByRole("button", { name: "Session menu", exact: true }).click();
  await page.getByRole("button", { name: /^Library/ }).click();

  const library = page.getByRole("dialog");
  await expect(library.getByRole("heading", { name: "Library" })).toBeVisible();
  await expect(
    library.getByText(
      "Build and play music with Parts, Instruments, Loopers, and more.",
    ),
  ).toBeVisible();
  await expect(
    library.getByText(
      "Build and play a sequence of Sections from your Sessions.",
    ),
  ).toBeVisible();

  await library.getByRole("button", { name: /New Arrangement/ }).click();

  await expect(
    page.getByText(
      "Arrangements are built from Sessions. Add at least one Part to a Session first.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add First Section" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Open Library" }).click();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Library" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Use My Session session" }),
  ).toBeVisible();
});

test("an Arrangement without Sessions offers one route through the Library", async ({
  page,
}) => {
  const snapshot = createKeyboardWorkspaceSnapshot();
  const arrangementId = "e2e-arrangement";
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: arrangementId, kind: "arrangement" };
  snapshot.sessions = {};
  snapshot.arrangements = {
    [arrangementId]: {
      entries: [],
      id: arrangementId,
      lastModified: "2026-01-01T00:00:00.000Z",
      name: "Browser Arrangement",
      playbackMode: "once",
      sections: [],
      tempoBpm: 80,
      workspaceViewMode: "build",
    },
  };

  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");

  await expect(
    page.getByRole("button", { name: "Open Library" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create Session" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Open Library" }).click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: /New Session/ }),
  ).toBeVisible();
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
      playbackMode: "once",
      sections: [],
      tempoBpm: 80,
      workspaceViewMode: "build",
    },
  };

  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");

  await expect(
    page.getByText(
      "Adding a Session captures its current Parts and playback settings. If the Session changes, you can update the Section later.",
    ),
  ).toBeVisible();

  await page.getByRole("button", { name: "Add First Section" }).click();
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
    page.getByText(
      "This Section captured the Session's current Parts and backing.",
    ),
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
  await page.getByRole("button", { name: "Add My Session" }).click();

  await expect(
    page.getByRole("button", { name: /^Set arrangement tempo/ }),
  ).toHaveText("80 BPM");
  await page.getByRole("button", { name: "Loop Section 1" }).click();
  await page
    .getByRole("button", { name: "Stop Arrangement", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Play Arrangement from Section 1" })
    .click();
  await page
    .getByRole("button", { name: "Stop Arrangement", exact: true })
    .click();

  const menu = page.getByRole("dialog", { name: "My Session" });
  await page
    .getByRole("button", { name: "Menu for Section 1, My Session." })
    .click();
  await menu
    .getByRole("button", {
      name: "Tempo for Section 1. Current: Arrangement Tempo, 80 BPM",
    })
    .click();
  await menu
    .getByRole("button", { name: /^Use a Section tempo override/ })
    .click();
  await menu.getByRole("button", { name: "Override tempo settings" }).click();
  await menu
    .getByRole("spinbutton", { name: "Exact tempo in beats per minute" })
    .fill("126");
  await menu.getByRole("button", { name: "Close", exact: true }).click();

  await page
    .getByRole("button", { name: /^Menu for Section 1.*Tempo override, 126/ })
    .click();
  await menu.getByRole("button", { name: "Duplicate Section 1" }).click();
  await page
    .getByRole("button", { name: /^Menu for Section 2.*Tempo override, 126/ })
    .click();
  await menu.getByRole("button", { name: /^Tempo for Section 2/ }).click();
  await menu.getByRole("button", { name: "Override tempo settings" }).click();
  await menu
    .getByRole("spinbutton", { name: "Exact tempo in beats per minute" })
    .fill("140");
  await menu.getByRole("button", { name: "Close", exact: true }).click();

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
  await expect(
    page.getByRole("button", {
      name: /^Menu for Section 1.*Tempo override, 126/,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Section 2, My Session/ }).click();
  await expect(
    page.getByRole("button", {
      name: /^Menu for Section 2.*Tempo override, 140/,
    }),
  ).toBeVisible();
});

async function switchInterface(
  page: Page,
  name: "New Interface" | "Previous Interface",
) {
  await page.getByRole("button", { name: "Arrangement menu" }).click();
  await page.getByRole("button", { name }).click();
}

test("the previous interface keeps its two views while it remains available", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createTwoSessionArrangement());
  await page.goto("/dojo");
  await expect(page.getByRole("button", { name: /^Choose view/ })).toHaveCount(
    0,
  );

  await switchInterface(page, "Previous Interface");
  await expect(page.getByRole("region", { name: "Section 1" })).toBeVisible();
  await page
    .getByRole("button", { name: "Choose view. Current: Arrangement" })
    .click();
  await page.getByRole("button", { name: "Use Chart view" }).click();
  await expect(
    page.getByRole("region", { name: "Arrangement Chart" }),
  ).toBeVisible();

  await switchInterface(page, "New Interface");
  await expect(
    page.getByRole("button", { name: /^Section 1, Verse/ }),
  ).toBeVisible();

  // The new interface is always the starting point.
  await switchInterface(page, "Previous Interface");
  await page.reload();
  await expect(
    page.getByRole("button", { name: /^Section 1, Verse/ }),
  ).toBeVisible();
});

test("one screen edits, orders, and repeats Sections", async ({ page }) => {
  await seedDojoWorkspace(page, createTwoSessionArrangement());
  await page.goto("/dojo");
  const tiles = page.getByRole("list", { name: "Sections" });
  const expectOrder = (titles: string[]) =>
    expect(tiles.getByRole("button", { name: /^Section / })).toHaveText(titles);

  await expectOrder(["Verse"]);
  await expect(page.getByText("§")).toHaveCount(0);

  // Adding always asks, and lands on the Section it added.
  await page.getByRole("button", { name: "Add Section to end" }).click();
  await page.keyboard.press("Escape");
  await expectOrder(["Verse"]);
  await page.getByRole("button", { name: "Add Section to end" }).click();
  await page.getByRole("button", { name: "Add Verse" }).click();
  await expectOrder(["Verse", "Verse"]);
  const secondTile = page.getByRole("button", { name: /^Section 2, / });
  await expect(secondTile).toHaveAttribute("aria-pressed", "true");
  await expect(secondTile).toBeFocused();

  await page
    .getByRole("button", { name: /^Change Session for Section 2/ })
    .click();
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
        name: new RegExp(`^Menu for Section ${section},`),
      })
      .click();
  await openMenu(2);
  await page.getByRole("button", { name: "Duplicate Section 2" }).click();
  await expectOrder(["Verse", "Chorus×2", "Chorus×2"]);

  // The selection travels with the Section being moved.
  // The menu stays open, so one visit can move it several places.
  await openMenu(3);
  await page.getByRole("button", { name: "Move Section 3 earlier" }).click();
  await page.getByRole("button", { name: "Move Section 2 earlier" }).click();
  await expectOrder(["Chorus×2", "Verse", "Chorus×2"]);
  await expect(
    page.getByRole("button", { name: "Move Section 1 earlier" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Move Section 1 later" }).click();
  await expectOrder(["Verse", "Chorus×2", "Chorus×2"]);

  await page.getByRole("button", { name: "Close", exact: true }).click();

  await openMenu(2);
  await page
    .getByRole("button", { name: "Remove Section 2 from Arrangement" })
    .click();
  await expectOrder(["Verse", "Chorus×2"]);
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
      source: { ...section!.source, sessionId: name, sessionName: name },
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

test("playing swaps the editing controls for a readout and keeps the title", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createTwoSessionArrangement());
  await page.goto("/dojo");
  const nowPlaying = page.getByRole("group", { name: "Now playing" });
  const changeSession = page.getByRole("button", { name: /^Change Session/ });
  await expect(changeSession).toBeVisible();

  await page
    .getByRole("button", { name: "Play Arrangement", exact: true })
    .click();
  await expect(nowPlaying).toContainText("Verse");
  await expect(changeSession).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add Section to end" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Browser Arrangement" }),
  ).toBeVisible();

  // Any Section stays reachable without interrupting the music.
  await page.getByRole("button", { name: /^Section 1, Verse/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Playback for Verse" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // One Stop at a time: the readout's appears once the top bar scrolls away.
  const pinnedStop = nowPlaying.getByRole("button", { name: "Stop" });
  await expect(pinnedStop).toHaveCount(0);
  await page.setViewportSize({ height: 320, width: 390 });
  await page.evaluate(() => {
    document.body.style.paddingBottom = "100vh";
    window.scrollTo(0, 80);
  });
  await pinnedStop.click();
  await expect(nowPlaying).toHaveCount(0);
  await expect(changeSession).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Play Arrangement", exact: true }),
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
      playbackMode: "once",
      sections: ["1", "2"].map((suffix) => ({
        backingBand: structuredClone(session.backingBand!),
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
      workspaceViewMode: "chart",
    },
  };

  await seedDojoWorkspace(page, snapshot);
  await page.goto("/dojo");

  await expect(page.getByText("2 Section updates available")).toBeVisible();
  const tiles = page.getByRole("list", { name: "Sections" });
  await expect(tiles.getByText("Changed", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Update All" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Update Changed Sections",
  });
  await expect(
    dialog.getByText(
      "Update 2 Sections with the latest content from 1 Session?",
    ),
  ).toBeVisible();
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
