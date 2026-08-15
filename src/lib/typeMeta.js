import {
  FileText,
  Link as LinkIcon,
  Code2,
  Braces,
  Mail,
  Pin,
  LayoutGrid,
} from "lucide-react";

export const TYPE_META = {
  text: {
    label: "Text",
    icon: FileText,
    accent: "text-sky-600",
    badge: "bg-sky-50 text-sky-600 border-sky-200",
  },
  url: {
    label: "URL",
    icon: LinkIcon,
    accent: "text-emerald-600",
    badge: "bg-emerald-50 text-emerald-600 border-emerald-200",
  },
  code: {
    label: "Code",
    icon: Code2,
    accent: "text-violet-600",
    badge: "bg-violet-50 text-violet-600 border-violet-200",
  },
  json: {
    label: "JSON",
    icon: Braces,
    accent: "text-amber-600",
    badge: "bg-amber-50 text-amber-600 border-amber-200",
  },
  email: {
    label: "Email",
    icon: Mail,
    accent: "text-rose-600",
    badge: "bg-rose-50 text-rose-600 border-rose-200",
  },
};

export const FILTER_META = {
  all: { label: "All Items", icon: LayoutGrid },
  pinned: { label: "Pinned", icon: Pin },
  text: { label: "Text", icon: FileText },
  url: { label: "URLs", icon: LinkIcon },
  code: { label: "Code", icon: Code2 },
  json: { label: "JSON", icon: Braces },
  email: { label: "Emails", icon: Mail },
};

export const FILTER_ORDER = [
  "all",
  "pinned",
  "text",
  "url",
  "code",
  "json",
  "email",
];
