import Guilloche, { Microprint } from "./Guilloche";
import EmptyArt, { type EmptyKind } from "./EmptyArt";

/**
 * A whole page for a state that is not the usual one (not found, a fault, no connection): a short label, one honest sentence,
 * what to do, and a large engraved seal drawn from `seed`. Used by not-found, the error boundary and the offline page.
 */
export default function StatePage({ label, title, children, seed, kind = "notfound" }: { label: string; title: string; children: React.ReactNode; seed: string; kind?: EmptyKind }) {
  return (
    <main id="main" className="page state-page">
      <div className="grid state-grid">
        <div className="state-words">
          <p className="label">{label}</p>
          <h1 className="display state-title">{title}</h1>
          {children}
        </div>
        <div className="state-art" aria-hidden="true">
          <Guilloche variant="waves" seed={seed} density={1.1} />
          <span className="state-seal">
            <EmptyArt kind={kind} size={260} bare />
          </span>
          <Microprint id={`state-mp-${seed}`} className="state-micro" />
        </div>
      </div>
    </main>
  );
}
