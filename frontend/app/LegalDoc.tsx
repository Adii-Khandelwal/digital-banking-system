import Link from "next/link";
import s from "./legal.module.css";

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

/** A long-form reading page: serif title, a quiet contents list beside it on wide screens, plain sections. */
export default function LegalDoc({ title, summary, sections, other }: { title: string; summary: string; sections: LegalSection[]; other: { href: string; label: string } }) {
  return (
    <main className={`page ${s.doc}`}>
      <header className={`${s.head} fade-in`}>
        <h1 className="page-title">{title}</h1>
        <p className={s.summary}>{summary}</p>
      </header>

      <div className={s.layout}>
        <nav className={s.toc} aria-label={`In ${title}`}>
          <p className={s.tocHead}>On this page</p>
          <ol>
            {sections.map((x) => (
              <li key={x.id}>
                <a href={`#${x.id}`}>{x.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        <article className={s.article}>
          {sections.map((x) => (
            <section key={x.id} id={x.id} className={s.sec} aria-labelledby={`${x.id}-h`}>
              <h2 id={`${x.id}-h`}>{x.title}</h2>
              <div className={s.body}>{x.body}</div>
            </section>
          ))}
          <p className={s.other}>
            <Link href={other.href}>{other.label}</Link>
          </p>
        </article>
      </div>
    </main>
  );
}
