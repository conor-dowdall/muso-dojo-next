import { expect, test } from "@playwright/test";
import {
  createKeyboardWorkspaceSnapshot,
  expectWorkspacePersisted,
  seedDojoWorkspace,
} from "./fixtures/dojo";
import { DEFAULT_SONG_PLAYBACK } from "@/utils/arrangement/arrangementPlayback";

const arrangementId = "ending-arrangement";

function createArrangementSnapshot() {
  const snapshot = createKeyboardWorkspaceSnapshot();
  const session = snapshot.sessions["e2e-session"]!;
  snapshot.activeSessionId = null;
  snapshot.activeWorkspace = { id: arrangementId, kind: "arrangement" };
  snapshot.arrangements = {
    [arrangementId]: {
      entries: [{ id: "entry", playCount: 1, sectionId: "section" }],
      id: arrangementId,
      lastModified: "2026-08-16T10:00:00.000Z",
      name: "Ending Arrangement",
      ...DEFAULT_SONG_PLAYBACK,
      playbackMode: "once",
      sections: [
        {
          backingBand: session.backingBand!,
          key: "C",
          id: "section",
          parts: session.parts,
          source: {
            capturedAt: "2026-08-16T10:00:00.000Z",
            sessionId: session.id,
            sessionLastModified: session.lastModified,
            sessionName: session.name,
            sessionTempoBpm: 80,
          },
        },
      ],
      tempoBpm: 80,
    },
  };

  return snapshot;
}

test("configures and persists a Band Ending from the end of the song", async ({
  page,
}) => {
  await seedDojoWorkspace(page, createArrangementSnapshot());
  await page.goto("/dojo");
  const endingTile = page.getByRole("button", {
    name: /^After the last Section/,
  });

  const panel = page.getByRole("group", { name: "Ending", exact: true });

  // Selected like a Section, and edited in the same place.
  await expect(endingTile).toHaveText("No Ending");
  await endingTile.click();
  await expect(endingTile).toHaveAttribute("aria-pressed", "true");
  const finish = page.getByRole("region", { name: "After the last Section" });
  await expect(finish).toContainText("Stops after Browser Session");

  await finish.getByRole("button", { name: "Finish with an Ending" }).click();
  // Titled with its note, C2, and its length, 5s.
  await expect(endingTile).toHaveText("C25sEnding");
  await expect(finish).toContainText("Follows song");
  await finish
    .getByRole("button", { name: /^Change ending note. Current: C/ })
    .click();
  const noteDialog = page.getByRole("dialog", { name: "Choose Ending Note" });
  await noteDialog.getByRole("button", { name: "G", exact: true }).click();
  await expect(noteDialog).toHaveCount(0);
  await expect(
    finish.getByRole("button", {
      name: "Change ending note. Current: G, fixed",
    }),
  ).toBeFocused();
  await expect(endingTile).toHaveText("G25sEnding");
  await expectWorkspacePersisted(
    page,
    (snapshot) =>
      snapshot.arrangements[arrangementId]?.ending?.rootNote === "G",
  );

  // Its length is set in seconds, whatever the tempo.
  await finish.getByRole("button", { name: "Increase ending length" }).click();
  await expect(finish).toContainText("6s");
  await expectWorkspacePersisted(
    page,
    (snapshot) =>
      snapshot.arrangements[arrangementId]?.ending?.lengthSeconds === 6,
  );

  // Choosing to follow the song again releases the note.
  await finish.getByRole("button", { name: /^Change ending note/ }).click();
  await noteDialog
    .getByRole("button", { name: "Ending Note: Follow Arrangement" })
    .click();
  await expect(endingTile).toHaveText("C26sEnding");

  // Hearing it keeps the choices on screen.
  await panel.getByRole("button", { name: "Play Ending" }).click();
  await expect(panel).toBeVisible();

  // Repeating is the same setting as Loop, and keeps the Ending for later.
  await finish.getByRole("button", { name: "Repeat the Arrangement" }).click();
  await expect(endingTile).toHaveText("Repeat");
  await expect(
    page.getByRole("button", { name: "Loop Arrangement" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(finish).toContainText("Goes back to Browser Session");
  await finish.getByRole("button", { name: "Finish with an Ending" }).click();
  await expect(endingTile).toHaveText("C26sEnding");

  // The three ways to finish stay put, whichever is chosen and at any size.
  for (const width of [1280, 844, 390, 320]) {
    await page.setViewportSize({ height: 800, width });
    const layouts = [];
    for (const name of [
      "Finish with an Ending",
      "Repeat the Arrangement",
      "Finish without an Ending",
    ]) {
      await finish.getByRole("button", { name }).click();
      layouts.push(
        await finish.evaluate((element) =>
          [
            element,
            // Not the closed note dialog's own choices.
            ...[
              ...element.querySelectorAll("[role=group] > [aria-pressed]"),
            ].filter((item) => !item.closest("dialog")),
          ].map((item) => {
            const { height, width, x, y } = item.getBoundingClientRect();
            return [x, y, width, height].map(Math.round).join(" ");
          }),
        ),
      );
    }
    expect(layouts[1]).toEqual(layouts[0]);
    expect(layouts[2]).toEqual(layouts[0]);
  }

  await page.getByRole("button", { name: /^Section 1,/ }).click();
  await expect(panel).toHaveCount(0);
});
