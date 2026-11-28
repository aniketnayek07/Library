export interface NavigationItem {
  label: string;
  href: string;
  id: string;
}

export const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: "The challenge", href: "#top", id: "top" },
  { label: "The shelf", href: "#shelf", id: "shelf" },
  { label: "Your progress", href: "#progress", id: "progress" },
  { label: "Visit", href: "#visit", id: "visit" },
];

export const HOME_SECTION_IDS = NAVIGATION_ITEMS.map((item) => item.id);
