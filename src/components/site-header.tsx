"use client";

import { useId } from "react";
import { Icon } from "./icons";

export function Mark() {
  // "Trace": a solid block with a node and its edge cut through to the
  // corner. Matches public/brand. The mask id is unique per instance.
  const mask = `nd-trace-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="4 4 40 40" aria-hidden="true" className="brand-mark">
      <defs>
        <mask id={mask}>
          <rect width="48" height="48" fill="#fff" />
          <circle cx="19.5" cy="28.5" r="9" fill="#000" />
          <path d="M19.5 28.5L44 4" stroke="#000" strokeWidth="3" />
        </mask>
      </defs>
      <rect x="6" y="6" width="36" height="36" rx="9" fill="currentColor" mask={`url(#${mask})`} />
    </svg>
  );
}

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  document.documentElement.classList.toggle("dark", next === "dark");
  try {
    localStorage.setItem("nodedots-theme", next);
  } catch {
    // storage unavailable; theme still applies for this visit
  }
}

export function ThemeToggle() {
  return (
    <button
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label="Switch between light and dark theme"
      title="Switch between light and dark theme"
      type="button"
    >
      <Icon name="sun" className="theme-sun" />
      <Icon name="moon" className="theme-moon" />
    </button>
  );
}

export function SiteHeader({
  links,
  brandHref = "/",
}: {
  links: { href: string; label: string }[];
  /** Waitlist scope passes "/waitlist" so visitors never reach marketing. */
  brandHref?: string;
}) {
  return (
    <header className="site-header">
      <a className="brand" href={brandHref} aria-label="NodeDots home">
        <Mark />
        <span>NodeDots</span>
      </a>
      <nav aria-label="Site navigation">
        {links.map((link) => (
          <a key={link.href} className="nav-link" href={link.href}>
            {link.label}
          </a>
        ))}
        <ThemeToggle />
        <a className="nav-join" href="/waitlist">
          Join the waitlist
        </a>
      </nav>
    </header>
  );
}
