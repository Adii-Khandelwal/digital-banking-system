import { useId } from "react";

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: string;
  error?: string | null;
  /** A currency prefix inside the box. */
  prefix?: string;
}

/** A labelled input with its hint and error wired up for screen readers. */
export default function Field({ label, hint, error, prefix, ...input }: Props) {
  const id = useId();
  const described = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  const box = <input id={id} aria-invalid={error ? true : undefined} aria-describedby={described} {...input} />;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {prefix ? (
        <div className="amount-input">
          <span aria-hidden="true">{prefix}</span>
          {box}
        </div>
      ) : (
        box
      )}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
