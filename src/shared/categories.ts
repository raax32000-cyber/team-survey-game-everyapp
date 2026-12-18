export const CATEGORIES = [
  { id: "everyday", label: "Everyday life" },
  { id: "food", label: "Food & drink" },
  { id: "sport", label: "Sport" },
  { id: "science", label: "Science" },
  { id: "geography", label: "Geography" },
  { id: "home", label: "Home" },
  { id: "work", label: "Work & school" },
  { id: "travel", label: "Travel" },
  { id: "animals", label: "Animals" },
  { id: "entertainment", label: "Film & TV" },
  { id: "holidays", label: "Holidays" },
  { id: "health", label: "Health" },
  { id: "shopping", label: "Shopping" },
  { id: "technology", label: "Technology" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [
  CategoryId,
  ...CategoryId[],
];

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
