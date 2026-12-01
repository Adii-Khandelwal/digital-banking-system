import type { Shape, StatusInfo } from "@/lib/status";

export function Mark({ shape }: { shape: Shape }) {
  return <span className={`mark ${shape}`} aria-hidden="true" />;
}

/** A shape and a word; colour only adds to it. */
export default function StatusMark({ info }: { info: StatusInfo }) {
  return (
    <span className={`status${info.attention ? " attention" : ""}`}>
      <Mark shape={info.shape} />
      {info.label}
    </span>
  );
}
