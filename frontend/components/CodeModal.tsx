"use client";

import { useEffect, useRef, useState } from "react";
import s from "./CodeModal.module.css";

/** Shows the one-time code in a dialog with a Copy button, for the preview (and for development builds that expose it). */
export default function CodeModal({ code, onClose }: { code: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const digits = useRef<HTMLParagraphElement>(null);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("yes");
      setTimeout(() => setCopied("no"), 2000);
    } catch {
      // some browsers block the clipboard: select the digits so the reader can copy them by hand
      const r = document.createRange();
      if (digits.current) r.selectNodeContents(digits.current);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
      setCopied("failed");
    }
  };

  const grouped = `${code.slice(0, 3)} ${code.slice(3)}`;
  return (
    <dialog ref={ref} className={s.dialog} aria-labelledby="code-h" onClose={onClose}>
      <p className="label">Your one-time code</p>
      <h2 id="code-h" className={s.title}>
        Here is your code
      </h2>
      <p className={s.hint}>In a real bank this would arrive by text or email. Here it is, so you can try the next step. Copy it, close this, and paste it into the boxes.</p>
      <p ref={digits} className={s.code} aria-label={code.split("").join(" ")}>
        {grouped}
      </p>
      <div className={s.actions}>
        <button type="button" className="cta" onClick={copy}>
          {copied === "yes" ? "Copied" : "Copy code"}
        </button>
        <button type="button" className="text-button" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>
      <p className={s.status} role="status">
        {copied === "yes" ? "Code copied." : copied === "failed" ? "Your browser would not copy it. The code is selected, so copy it with your keyboard." : ""}
      </p>
    </dialog>
  );
}
