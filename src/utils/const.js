import { Settings, User, LayoutDashboard, Folder } from "lucide-react";

export const menuItems = [
  {
    id: "history",
    label: "History",
    icon: LayoutDashboard,
  },
  {
    id: "snippets",
    label: "Snippets",
    icon: Folder,
  },
  {
    id: "account",
    label: "Account",
    icon: User,
  },
  {
    id: "preferences",
    label: "Preferences",
    icon: Settings,
  },
];
