import { expect, test } from "@playwright/test";
import { expectWorkspacePersisted } from "./fixtures/dojo";

test("writes a riff in eighths and shows it in the Chart", async ({ page }) => {
  await page.goto("/dojo");
  await page
    .getByRole("button", { name: "Add to session", exact: true })
    .click();
  await page.getByRole("button", { name: /^Chord Progression/ }).click();
  await page.getByRole("button", { name: /Fretboard module/ }).click();
  await page.getByRole("button", { name: /^Choose chord progression/ }).click();
  await page.getByRole("button", { name: /My Progressions/ }).click();

  const editor = page.getByRole("dialog", { name: "My Progressions" });
  await editor
    .getByRole("button", { name: "Create a custom progression" })
    .click();
  await editor
    .getByRole("button", { name: "Time Signature. Current: Same Throughout" })
    .click();
  await editor.getByRole("button", { name: /^Changes Between Bars/ }).click();
  await editor
    .getByRole("button", {
      name: "Time signature for bar 1. Current: Same as Session",
    })
    .click();
  await editor.getByRole("button", { name: "3/8", exact: true }).click();
  await editor.getByRole("button", { name: "Duplicate bar 1" }).click();
  await editor
    .getByRole("button", { name: "Time signature for bar 2. Current: 3/8" })
    .click();
  await editor.getByRole("button", { name: "4/8", exact: true }).click();
  await expect(
    editor.getByRole("group", { name: "Chords in bar 2" }).getByRole("button"),
  ).toHaveCount(4);
  await editor.getByLabel("Progression Name").fill("Riff");
  await editor.getByRole("button", { name: "Save progression" }).click();

  await page.getByRole("button", { name: "Add Progression" }).click();
  await expectWorkspacePersisted(page, (snapshot) => {
    const parts = Object.values(snapshot.sessions)[0]!.parts;
    return (
      parts.map(({ barMeter }) => barMeter?.beats).join() === "3,4" &&
      snapshot.dojoSettings.customChordProgressions?.[0]?.barMeters?.length ===
        2
    );
  });

  await page.reload();
  await page
    .getByRole("button", { name: "Choose view. Current: Session" })
    .click();
  await page.getByRole("button", { name: "Use Chart view" }).click();
  const chart = page.getByRole("region", { name: "Chart View" });
  await expect(chart.getByText("3/8")).toBeVisible();
  await expect(chart.getByText("4/8")).toBeVisible();

  await chart.getByRole("button", { name: /2 Beats/ }).click();
  await page
    .getByRole("button", { name: /Playback options for Part 02/ })
    .click();
  const playback = page.getByRole("dialog", { name: "Playback for Part 02" });
  await playback
    .getByRole("button", {
      name: "Part Length. Current: 4/8, set by This Part",
    })
    .click();
  await playback.getByRole("button", { name: "2/4", exact: true }).click();
  await expect(
    playback.getByRole("button", {
      name: "Part Length. Current: 2/4, set by This Part",
    }),
  ).toBeVisible();
  await playback.getByRole("button", { name: "Close", exact: true }).click();
  await expect(chart.getByText("2/4")).toBeVisible();
  await expect(chart.getByText("4/8")).toHaveCount(0);
});

test("turns a Session into a waltz with one choice", async ({ page }) => {
  await page.goto("/dojo");
  await page
    .getByRole("button", { name: "Add to session", exact: true })
    .click();
  await page.getByRole("button", { name: /^Chord Progression/ }).click();
  await page.getByRole("button", { name: "Add Progression" }).click();

  await page
    .getByRole("button", { name: /^Playback options for Session/ })
    .click();
  const playback = page.getByRole("dialog", { name: "Playback for Session" });
  await playback
    .getByRole("button", { name: "Time Signature. Current: 4/4" })
    .click();
  await playback.getByRole("button", { name: "3/4", exact: true }).click();
  await playback
    .getByRole("button", { name: "Count-In. Current: 1 Bar" })
    .click();
  await playback.getByRole("button", { name: "Close", exact: true }).click();
  await expectWorkspacePersisted(
    page,
    (snapshot) =>
      Object.values(snapshot.sessions)[0]!.backingBand?.meter.beats === 3,
  );

  await page
    .getByRole("button", { name: "Choose view. Current: Session" })
    .click();
  await page.getByRole("button", { name: "Use Chart view" }).click();
  const chart = page.getByRole("region", { name: "Chart View" });
  // The time signature is written once, on the first bar.
  await expect(chart.getByText("3/4")).toHaveCount(1);
  await expect(chart.getByRole("button", { name: /3 Beats/ })).not.toHaveCount(
    0,
  );
});
