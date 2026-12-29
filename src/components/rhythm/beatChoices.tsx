import { createLucideIcon, Music2, Music3 } from "lucide-react";
import { type BeatEighths } from "@/utils/rhythm/meterTheory";

/** Lucide's quarter note, with a dot. */
const DottedMusic3 = createLucideIcon("music-3-dotted", [
  ["circle", { cx: "10", cy: "18", key: "head", r: "4" }],
  ["path", { d: "M14 18V2", key: "stem" }],
  [
    "circle",
    { cx: "19", cy: "18", fill: "currentColor", key: "dot", r: "0.75" },
  ],
]);

/** The beats a drum module can count, in words short enough for a button. */
export const beatChoices = {
  1: { icon: <Music2 />, name: "Eighths" },
  2: { icon: <Music3 />, name: "Quarters" },
  3: { icon: <DottedMusic3 />, name: "Dotted" },
} as const satisfies Record<
  BeatEighths,
  { icon: React.ReactNode; name: string }
>;
