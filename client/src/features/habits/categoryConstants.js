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
