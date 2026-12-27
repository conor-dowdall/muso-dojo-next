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

  await expect(
    page.getByRole("button", { name: /^Section 1, Browser Session/ }),
  ).toBeVisible();
  const headerAddSection = page
    .getByRole("group", { name: "Arrangement actions" })
    .getByRole("button", { name: "Add Section" });
  await expect(headerAddSection).toBeVisible();
  await expect(headerAddSection).toHaveText("");
  await expect(
    page.getByRole("button", { name: "Play Arrangement" }),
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

  const firstPlayback = page.getByRole("button", {
    name: /Playback options for Section 1,.*80 bpm.*inherited/i,
  });
  await firstPlayback.click();
  const firstDialog = page.getByRole("dialog", {
    name: "Playback for My Session",
  });
  await expect(
    firstDialog.getByText("Arrangement Tempo • 80 BPM"),
  ).toBeVisible();
  await firstDialog
    .getByRole("button", { name: "Play Arrangement from Section 1" })
    .click();
  await expect(
    firstDialog.getByRole("button", { name: "Stop Arrangement" }),
  ).toBeVisible();
  await firstDialog.getByRole("button", { name: "Stop Arrangement" }).click();
  await firstDialog.getByRole("button", { name: "Loop Section 1" }).click();
  await expect(
    firstDialog.getByRole("button", { name: "Stop Section Loop" }),
  ).toBeVisible();
  await firstDialog.getByRole("button", { name: "Stop Section Loop" }).click();
  await firstDialog
    .getByRole("button", { name: /^Tempo for Section 1/ })
    .click();
  await firstDialog
    .getByRole("button", { name: /^Use a Section tempo override/ })
    .click();
  await firstDialog
    .getByRole("button", { name: "Override tempo settings" })
    .click();
  await firstDialog
    .getByRole("spinbutton", { name: "Exact tempo in beats per minute" })
    .fill("126");
  await firstDialog.getByRole("button", { name: "Close", exact: true }).click();

  await expect(
    page.getByRole("button", {
      name: /Playback options for Section 1,.*126 bpm.*override/i,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Duplicate Section 1" }).click();
  const secondPlayback = page.getByRole("button", {
    name: /Playback options for Section 2,.*126 bpm.*override/i,
  });
  await secondPlayback.click();
  const secondDialog = page.getByRole("dialog", {
    name: "Playback for My Session",
  });
  await secondDialog
    .getByRole("button", { name: /^Tempo for Section 2/ })
    .click();
  await secondDialog
    .getByRole("button", { name: "Override tempo settings" })
    .click();
  await secondDialog
    .getByRole("spinbutton", { name: "Exact tempo in beats per minute" })
    .fill("140");
  await secondDialog
    .getByRole("button", { name: "Close", exact: true })
    .click();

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
      name: /Playback options for Section 1,.*126 bpm.*override/i,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Section 2, My Session/ }).click();
  await expect(
    page.getByRole("button", {
      name: /Playback options for Section 2,.*140 bpm.*override/i,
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

  await page.getByRole("button", { name: "Add Section to end" }).click();
  await expectOrder(["Verse", "Verse"]);
  await expect(
    page.getByRole("button", { name: /^Section 2, Verse/ }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /^Session for Section 2/ }).click();
  await page.getByRole("button", { name: "Use Chorus for Section 2" }).click();
  await expectOrder(["Verse", "Chorus"]);
  await expect(
    page.getByRole("region", { name: "Chorus Chart" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Increase plays for section 2" })
    .click();
  await page.getByRole("button", { name: "Duplicate Section 2" }).click();
  await expectOrder(["Verse", "Chorus", "Chorus"]);

  // The selection travels with the Section being moved.
  await page.getByRole("button", { name: "Move Section 3 earlier" }).click();
  await page.getByRole("button", { name: "Move Section 2 earlier" }).click();
  await expectOrder(["Chorus", "Verse", "Chorus"]);
  await expect(
    page.getByRole("button", { name: "Move Section 1 earlier" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Move Section 1 later" }).click();
  await expectOrder(["Verse", "Chorus", "Chorus"]);

  // A double-click on Remove takes one Section, not two.
  await page
    .getByRole("button", { name: "Remove Section 2 from Arrangement" })
    .dblclick();
  await expectOrder(["Verse", "Chorus"]);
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
