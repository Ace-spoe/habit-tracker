export const HABIT_CATEGORIES = [
  { value: "Health", label: "Health" },
  { value: "Fitness", label: "Fitness" },
  { value: "Learning", label: "Learning" },
  { value: "Mindfulness", label: "Mindfulness" },
  { value: "Productivity", label: "Productivity" },
  { value: "Creative", label: "Creative" },
  { value: "Social", label: "Social" },
  { value: "Other", label: "Other" },
];

export const HABIT_ICONS = [
  { id: "heart", label: "Heart" },
  { id: "bolt", label: "Energy" },
  { id: "book-open", label: "Reading" },
  { id: "sun", label: "Morning" },
  { id: "check-double", label: "Tasks" },
  { id: "palette", label: "Creative" },
  { id: "users", label: "Social" },
  { id: "dumbbell", label: "Strength" },
  { id: "droplet", label: "Hydration" },
  { id: "brain", label: "Focus" },
  { id: "moon", label: "Sleep" },
  { id: "laptop-code", label: "Coding" },
  { id: "music", label: "Music" },
  { id: "leaf", label: "Nature" },
  { id: "fire", label: "Streak" },
  { id: "tag", label: "General" },
];

export const CATEGORY_DEFAULT_ICON = {
  Health: "heart",
  Fitness: "bolt",
  Learning: "book-open",
  Mindfulness: "sun",
  Productivity: "check-double",
  Creative: "palette",
  Social: "users",
  Other: "tag",
};

export const HABIT_COLORS = [
  { value: "#0D9488", label: "Teal" },
  { value: "#4F46E5", label: "Indigo" },
  { value: "#059669", label: "Emerald" },
  { value: "#D97706", label: "Amber" },
  { value: "#E11D48", label: "Rose" },
  { value: "#7C3AED", label: "Violet" },
  { value: "#0284C7", label: "Sky" },
  { value: "#475569", label: "Slate" },
];

export function getColorLabel(colorValue) {
  if (!colorValue) return null;
  const match = HABIT_COLORS.find(
    (c) => c.value.toLowerCase() === String(colorValue).toLowerCase()
  );
  return match ? match.label : "Custom";
}
