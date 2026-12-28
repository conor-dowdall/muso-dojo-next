import { describe, expect, it } from "vitest";
import {
  getAppThemeChoice,
  normalizeAppThemePreference,
} from "@/data/appThemes";

describe("app themes", () => {
  it("normalizes only persisted app theme names", () => {
    expect(normalizeAppThemePreference("ocean")).toBe("ocean");
    expect(normalizeAppThemePreference("system")).toBeUndefined();
    expect(normalizeAppThemePreference("not-a-theme")).toBeUndefined();
  });

  it("uses System as the visible choice when no explicit theme is stored", () => {
    expect(getAppThemeChoice(undefined)).toBe("system");
  });
});
