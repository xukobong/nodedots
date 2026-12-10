import type { ReactNode } from "react";
import { Header } from "./navigation/header";
import { Footer } from "./navigation/footer";

/* Building blocks shared by every page in the "Connect the dots" design. */

export type Availability = "live" | "early" | "planned" | "exploring" | "tba";
const availabilityLabel: Record<Availability, string> = {
  live: "Available now",
  early: "Early access",
  planned: "Planned",
  exploring: "Exploring",
  tba: "To be announced",
};

export function Status({ kind, children }: { kind: Availability; children?: ReactNode }) {
  const tone = kind === "live" ? "live" : kind === "early" ? "early" : "planned";
  return <span className={`cx-status cx-status-${tone}`}>{children ?? availabilityLabel[kind]}</span>;
}

export function PageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className="cx-page">
      <Header />
      <main id="main" className={className}>{children}</main>
      <Footer />
    </div>
  );
}

export function PageHero({ title, lead, status, children }: { title: ReactNode; lead?: ReactNode; status?: Availability; children?: ReactNode }) {
  return (
    <section className="cx-page-hero">
      {status && <Status kind={status} />}
      <h1>{title}</h1>
      {lead && <p className="cx-lead">{lead}</p>}
      {children}
    </section>
  );
}

export function Section({ id, title, lead, status, children }: { id?: string; title: ReactNode; lead?: ReactNode; status?: Availability; children?: ReactNode }) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section className="cx-section" id={id} aria-labelledby={headingId}>
      <header className="cx-section-head">
        {status && <Status kind={status} />}
        <h2 id={headingId}>{title}</h2>
        {lead && <p>{lead}</p>}
      </header>
      {children}
    </section>
  );
}

export function CtaBand({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <section className="cx-final" aria-label="Get started">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A list of items with their availability, used by the home page, roadmap and early access. */
export function AvailabilityList({ items }: { items: readonly { status: Availability; name: string; text: string; href?: string }[] }) {
  return (
    <ul className="cx-roadmap">
      {items.map(item => (
        <li key={item.name}>
          <Status kind={item.status} />
          <h3>{item.href ? <a href={item.href}>{item.name}</a> : item.name}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}
