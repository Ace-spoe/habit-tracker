import {
  BookOpen,
  Brain,
  CheckCheck,
  Droplet,
  Dumbbell,
  Flame,
  Heart,
  Laptop,
  Leaf,
  Moon,
  Music,
  Palette,
  Sun,
  Tag,
  Users,
  Zap,
} from "lucide-react";
import { CATEGORY_DEFAULT_ICON } from "./categoryConstants";

const ICON_COMPONENTS = {
  heart: Heart,
  bolt: Zap,
  "book-open": BookOpen,
  sun: Sun,
  "check-double": CheckCheck,
  palette: Palette,
  users: Users,
  dumbbell: Dumbbell,
  droplet: Droplet,
  brain: Brain,
  moon: Moon,
  "laptop-code": Laptop,
  music: Music,
  leaf: Leaf,
  fire: Flame,
  tag: Tag,
};

function resolveIconEntry(icon, category) {
  if (icon && ICON_COMPONENTS[icon]) {
    return { id: icon, Component: ICON_COMPONENTS[icon] };
  }
  const categoryKey = category && CATEGORY_DEFAULT_ICON[category];
  if (categoryKey && ICON_COMPONENTS[categoryKey]) {
    return { id: categoryKey, Component: ICON_COMPONENTS[categoryKey] };
  }
  return { id: "tag", Component: Tag };
}

export default function CategoryIcon({
  category,
  icon,
  className = "w-4 h-4",
  strokeWidth = 1.5,
}) {
  const { id, Component } = resolveIconEntry(icon, category);
  return (
    <Component
      aria-hidden="true"
      strokeWidth={strokeWidth}
      className={className}
      data-icon-id={id}
    />
  );
}
