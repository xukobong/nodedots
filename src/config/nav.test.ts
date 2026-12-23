import { describe, expect, it } from "vitest";
import { plannedPages, roadmap } from "@/content/roadmap";
import { rules } from "@/content/rules";
import { availabilityLabel } from "./availability";
import { allNavItems, directItems, footerColumns, getNavBadge, navGroups, useCaseItems } from "./nav";

describe("navigation config", () => {
  it("has complete entries with unique IDs within each group", () => {
    for (const group of navGroups) {
      expect(new Set(group.items.map(item => item.id)).size).toBe(group.items.length);
      for (const item of group.items) {
        expect(item.group).toBe(group.id);
        for (const text of [item.label, item.description, item.icon]) expect(text).toBeTruthy();
      }
    }
  });

  it("uses only real scoped destinations, not auth or future verticals", () => {
    for (const item of allNavItems) expect(item.href).toMatch(/^(\/|https:\/\/x\.com\/nodedots$|https:\/\/www\.linkedin\.com\/company\/nodedots\/$)/);
    expect(navGroups.slice(0, 3).map(group => group.label)).toEqual(["Product", "Use cases", "Resources"]);
    expect(directItems.map(item => item.label)).toEqual(["Docs", "Pricing"]);
    expect(allNavItems.map(item => item.label).join(" ")).not.toMatch(/NodeDots (Apply|Contracts|Research|Business|Verify|Decisions)|Log in|Sign up/);
  });

  it("only lists use cases a released rule covers", () => {
    const anchors = rules.map(rule => `/doc/rules#${rule.id}`);
    for (const item of useCaseItems) {
      expect(anchors).toContain(item.href);
      expect(item.status).toBe("live");
    }
  });

  it("badges exactly what is not available yet, and sends early access to the signup", () => {
    for (const item of allNavItems) {
      expect(getNavBadge(item)).toBe(item.status === "live" ? null : availabilityLabel[item.status]);
      if (item.status === "early") expect(item.href).toBe("/waitlist");
    }
  });

  it("keeps planned work out of the menus, with a page for each roadmap link", () => {
    const linked = [...allNavItems.map(item => item.href), ...footerColumns.flatMap(column => column.links.map(link => link.href))];
    expect(linked.filter(href => href.startsWith("/product/"))).toEqual([]);
    expect(plannedPages.map(page => page.href)).toEqual(roadmap.flatMap(item => item.status === "planned" && item.href ? [item.href] : []));
  });
});
