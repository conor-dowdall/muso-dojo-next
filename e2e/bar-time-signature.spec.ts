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

  await page
    .getByRole("button", { name: "Create a custom progression" })
    .click();
  const editor = page.getByRole("dialog", { name: "New Progression" });
  const openMenu = (bar: number, meter: string) =>
    editor
      .getByRole("button", { name: `Bar ${bar} menu. Time signature ${meter}` })
      .click();
  const firstBar = page.getByRole("dialog", { name: "Bar 1" });
  await openMenu(1, "4/4");
  await firstBar.getByRole("button", { name: "3/8", exact: true }).click();
  await firstBar.getByRole("button", { name: "Duplicate bar 1" }).click();
  await expect(firstBar).toBeHidden();
  await openMenu(2, "3/8");
  const secondBar = page.getByRole("dialog", { name: "Bar 2" });
  await secondBar.getByRole("button", { name: "4/8", exact: true }).click();
  await secondBar.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    editor.getByRole("group", { name: "Chords in bar 2" }).getByRole("button"),
  ).toHaveCount(4);
  await editor.getByLabel("Progression Name").fill("Riff");
  await editor.getByRole("button", { name: "Save progression" }).click();

  await page.getByRole("button", { name: "Add Progression" }).click();
  await expectWorkspacePersisted(page, (snapshot) => {
    // The empty Session takes on 3/8, so only the other bar needs its own.
    const { backingBand, parts } = Object.values(snapshot.sessions)[0]!;
    return (
      backingBand?.meter.beats === 3 &&
      parts.map(({ barMeter }) => barMeter?.beats ?? "").join() === ",4" &&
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
    .getByRole("button", { name: /Playback options for Part 2/ })
    .click();
  const playback = page.getByRole("dialog", { name: "Playback for Part 2" });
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

test("keeps a progression open until it is saved or discarded", async ({
  page,
}) => {
  await page.goto("/dojo");
  await page.getByRole("button", { name: "Session menu" }).click();
  await page.getByRole("button", { name: /^Library/ }).click();
  await page.getByRole("button", { name: /^My Progressions/ }).click();
  await page
    .getByRole("button", { name: "Create a custom progression" })
    .click();
  const editor = page.getByRole("dialog", { name: "New Progression" });
  await editor
    .getByRole("button", { name: "Edit I on beat 1 of bar 1" })
    .click();
  await editor.getByRole("button", { name: "Use 4 (IV)" }).click();
  await editor
    .getByRole("button", { name: "Add a chord on beat 4 of bar 1" })
    .click();
  await editor.getByRole("button", { name: "Use 5 (V)" }).click();

  await page.keyboard.press("Escape");
  await editor.getByRole("button", { name: "Keep Editing" }).click();
  await editor.getByRole("button", { name: "Save progression" }).click();
  await expect(editor).toBeHidden();

  const library = page.getByRole("dialog", { name: "My Progressions" });
  await expect(library.getByText("4/4 • IV V")).toBeVisible();
  await library.getByRole("button", { name: "Manage My Progression" }).click();
  await library.getByRole("button", { name: "Edit My Progression" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Progression" });
  // The only bar can be duplicated, but not removed.
  await edit.getByRole("button", { name: /^Bar 1 menu/ }).click();
  const menu = page.getByRole("dialog", { name: "Bar 1" });
  await expect(menu.getByRole("button", { name: /^Duplicate/ })).toBeEnabled();
  await expect(menu.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
  await menu.getByRole("button", { name: "Close", exact: true }).click();
  await expect(menu).toBeHidden();

  // A new bar arrives closed, and can be dragged into place.
  await edit.getByRole("button", { name: "Add Bar" }).click();
  await expect(
    edit.getByRole("group", { name: "Chord", exact: true }),
  ).toHaveCount(0);
  const firstChord = (bar: number) =>
    edit.getByRole("button", {
      name: new RegExp(`^Edit .* on beat 1 of bar ${bar}$`),
    });
  await expect(firstChord(2)).toHaveText("1I");
  const from = (await firstChord(2).boundingBox())!;
  const to = (await firstChord(1).boundingBox())!;
  const x = from.x + from.width / 2;
  await page.mouse.move(x, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(firstChord(1)).toHaveText("1I");
  await expect(firstChord(2)).toHaveText("4IV");
  // Letting go is not a press, so no chord opens.
  await expect(
    edit.getByRole("group", { name: "Chord", exact: true }),
  ).toHaveCount(0);
  await edit.getByRole("button", { name: "Close dialog" }).click();
  await edit.getByRole("button", { name: "Discard changes" }).click();
  await expect(edit).toBeHidden();
  await expect(library.getByText("4/4 • IV V")).toBeVisible();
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
