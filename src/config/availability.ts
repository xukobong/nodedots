/** The one list of availability states. Menus, badges, docs, and the roadmap all use it. */
export const availabilityLabel = {
  live: "Available now",
  early: "Early access",
  planned: "Planned",
  exploring: "Exploring",
} as const;
export type Availability = keyof typeof availabilityLabel;
