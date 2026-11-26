export interface NavigationItem {
  label: string;
  href: string;
  id: string;
  isPage?: boolean;
}

export const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: "The challenge", href: "#top", id: "top" },
  { label: "The shelf", href: "#shelf", id: "shelf" },
  { label: "Explore", href: "#explore", id: "explore", isPage: true },
  { label: "Reading room", href: "#reading-room", id: "reading-room" },
  { label: "Visit", href: "#visit", id: "visit" },
];

export const HOME_SECTION_IDS = NAVIGATION_ITEMS.filter(
  (item) => !item.isPage,
).map((item) => item.id);
