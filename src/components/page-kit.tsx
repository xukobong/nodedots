import type { ReactNode } from "react";
import { availabilityLabel, type Availability } from "@/config/availability";
import { Header } from "./navigation/header";
import { Footer } from "./navigation/footer";

/* Building blocks shared by every page in the "Connect the dots" design. */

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

/** Items with their availability. Pass showStatus={false} where the heading already says it. */
export function AvailabilityList({ items, showStatus = true }: { showStatus?: boolean; items: readonly { status: Availability; name: string; text: string; href?: string }[] }) {
  return (
    <ul className={`cx-roadmap ${showStatus ? "" : "cx-roadmap-plain"}`}>
      {items.map(item => (
        <li key={item.name}>
          {showStatus && <Status kind={item.status} />}
          <h3>{item.href ? <a href={item.href}>{item.name}</a> : item.name}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}
