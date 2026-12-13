import { footerColumns, githubProject, navActions, navText, type NavIcon as IconName } from "@/config/nav";
import { Mark } from "../site-header";
import { NavIcon } from "./nav-icon";

const socialLinks: { href: string; label: string; icon: IconName }[] = [
  { href: githubProject.href, label: githubProject.description, icon: "github" },
  { href: navActions.social.href, label: navActions.social.description, icon: "x" },
  { href: navActions.linkedin.href, label: navActions.linkedin.description, icon: "linkedin" },
];
const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export function Footer() {
  return <footer className="nd-footer">
    <div className="nd-footer-main">
      <div className="nd-footer-identity">
        <a className="brand" href="/" aria-label={navText.home}><Mark /><span>{navText.brand}</span></a>
        <p className="nd-footer-tagline">{navText.tagline}</p>
        <p>{navText.footerSummary}</p>
      </div>
      <nav className="nd-footer-columns" aria-label={navText.footer}>{footerColumns.map(column => <div key={column.id}><h2>{column.label}</h2><ul>{column.links.map(link => <li key={link.href}><a href={link.href} {...(link.external ? external : {})}>{link.label}</a></li>)}</ul></div>)}</nav>
    </div>
    <div className="nd-footer-bottom">
      <p>© {new Date().getFullYear()} {navText.copyright}. {navText.license}</p>
      <ul className="nd-footer-social">{socialLinks.map(link => <li key={link.icon}><a href={link.href} aria-label={link.label} title={link.label} {...external}><NavIcon name={link.icon} /></a></li>)}</ul>
    </div>
  </footer>;
}
