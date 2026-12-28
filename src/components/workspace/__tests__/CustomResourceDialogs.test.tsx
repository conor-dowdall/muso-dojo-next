import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CustomTuningsDialog } from "@/components/fretboard-tuning/CustomTuningsDialog";

const templatePicker = 'aria-label="Choose instrument template.';

describe("CustomTuningsDialog", () => {
  it("offers an instrument template picker only when managing tunings", () => {
    const chooseMarkup = renderToStaticMarkup(
      <CustomTuningsDialog
        instrument="guitar"
        isOpen
        mode="choose"
        seedOpenMidiNotes={[40, 45, 50, 55, 59, 64]}
        onClose={() => undefined}
        onSelect={() => undefined}
      />,
    );
    const manageMarkup = renderToStaticMarkup(
      <CustomTuningsDialog isOpen mode="manage" onClose={() => undefined} />,
    );

    expect(chooseMarkup).not.toContain(templatePicker);
    expect(manageMarkup).toContain(templatePicker);
  });
});
