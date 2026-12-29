import { describe, expect, it } from "vitest";
import { transposeNote } from "@/utils/music-theory/transposeNote";

describe("transposeNote", () => {
  it("keeps a note's place in the key, spelled for the new one", () => {
    expect(transposeNote("A", "G", "B")).toBe("C♯");
    expect(transposeNote("B♭", "C", "D")).toBe("C");
    expect(transposeNote("B", "G", "A♭")).toBe("C");
    expect(transposeNote("F♯", "D", "E♭")).toBe("G");
    expect(transposeNote("E♭", "C", "G♭")).toBe("B𝄫");
  });

  it("comes back to where it started", () => {
    for (const key of ["D♭", "E", "F♯", "B♭"] as const) {
      const moved = transposeNote("E♭", "G", key);
      expect(transposeNote(moved, key, "G")).toBe("E♭");
    }
  });
});
