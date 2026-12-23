import type { ReactNode } from "react";

/** Renders `code` and [link](/path) in documentation strings. */
export function DocText({ children }: { children: string }) {
  return children.split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((part, index): ReactNode => {
    if (part.startsWith("`")) {
      const code = part.slice(1, -1);
      // Short names such as --staged stay on one line; long commands may wrap.
      return <code key={index} className={code.length <= 24 ? "doc-code-short" : undefined}>{code}</code>;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return link ? <a key={index} href={link[2]}>{link[1]}</a> : part;
  });
}

export function DocTable({ label, columns, rows }: { label: string; columns: string[]; rows: string[][] }) {
  return (
    // Focusable so keyboard users can scroll a table wider than the screen.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="doc-table" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>
          {rows.map(row => (
            <tr key={row[0]}>
              {row.map((cell, index) => index === 0
                ? <th key={index} scope="row"><DocText>{cell}</DocText></th>
                : <td key={index} data-label={columns[index]}><DocText>{cell}</DocText></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DocContents({ items }: { items: { id: string; title: string }[] }) {
  return (
    <nav className="doc-toc" aria-label="On this page">
      <span>On this page</span>
      <ul>{items.map(item => <li key={item.id}><a href={`#${item.id}`}>{item.title}</a></li>)}</ul>
    </nav>
  );
}
