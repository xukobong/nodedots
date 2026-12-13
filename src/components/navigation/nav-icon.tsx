import type { NavIcon as IconName } from "@/config/nav";
import { Icon } from "../icons";

export function NavIcon({ name }: { name: IconName }) { return <Icon name={name} />; }
