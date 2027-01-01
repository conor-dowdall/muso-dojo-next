import styles from "./ChordSymbol.module.css";

/**
 * A chord as its numeral and what follows it. A phone puts the second part on a
 * line of its own, where "m(add9)" needs only "add9" below a small numeral.
 */
export function ChordSymbol({ symbol }: { symbol: string }) {
  const numeral = /^[♭♯]?[IVX]+/i.exec(symbol)?.[0] ?? symbol;
  const suffix = symbol.slice(numeral.length);
  const added = /^m\((.+)\)$/.exec(suffix)?.[1];

  return (
    <>
      <span>{numeral}</span>
      {suffix ? (
        <span className={styles.suffix}>
          {added ? (
            <>
              <span className={styles.joiner}>m(</span>
              {added}
              <span className={styles.joiner}>)</span>
            </>
          ) : (
            suffix
          )}
        </span>
      ) : null}
    </>
  );
}
