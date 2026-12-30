"use client";

import { type FocusEventHandler, type ReactNode, type Ref, useId } from "react";
import fieldStyles from "@/components/ui/control-field/ControlField.module.css";
import { Text } from "@/components/ui/typography/Text";
import styles from "./NamedLibraryItemField.module.css";

interface NamedLibraryItemFieldProps {
  /** A save button beside the field, where it is not saved elsewhere. */
  action?: ReactNode;
  errorMessage?: string;
  inputRef?: Ref<HTMLInputElement>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: FocusEventHandler<HTMLInputElement>;
}

export function NamedLibraryItemField({
  action,
  errorMessage,
  inputRef,
  label,
  value,
  onChange,
  onFocus,
}: NamedLibraryItemFieldProps) {
  const inputId = useId();
  const messageId = useId();

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={inputId}>
        {label}
      </label>
      <div className={styles.control}>
        <input
          aria-describedby={errorMessage ? messageId : undefined}
          aria-invalid={Boolean(errorMessage) || undefined}
          autoComplete="off"
          className={`${fieldStyles.surface} ${fieldStyles.text} ${styles.input}`}
          id={inputId}
          ref={inputRef}
          placeholder={label}
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          onFocus={onFocus}
        />
        {action}
      </div>
      {errorMessage ? (
        <Text
          as="span"
          className={styles.message}
          id={messageId}
          size="xs"
          variant="muted"
        >
          {errorMessage}
        </Text>
      ) : null}
    </div>
  );
}
