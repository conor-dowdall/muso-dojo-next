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
