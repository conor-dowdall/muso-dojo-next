import { type ReactNode, useId } from "react";
import { Heading } from "@/components/ui/typography/Heading";
import { Text } from "@/components/ui/typography/Text";
import styles from "./SettingGroup.module.css";

/**
 * A setting with a few short choices, all in view, so that changing it takes
 * one press and moves nothing. Long lists and fine detail belong in a
 * DisclosureList instead.
 */
export function SettingGroup({
  actions,
  children,
  details,
  headingLevel = "h3",
  label,
  note,
}: {
  /** Sits beside the name, for what changes the choices as a whole. */
  actions?: ReactNode;
  children: ReactNode;
  /** Finer settings that only the current choice has. */
  details?: ReactNode;
  headingLevel?: "h3" | "h4";
  label: string;
  /** Says more about the current choice. Its line is kept for all of them. */
  note?: string;
}) {
  const labelId = useId();

  return (
    <section aria-labelledby={labelId} className={styles.group}>
      <div className={styles.header}>
        <Heading as={headingLevel} id={labelId} size="xs" variant="muted">
          {label}
        </Heading>
        {actions}
      </div>
      {children}
      {note === undefined ? null : (
        <Text as="p" className={styles.note} size="xs" variant="muted">
          {note}
        </Text>
      )}
      {details}
    </section>
  );
}
