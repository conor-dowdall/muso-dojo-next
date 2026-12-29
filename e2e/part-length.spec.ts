import { expect, test } from "@playwright/test";
import { expectWorkspacePersisted } from "./fixtures/dojo";

test("builds a beat that sets its Part's length, then hands it back", async ({
  page,
}) => {
  await page.goto("/dojo");
  await page
    .getByRole("button", { name: "Add to session", exact: true })
    .click();
  await page.getByRole("button", { name: /^(Add|Remove|Use) Rhythm/ }).click();
  await page.getByRole("button", { name: "Add Part", exact: true }).click();

  const drums = page.getByRole("group", { name: "Rhythm controls" });
  const theory = page.getByLabel(/^Rhythm theory/);
  await expect(theory).toHaveAccessibleName(/4\/4.*Follows Session/);

  await drums.getByRole("button", { name: /^Add one beat/ }).click();
  await expect(theory).toHaveAccessibleName(/5\/4.*Sets Part Length/);
  await expect(
    page.getByRole("button", { name: /Current Part length: 5 Beats/ }),
  ).toBeVisible();

  for (let beats = 5; beats > 2; beats -= 1) {
    await drums.getByRole("button", { name: /^Remove one beat/ }).click();
  }
  await drums
    .getByRole("button", { name: "Use 3 subdivisions per beat" })
    .click();
  await expect(theory).toHaveAccessibleName(/6\/8. Compound Duple/);
  await expectWorkspacePersisted(page, (snapshot) =>
    Object.values(snapshot.sessions).some(({ parts }) =>
      parts.some(({ modules }) =>
        modules.some(
          (module) => module.type === "rhythm" && module.beats === 2,
        ),
      ),
    ),
  );

  await page
    .getByRole("button", { name: /Current Part length: 2 Beats/ })
    .click();
  const playback = page.getByRole("dialog", { name: /Playback/ });
  await playback
    .getByRole("button", {
      name: "Part Length. Current: 6/8, set by Rhythm 1",
    })
    .click();
  await playback.getByRole("button", { name: /^Session 4\/4/ }).click();
  await expect(
    playback.getByRole("button", {
      name: "Part Length. Current: 4/4, set by Session",
    }),
  ).toBeVisible();
  await playback.getByRole("button", { name: "Close", exact: true }).click();
  await expect(theory).toHaveAccessibleName(/4\/4.*Follows Session/);
});

test("builds a 9/8 beat from eighth notes", async ({ page }) => {
  await page.goto("/dojo");
  await page
    .getByRole("button", { name: "Add to session", exact: true })
    .click();
  await page.getByRole("button", { name: /^(Add|Remove|Use) Rhythm/ }).click();
  await page.getByRole("button", { name: "Add Part", exact: true }).click();

  const drums = page.getByRole("group", { name: "Rhythm controls" });
  const theory = page.getByLabel(/^Rhythm theory/);
  await drums.getByRole("button", { name: "Count eighth notes" }).click();
  await expect(theory).toHaveAccessibleName(/8\/8.*Sets Part Length/);
  await drums.getByRole("button", { name: /^Add one beat/ }).click();
  await expect(theory).toHaveAccessibleName(/9\/8. Compound Triple/);
  await drums.getByRole("button", { name: "Group beats as 2+2+2+3" }).click();
  await expect(theory).toHaveAccessibleName(/9\/8. Additive/);
  await expectWorkspacePersisted(page, (snapshot) =>
    Object.values(snapshot.sessions).some(({ parts }) =>
      parts.some(({ modules }) =>
        modules.some(
          (module) =>
            module.type === "rhythm" &&
            module.beatEighths === 1 &&
            module.beats === 9,
        ),
      ),
    ),
  );

  await page.reload();
  await expect(theory).toHaveAccessibleName(/9\/8. Additive/);
  for (let beats = 9; beats < 12; beats += 1) {
    await drums.getByRole("button", { name: /^Add one beat/ }).click();
  }
  await expect(
    drums.getByRole("button", { name: /^Add one beat/ }),
  ).toBeDisabled();
  await drums.getByRole("button", { name: "Count quarter notes" }).click();
  await expect(theory).toHaveAccessibleName(/3\/4 × 2/);
});

test("plays a whole scale instead of cutting it off", async ({ page }) => {
  await page.goto("/dojo");
  await page
    .getByRole("button", { name: "Add to session", exact: true })
    .click();
  await page.getByRole("button", { name: /^(Add|Remove|Use) Looper/ }).click();
  await page.getByRole("button", { name: "Add Part", exact: true }).click();

  const length = page.getByLabel(/^Exercise length: /);
  const wholeExercise = page.getByRole("button", {
    name: "Play the whole exercise in this Part",
  });
  await expect(length).toHaveText(/^4 of \d+ Beats$/);
  const beats = /of (\d+)/.exec((await length.textContent()) ?? "")![1];

  await wholeExercise.click();
  await expect(length).toHaveText(`${beats} Beats`);
  await expect(page.getByText("Sets Part Length")).toBeVisible();
  await page
    .getByRole("button", {
      name: new RegExp(`Current Part length: ${beats} Beats`),
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: `Part Length. Current: ${beats} Beats, set by Looper 1`,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await wholeExercise.click();
  await expect(length).toHaveText(`4 of ${beats} Beats`);
});
