import { Button } from "@/components/ui/buttons/Button";
import styles from "./FollowArrangementButton.module.css";

/** Takes one setting from the song again, in place of a choice made here. */
export function FollowArrangementButton({
  isOn,
  setting,
  onSelect,
}: {
  isOn: boolean;
  setting: string;
  onSelect: () => void;
}) {
  return (
    <Button
      aria-label={`${setting}: Follow Arrangement`}
      className={styles.follow}
      label="Follow Arrangement"
      selected={isOn}
      size="sm"
      onClick={onSelect}
    />
  );
}
