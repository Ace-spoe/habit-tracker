import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBolt,
  faBookOpen,
  faBrain,
  faCheckDouble,
  faDroplet,
  faDumbbell,
  faFire,
  faHeart,
  faLaptopCode,
  faLeaf,
  faMoon,
  faMusic,
  faPalette,
  faSun,
  faTag,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { CATEGORY_DEFAULT_ICON } from "./categoryConstants";

const ICON_DEFINITIONS = {
  heart: faHeart,
  bolt: faBolt,
  "book-open": faBookOpen,
  sun: faSun,
  "check-double": faCheckDouble,
  palette: faPalette,
  users: faUsers,
  dumbbell: faDumbbell,
  droplet: faDroplet,
  brain: faBrain,
  moon: faMoon,
  "laptop-code": faLaptopCode,
  music: faMusic,
  leaf: faLeaf,
  fire: faFire,
  tag: faTag,
};

function resolveHabitIcon(icon, category) {
  if (icon && ICON_DEFINITIONS[icon]) {
    return ICON_DEFINITIONS[icon];
  }
  const categoryKey = category && CATEGORY_DEFAULT_ICON[category];
  if (categoryKey && ICON_DEFINITIONS[categoryKey]) {
    return ICON_DEFINITIONS[categoryKey];
  }
  return faTag;
}

export default function CategoryIcon({
  category,
  icon,
  className = "w-3.5 h-3.5",
}) {
  const faIcon = resolveHabitIcon(icon, category);
  return (
    <FontAwesomeIcon
      icon={faIcon}
      aria-hidden="true"
      className={className}
      data-icon-id={icon && ICON_DEFINITIONS[icon] ? icon : CATEGORY_DEFAULT_ICON[category] || "tag"}
    />
  );
}
