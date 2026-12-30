"use client";

import { Check } from "lucide-react";
import { type Ref } from "react";
import { Button } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { NamedLibraryItemField } from "./NamedLibraryItemField";

interface NamedLibraryItemSaveFieldProps {
  disabled: boolean;
  label: string;
  saveAriaLabel: string;
  saveLabel?: string;
  value: string;
  errorMessage?: string;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
}

export function NamedLibraryItemSaveField({
  disabled,
  saveAriaLabel,
  saveLabel,
  ...fieldProps
}: NamedLibraryItemSaveFieldProps) {
  return (
    <NamedLibraryItemField
      {...fieldProps}
      action={
        saveLabel ? (
          <Button
            aria-label={saveAriaLabel}
            disabled={disabled}
            label={saveLabel}
            shouldYield={false}
            size="lg"
            type="submit"
          />
        ) : (
          <IconButton
            aria-label={saveAriaLabel}
            disabled={disabled}
            icon={<Check />}
            shouldYield={false}
            size="lg"
            type="submit"
          />
        )
      }
    />
  );
}
