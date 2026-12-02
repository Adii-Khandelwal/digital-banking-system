import styles from "./Skeleton.module.css";

/** Stands in for a client-loaded part at its final size, so nothing shifts when the data arrives. */
export default function Skeleton({ w = "100%", h = 20, mt = 0 }: { w?: number | string; h?: number; mt?: number }) {
  return <span className="skeleton" style={{ width: w, height: h, marginTop: mt }} aria-hidden="true" />;
}

/** Statement rows: left column of two lines, amount on the right. */
export function LedgerSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className={styles.ledger}>
      <div className={styles.head} aria-hidden="true" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={styles.row}>
          <div className={styles.left}>
            <Skeleton w={i % 2 ? "38%" : "52%"} h={18} />
            <Skeleton w="26%" h={14} mt={8} />
          </div>
          <Skeleton w={84} h={18} />
        </div>
      ))}
    </div>
  );
}
