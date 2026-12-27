import { expect, test } from "@playwright/test";
import {
  createKeyboardWorkspaceSnapshot,
  expectWorkspacePersisted,
  seedDojoWorkspace,
} from "./fixtures/dojo";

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
      playbackMode: "once",
      sections: [
        {
          backingBand: session.backingBand!,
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
  await expect(panel.getByText("Stops after Browser Session.")).toBeVisible();

  await panel.getByRole("button", { name: "Finish with an Ending" }).click();
  await expect(endingTile).toHaveText("EndingC2");
  await panel
    .getByRole("button", { name: "Change ending note. Current: C" })
    .click();
  const noteDialog = page.getByRole("dialog", { name: "Choose Ending Note" });
  await noteDialog.getByRole("button", { name: "G", exact: true }).click();
  await expect(noteDialog).toHaveCount(0);
  await expect(
    panel.getByRole("button", { name: "Change ending note. Current: G" }),
  ).toBeFocused();
  await expect(endingTile).toHaveText("EndingG2");
  await expectWorkspacePersisted(
    page,
    (snapshot) =>
      snapshot.arrangements[arrangementId]?.ending?.rootNote === "G",
  );

  // Hearing it keeps the choices on screen.
  await panel.getByRole("button", { name: "Play Ending" }).click();
  await expect(panel).toBeVisible();

  // Repeating is the same setting as Loop, and keeps the Ending for later.
  await panel.getByRole("button", { name: "Repeat the Arrangement" }).click();
  await expect(endingTile).toHaveText("Repeat");
  await expect(
    page.getByRole("button", { name: "Loop Arrangement" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByText("Goes back to Browser Session.")).toBeVisible();
  await panel.getByRole("button", { name: "Finish with an Ending" }).click();
  await expect(endingTile).toHaveText("EndingG2");

  await page.getByRole("button", { name: /^Section 1,/ }).click();
  await expect(panel).toHaveCount(0);
});
