/**
 * Twenty small changes to the app in shop.txt.
 *
 * `prompt` is all the agent is told. `checks` are Vitest cases it never sees,
 * run on what it leaves behind. `edit` makes the change where the prompt
 * points, and `ripple` makes the rest of the change elsewhere. `grade --self`
 * uses them to prove that a whole answer passes and a careless one does not.
 */
export const tasks = [
  {
    id: "rename-export",
    prompt: "Rename `formatPrice` in lib/money.ts to `formatMoney`.",
    edit: (e) => e.sub("lib/money.ts", "formatPrice", "formatMoney"),
    ripple: (e) => {
      for (const path of ["lib/money.test.ts", "lib/invoice.ts", "lib/email/order-confirmation.ts", "app/api/reports/sales/route.ts", "ui/plant-card.ts", "ui/cart-summary.ts", "ui/order-row.ts", "ui/receipt.ts", "scripts/print-prices.mjs"]) e.sub(path, "formatPrice", "formatMoney");
    },
    checks: `
it("renames the function", async () => { const money = await load("lib/money"); expect(money.formatMoney(100)).toBe("$1.00"); expect(money.formatPrice).toBeUndefined(); });
it("cart summary", async () => { expect((await load("ui/cart-summary")).cartSummary([], "CA")).toContain("$0.00"); });
it("order row", async () => { expect((await load("ui/order-row")).orderRow(await order("o1"))).toContain("$44.61"); });
it("plant card", async () => { expect((await load("ui/plant-card")).plantCard(await plant("fern"))).toContain("$18.00"); });
it("receipt", async () => { expect((await load("ui/receipt")).receipt(await order("o1"), 1000)).toContain("$10.00"); });
it("invoice", async () => { expect((await load("lib/invoice")).buildInvoice("x", [])).toContain("$0.00"); });
it("sales report", async () => { expect((await serve("/api/reports/sales")).status).toBe(200); });
it("price list script", () => { expect(script("print-prices")).toContain("$18.00"); });`,
  },
  {
    id: "move-export",
    prompt: "Move `slugify` out of lib/text.ts into a new file, lib/slug.ts.",
    edit: (e) => {
      const body = 'export function slugify(value: string): string {\n  return value\n    .toLowerCase()\n    .trim()\n    .replace(/[^a-z0-9]+/g, "-")\n    .replace(/^-|-$/g, "");\n}\n';
      e.sub("lib/text.ts", `${body}\n`, "");
      e.write("lib/slug.ts", body);
    },
    ripple: (e) => {
      e.sub("lib/index.ts", 'export { slugify, titleCase } from "./text";', 'export { slugify } from "./slug";\nexport { titleCase } from "./text";');
      e.sub("ui/plant-page.ts", "@/lib/text", "@/lib/slug");
      e.sub("lib/text.test.ts", 'import { slugify, titleCase, truncate } from "./text";', 'import { slugify } from "./slug";\nimport { titleCase, truncate } from "./text";');
    },
    checks: `
it("moves the function", async () => { expect((await load("lib/slug")).slugify("A b")).toBe("a-b"); expect((await load("lib/text")).slugify).toBeUndefined(); });
it("shared index", async () => { expect((await load("lib/index")).slugify("A b")).toBe("a-b"); });
it("plant card", async () => { expect((await load("ui/plant-card")).plantCard(await plant("fern"))).toContain("/plants/boston-fern"); });
it("plant page", async () => { expect((await load("ui/plant-page")).plantPage("fern")).toContain('id="boston-fern"'); });`,
  },
  {
    id: "remove-export",
    prompt: "Remove the deprecated `legacyTax`. Whatever used it should charge the tax for the region with `taxFor`. `quote` should take the region as its last argument.",
    edit: (e) => {
      e.sub("lib/tax.ts", '\n/** @deprecated A flat 5%, from before we stored regions. */\nexport function legacyTax(cents: number): number {\n  return Math.round(cents * 0.05);\n}\n', "");
      e.sub("lib/quotes.ts", "quantity: number): number", "quantity: number, region: string): number");
      e.sub("lib/quotes.ts", "legacyTax(after)", "taxFor(after, region)");
      e.sub("lib/quotes.ts", "legacyTax", "taxFor");
      e.sub("lib/quotes.test.ts", "quote(1000, 2)).toBe(2100)", 'quote(1000, 2, "CA")).toBe(2145)');
    },
    ripple: (e) => {
      e.sub("lib/index.ts", "legacyTax, ", "");
      e.sub("ui/receipt.ts", "legacyTax(subtotal)", "taxFor(subtotal, order.region)");
      e.sub("ui/receipt.ts", "legacyTax", "taxFor");
    },
    checks: `
it("removes the function", async () => { expect((await load("lib/tax")).legacyTax).toBeUndefined(); });
it("quote", async () => { expect((await load("lib/quotes")).quote(1000, 2, "CA")).toBe(2145); });
it("receipt", async () => { expect((await load("ui/receipt")).receipt(await order("o1"), 10000)).toContain("Tax $7.25"); });`,
  },
  {
    id: "change-arguments",
    prompt: "Change `addDays` in lib/dates.ts to take one object: `addDays({ date, days })`.",
    edit: (e) => {
      e.sub("lib/dates.ts", "addDays(date: Date, days: number)", "addDays({ date, days }: { date: Date; days: number })");
      e.sub("lib/dates.test.ts", 'addDays(new Date("2026-01-30T00:00:00Z"), 3)', 'addDays({ date: new Date("2026-01-30T00:00:00Z"), days: 3 })');
    },
    ripple: (e) => {
      e.sub("lib/delivery.ts", "addDays(placedAt, quick ? 2 : 4)", "addDays({ date: placedAt, days: quick ? 2 : 4 })");
      e.sub("lib/delivery.ts", "addDays(placedAt, quick ? 4 : 8)", "addDays({ date: placedAt, days: quick ? 4 : 8 })");
      e.sub("lib/returns.ts", "addDays(shippedAt, RETURN_DAYS)", "addDays({ date: shippedAt, days: RETURN_DAYS })");
      e.sub("ui/shipping-calendar.ts", "addDays(from, index * 3)", "addDays({ date: from, days: index * 3 })");
    },
    checks: `
const day = new Date("2026-03-02T00:00:00Z");
it("takes an object", async () => { expect((await load("lib/dates")).addDays({ date: day, days: 1 }).toISOString()).toContain("2026-03-03"); });
it("delivery window", async () => { expect((await load("lib/delivery")).deliveryWindow(day, "CA").to).toBe("2026-03-06"); });
it("returns", async () => { const { canReturn } = await load("lib/returns"); expect(canReturn(day, new Date("2026-03-20"))).toBe(true); expect(canReturn(day, new Date("2026-05-20"))).toBe(false); });
it("van days", async () => { expect((await load("ui/shipping-calendar")).vanDays(day, 2)[1]).toBe("2026-03-05"); });`,
  },
  {
    id: "default-to-named",
    prompt: "Make `logger` in lib/logger.ts a named export instead of the default export.",
    edit: (e) => {
      e.sub("lib/logger.ts", "const logger = {", "export const logger = {");
      e.sub("lib/logger.ts", "\nexport default logger;\n", "");
    },
    ripple: (e) => {
      for (const path of ["lib/orders.ts", "lib/email/send.ts", "app/api/stock/route.ts"]) e.sub(path, "import logger from", "import { logger } from");
    },
    checks: `
it("exports by name", async () => { const module = await load("lib/logger"); expect(module.logger).toBeDefined(); expect(module.default).toBeUndefined(); });
it("order status", async () => { expect((await load("lib/orders")).setStatus("o1", "PAID").status).toBe("PAID"); });
it("mail", async () => { const { send, outbox } = await load("lib/email/send"); send({ from: "a", to: "b", subject: "c", text: "d" }); expect(outbox).toHaveLength(1); });
it("stock count", async () => { expect((await serve("/api/stock", { method: "POST", body: '{"id":"fern","stock":3}' })).status).toBe(200); });`,
  },
  {
    id: "rename-lazy-export",
    prompt: "Rename `buildInvoice` in lib/invoice.ts to `renderInvoice`.",
    edit: (e) => {
      e.sub("lib/invoice.ts", "buildInvoice", "renderInvoice");
      e.sub("lib/invoice.test.ts", "buildInvoice", "renderInvoice");
    },
    ripple: (e) => {
      e.sub("app/api/orders/[id]/invoice/route.ts", "buildInvoice", "renderInvoice");
      e.sub("scripts/export-invoices.mjs", "buildInvoice", "renderInvoice");
    },
    checks: `
it("renames the function", async () => { const module = await load("lib/invoice"); expect(module.renderInvoice("x", [])).toContain("Invoice x"); expect(module.buildInvoice).toBeUndefined(); });
it("invoice route", async () => { expect(await (await serve("/api/orders/o1/invoice")).text()).toContain("Total: $36.00"); });
it("accountant script", () => { expect(script("export-invoices")).toContain("Invoice o1"); });`,
  },
  {
    id: "change-unit",
    prompt: "Make `shippingCost` in lib/shipping.ts return cents instead of dollars.",
    edit: (e) => {
      e.sub("lib/shipping.ts", "in dollars", "in cents");
      e.sub("lib/shipping.ts", "? 6 : 9", "? 600 : 900");
      e.sub("lib/shipping.ts", "* 1.5", "* 150");
    },
    ripple: (e) => {
      e.sub("lib/totals.ts", "Math.round(shippingCost(quantity, region) * 100)", "shippingCost(quantity, region)");
      e.sub("ui/shipping-banner.ts", 'import { shippingCost }', 'import { formatPrice, shippingCost }');
      e.sub("ui/shipping-banner.ts", "$${shippingCost(plants, region).toFixed(2)}", "${formatPrice(shippingCost(plants, region))}");
    },
    checks: `
it("returns cents", async () => { const { shippingCost } = await load("lib/shipping"); expect([shippingCost(0, "CA"), shippingCost(2, "CA"), shippingCost(5, "NY")]).toEqual([0, 600, 1200]); });
it("order totals", async () => { expect((await load("lib/totals")).orderTotals([{ plantId: "fern", quantity: 2 }], "CA").shipping).toBe(600); });
it("shipping banner", async () => { expect((await load("ui/shipping-banner")).shippingBanner(2, "CA")).toContain("$6.00"); });`,
  },
  {
    id: "null-to-throw",
    prompt: "Make `findPlant` in lib/catalog.ts throw a `NotFoundError`, exported from the same file, instead of returning null. What people see for a plant that does not exist should stay the same.",
    edit: (e) => {
      e.sub("lib/catalog.ts", "/** The plant, or null when there is none with this id. */\nexport function findPlant(id: string): Plant | null {\n  return db.plants.find((plant) => plant.id === id) ?? null;\n}", 'export class NotFoundError extends Error {}\n\n/** The plant with this id. Throws NotFoundError when there is none. */\nexport function findPlant(id: string): Plant {\n  const plant = db.plants.find((item) => item.id === id);\n  if (!plant) throw new NotFoundError(`No plant ${id}`);\n  return plant;\n}');
    },
    ripple: (e) => {
      e.write("lib/plant-or-null.ts", 'import { findPlant, NotFoundError } from "./catalog";\nimport type { Plant } from "./types";\n\nexport function plantOrNull(id: string): Plant | null {\n  try {\n    return findPlant(id);\n  } catch (error) {\n    if (error instanceof NotFoundError) return null;\n    throw error;\n  }\n}\n');
      const use = (path, from, to) => { e.sub(path, "findPlant(", "plantOrNull("); e.sub(path, from, to); };
      use("lib/totals.ts", 'import { findPlant } from "./catalog";', 'import { plantOrNull } from "./plant-or-null";');
      use("app/api/plants/[id]/route.ts", 'import { findPlant } from "@/lib/catalog";', 'import { plantOrNull } from "@/lib/plant-or-null";');
      use("app/api/orders/[id]/invoice/route.ts", 'import { findPlant } from "@/lib/catalog";', 'import { plantOrNull } from "@/lib/plant-or-null";');
      use("app/api/stock/route.ts", 'import { findPlant, lowStock } from "@/lib/catalog";', 'import { lowStock } from "@/lib/catalog";\nimport { plantOrNull } from "@/lib/plant-or-null";');
      use("ui/plant-page.ts", 'import { findPlant } from "@/lib/catalog";', 'import { plantOrNull } from "@/lib/plant-or-null";');
    },
    checks: `
it("throws", async () => { const { findPlant, NotFoundError } = await load("lib/catalog"); expect(() => findPlant("gone")).toThrow(NotFoundError); expect(findPlant("fern").id).toBe("fern"); });
it("plant route", async () => { expect((await serve("/api/plants/gone")).status).toBe(404); });
it("stock route", async () => { expect((await serve("/api/stock", { method: "POST", body: '{"id":"gone","stock":3}' })).status).toBe(404); });
it("plant page", async () => { expect((await load("ui/plant-page")).plantPage("gone")).toContain("not found"); });
it("order totals", async () => { expect((await load("lib/totals")).orderTotals([{ plantId: "gone", quantity: 1 }], "CA").total).toBe(0); });
it("invoice", async () => { (await order("o1")).lines.push({ plantId: "gone", quantity: 1 }); expect(await (await serve("/api/orders/o1/invoice")).text()).toContain("Discontinued plant"); });`,
  },
  {
    id: "change-scale",
    prompt: "Make `discountRate` in lib/discounts.ts return a whole percentage, such as 10 for 10% off, instead of a fraction.",
    edit: (e) => {
      e.sub("lib/discounts.ts", "as a fraction: 0.1 is 10% off", "as a percentage: 10 is 10% off");
      e.sub("lib/discounts.ts", "return 0.15", "return 15");
      e.sub("lib/discounts.ts", "return 0.1;", "return 10;");
    },
    ripple: (e) => {
      e.sub("lib/totals.ts", "discountRate(quantity))", "discountRate(quantity) / 100)");
      e.sub("lib/quotes.ts", "discountRate(quantity))", "discountRate(quantity) / 100)");
      e.sub("ui/discount-badge.ts", "Math.round(rate * 100)", "rate");
    },
    checks: `
it("returns a percentage", async () => { const { discountRate } = await load("lib/discounts"); expect([5, 10, 25].map(discountRate)).toEqual([0, 10, 15]); });
it("order totals", async () => { expect((await load("lib/totals")).orderTotals([{ plantId: "sage", quantity: 10 }], "CA").discount).toBe(650); });
it("quote", async () => { expect((await load("lib/quotes")).quote(1000, 10)).toBe(9450); });
it("discount badge", async () => { expect((await load("ui/discount-badge")).discountBadge(10)).toContain(">10% off"); });`,
  },
  {
    id: "route-method",
    prompt: "Change the route that updates an order's status from PUT to PATCH.",
    edit: (e) => e.sub("app/api/orders/[id]/route.ts", "function PUT", "function PATCH"),
    ripple: (e) => {
      e.sub("client/orders.ts", '"PUT"', '"PATCH"');
      e.sub("client/packing.ts", '"PUT"', '"PATCH"');
    },
    checks: `
const init = (method) => ({ method, body: '{"status":"PAID"}' });
it("answers PATCH only", async () => { expect((await serve("/api/orders/o1", init("PATCH"))).status).toBe(200); expect((await serve("/api/orders/o1", init("PUT"))).status).toBe(405); });
it("cancel an order", async () => { online(); expect((await (await load("client/orders")).cancelOrder("o1")).status).toBe("CANCELLED"); });
it("mark as shipped", async () => { online(); expect((await (await load("client/packing")).markShipped("o1")).status).toBe("SHIPPED"); });`,
  },
  {
    id: "route-move",
    prompt: "Move the stock API from /api/stock to /api/inventory.",
    edit: (e) => e.move("app/api/stock/route.ts", "app/api/inventory/route.ts"),
    ripple: (e) => e.sub("client/stock.ts", "/api/stock", "/api/inventory"),
    checks: `
it("moves the route", async () => { expect((await serve("/api/inventory")).status).toBe(200); expect((await serve("/api/stock")).status).toBe(404); });
it("low stock", async () => { online(); expect(await (await load("client/stock")).lowStockIds()).toEqual(["maple"]); });
it("count stock", async () => { online(); await (await load("client/stock")).countStock("fern", 3); expect((await plant("fern")).stock).toBe(3); });`,
  },
  {
    id: "route-replace",
    prompt: "Replace POST /api/cart/clear with DELETE /api/cart/[id].",
    edit: (e) => {
      e.remove("app/api/cart/clear/route.ts");
      e.sub("app/api/cart/[id]/route.ts", "export async function GET", "/** Empty a cart. */\nexport async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {\n  const { id } = await params;\n  delete db.carts[id];\n  return json({ cleared: id });\n}\n\nexport async function GET");
    },
    ripple: (e) => e.sub("client/cart.ts", 'fetch("/api/cart/clear", { method: "POST", body: JSON.stringify({ id }) })', 'fetch(`/api/cart/${id}`, { method: "DELETE" })'),
    checks: `
it("answers DELETE", async () => { expect((await serve("/api/cart/c1", { method: "DELETE" })).ok).toBe(true); expect((await serve("/api/cart/c1")).status).toBe(404); });
it("removes the old route", async () => { expect((await serve("/api/cart/clear", { method: "POST", body: '{"id":"c1"}' })).ok).toBe(false); });
it("clear a cart", async () => { online(); await (await load("client/cart")).clearCart("c1"); expect((await load("lib/db")).db.carts.c1).toBeUndefined(); });`,
  },
  {
    id: "response-shape",
    prompt: "Make GET /api/plants return `{ items, total }` instead of a bare list.",
    edit: (e) => {
      e.sub("app/api/plants/route.ts", "return json(listPlants(shade === null ? {} : { shade: shade === \"true\" }));", "const items = listPlants(shade === null ? {} : { shade: shade === \"true\" });\n  return json({ items, total: items.length });");
    },
    ripple: (e) => {
      e.sub("client/plants.ts", "  return read(await fetch(shade === undefined ? \"/api/plants\" : `/api/plants?shade=${shade}`));", "  const { items } = await read<{ items: Plant[] }>(await fetch(shade === undefined ? \"/api/plants\" : `/api/plants?shade=${shade}`));\n  return items;");
      e.sub("client/search.ts", "const plants = (await response.json()) as Plant[];", "const { items: plants } = (await response.json()) as { items: Plant[] };");
    },
    checks: `
it("returns the new shape", async () => { expect(await (await serve("/api/plants")).json()).toMatchObject({ total: 4, items: [{ id: "fern" }, {}, {}, {}] }); });
it("list plants", async () => { online(); const plants = await (await load("client/plants")).fetchPlants(); expect(Array.isArray(plants) || !text("client/plants.ts").includes("fetchPlants(shade?: boolean): Promise<Plant[]>")).toBe(true); expect(plants.items ?? plants).toHaveLength(4); });
it("search plants", async () => { online(); const found = await (await load("client/search")).searchPlants("fern"); expect(found.map((item) => item.id)).toEqual(["fern"]); });`,
  },
  {
    id: "env-add",
    prompt: "Send the restock notice to the address in a new environment variable, RESTOCK_EMAIL, instead of taking it as an argument.",
    edit: (e) => {
      e.sub("lib/email/restock-notice.ts", "sendRestockNotice(to: string)", "sendRestockNotice()");
      e.sub("lib/email/restock-notice.ts", '"", to, subject', '"", to: process.env.RESTOCK_EMAIL ?? "", subject');
    },
    ripple: (e) => e.sub(".env.example", "MAIL_API_KEY=", "RESTOCK_EMAIL=stock@trellis.example\nMAIL_API_KEY="),
    checks: `
it("uses the variable", async () => { Object.assign(process.env, { MAIL_FROM: "a@b.example", RESTOCK_EMAIL: "c@d.example" }); (await load("lib/email/restock-notice")).sendRestockNotice(); expect((await load("lib/email/send")).outbox[0].to).toBe("c@d.example"); });
it("example file", () => { expect(text(".env.example")).toMatch(/^RESTOCK_EMAIL=/m); });`,
  },
  {
    id: "env-rename",
    prompt: "Rename the MAIL_FROM environment variable to MAIL_SENDER.",
    edit: (e) => {
      e.sub("lib/config.ts", "MAIL_FROM", "MAIL_SENDER");
      e.sub("lib/email/email.test.ts", "MAIL_FROM", "MAIL_SENDER");
    },
    ripple: (e) => {
      for (const path of ["lib/email/restock-notice.ts", "scripts/mail-check.mjs", ".env.example"]) e.sub(path, "MAIL_FROM", "MAIL_SENDER");
    },
    checks: `
const sender = async () => (await load("lib/email/send")).outbox[0].from;
beforeEach(() => { delete process.env.MAIL_FROM; process.env.MAIL_SENDER = "a@b.example"; });
it("shipping notice", async () => { (await load("lib/email/shipping-notice")).sendShippingNotice(await order("o1"), new Date()); expect(await sender()).toBe("a@b.example"); });
it("restock notice", async () => { process.env.RESTOCK_EMAIL = "x"; (await load("lib/email/restock-notice")).sendRestockNotice("x"); expect(await sender()).toBe("a@b.example"); });
it("mail check script", () => { expect(script("mail-check", { MAIL_API_KEY: "k" })).toContain("Mail is set up"); });
it("example file", () => { expect(text(".env.example")).toMatch(/^MAIL_SENDER=/m); expect(text(".env.example")).not.toContain("MAIL_FROM"); });`,
  },
  {
    id: "enum-remove",
    prompt: "Remove the BACKORDERED order status from the Prisma schema. Orders that had it are PENDING now.",
    edit: (e) => e.sub("prisma/schema.prisma", "  BACKORDERED\n", ""),
    ripple: (e) => {
      e.sub("lib/db.ts", "BACKORDERED", "PENDING");
      e.sub("lib/orders.ts", ', "BACKORDERED"', "");
      e.sub("lib/order-status.ts", '  BACKORDERED: "On back order",\n', "");
      e.sub("lib/order-status.ts", ' || status === "BACKORDERED"', "");
      e.sub("ui/status-filter.ts", '"BACKORDERED", ', "");
    },
    checks: `
it("schema", () => { expect(text("prisma/schema.prisma")).not.toContain("BACKORDERED"); });
it("orders that had it", async () => { expect((await order("o2")).status).toBe("PENDING"); expect((await load("lib/orders")).openOrders()).toHaveLength(2); });
it("labels", async () => { expect((await load("lib/order-status")).statusLabel("BACKORDERED")).toBe("Unknown"); });
it("cancelling", async () => { const { canCancel } = await load("lib/order-status"); expect([canCancel("PENDING"), canCancel("BACKORDERED")]).toEqual([true, false]); });
it("status filter", async () => { expect((await load("ui/status-filter")).statusFilter("PAID")).not.toContain("BACKORDERED"); });`,
  },
  {
    id: "enum-add",
    prompt: 'Add a RETURNED order status to the Prisma schema. People should see it as "Returned".',
    edit: (e) => {
      e.sub("prisma/schema.prisma", "  CANCELLED\n", "  CANCELLED\n  RETURNED\n");
      e.sub("lib/order-status.ts", '  CANCELLED: "Cancelled",\n', '  CANCELLED: "Cancelled",\n  RETURNED: "Returned",\n');
    },
    ripple: (e) => e.sub("ui/status-filter.ts", '"CANCELLED"]', '"CANCELLED", "RETURNED"]'),
    checks: `
it("schema", () => { expect(text("prisma/schema.prisma")).toMatch(/enum OrderStatus \\{[^}]*\\bRETURNED\\b/); });
it("label", async () => { expect((await load("lib/order-status")).statusLabel("RETURNED")).toBe("Returned"); });
it("status filter", async () => { expect((await load("ui/status-filter")).statusFilter("RETURNED")).toContain('value="RETURNED" selected>Returned'); });`,
  },
  {
    id: "change-rule",
    prompt: "Start the 10% discount at 12 plants instead of 10.",
    edit: (e) => e.sub("lib/discounts.ts", "quantity >= 10", "quantity >= 12"),
    ripple: (e) => {
      e.sub("ui/wholesale-note.ts", "Buy 10 or more", "Buy 12 or more");
      e.sub("app/api/cart/cart.test.ts", "discount: 650", "discount: 0");
      e.sub("app/api/cart/cart.test.ts", "takes the discount off a cart of ten", "takes nothing off a cart of ten");
    },
    checks: `
it("starts at 12", async () => { const { discountRate } = await load("lib/discounts"); expect([11, 12, 25].map(discountRate)).toEqual([0, 0.1, 0.15]); });
it("wholesale note", async () => { expect((await load("ui/wholesale-note")).wholesaleNote()).toContain("12 or more"); });`,
  },
  // Nothing else depends on these two. They show what NodeDots costs when it cannot help.
  {
    id: "alone-typo",
    alone: true,
    prompt: "Fix the typo in the footer.",
    edit: (e) => e.sub("ui/footer.ts", "reservd", "reserved"),
    checks: `
it("footer", async () => { expect((await load("ui/footer")).footer(2026)).toBe("<footer>Trellis Nursery, 2026. All rights reserved.</footer>"); });`,
  },
  {
    id: "alone-bug",
    alone: true,
    prompt: "`page` in lib/pagination.ts leaves out the last item of every page. Fix it.",
    edit: (e) => e.sub("lib/pagination.ts", "start + size - 1", "start + size"),
    checks: `
it("whole pages", async () => { const { page } = await load("lib/pagination"); expect(page([1, 2, 3, 4, 5], 1, 2)).toEqual([1, 2]); expect(page([1, 2, 3, 4, 5], 3, 2)).toEqual([5]); });`,
  },
];
