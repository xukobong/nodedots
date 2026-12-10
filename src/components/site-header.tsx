"use client";

export function Mark() {
  // A solid N whose diagonal swells into a node. Matches public/brand.
  return (
    <svg viewBox="4 4 40 40" aria-hidden="true" className="brand-mark" fill="currentColor">
      <path d="M6 6H14V42H6Z M34 6H42V42H34Z M6 6H14L42 42H34Z" />
      <circle cx="24" cy="24" r="7.5" />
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
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <g className="theme-sun" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5" />
        </g>
        <path
          className="theme-moon"
          d="M20 15A8 8 0 0 1 9 4A8 8 0 1 0 20 15Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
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
