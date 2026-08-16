import {
  FileText,
  Link as LinkIcon,
  Code2,
  Braces,
  Mail,
  Palette,
  FileCode2,
  FileJson2,
  FileSpreadsheet,
  Hash,
  Phone,
  Fingerprint,
  Globe,
  Binary,
  Calculator,
  CalendarDays,
  Database,
  Terminal,
  Regex,
  List,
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

  color: {
    label: "Color",
    icon: Palette,
    accent: "text-pink-600",
    badge: "bg-pink-50 text-pink-600 border-pink-200",
  },

  xml: {
    label: "XML",
    icon: FileCode2,
    accent: "text-orange-600",
    badge: "bg-orange-50 text-orange-600 border-orange-200",
  },

  html: {
    label: "HTML",
    icon: FileCode2,
    accent: "text-orange-600",
    badge: "bg-orange-50 text-orange-600 border-orange-200",
  },

  markdown: {
    label: "Markdown",
    icon: FileText,
    accent: "text-slate-600",
    badge: "bg-slate-50 text-slate-600 border-slate-200",
  },

  sql: {
    label: "SQL",
    icon: Database,
    accent: "text-blue-600",
    badge: "bg-blue-50 text-blue-600 border-blue-200",
  },

  yaml: {
    label: "YAML",
    icon: List,
    accent: "text-indigo-600",
    badge: "bg-indigo-50 text-indigo-600 border-indigo-200",
  },

  csv: {
    label: "CSV",
    icon: FileSpreadsheet,
    accent: "text-green-600",
    badge: "bg-green-50 text-green-600 border-green-200",
  },

  regex: {
    label: "Regex",
    icon: Regex,
    accent: "text-fuchsia-600",
    badge: "bg-fuchsia-50 text-fuchsia-600 border-fuchsia-200",
  },

  phone: {
    label: "Phone",
    icon: Phone,
    accent: "text-teal-600",
    badge: "bg-teal-50 text-teal-600 border-teal-200",
  },

  uuid: {
    label: "UUID",
    icon: Fingerprint,
    accent: "text-cyan-600",
    badge: "bg-cyan-50 text-cyan-600 border-cyan-200",
  },

  ip: {
    label: "IP Address",
    icon: Globe,
    accent: "text-lime-600",
    badge: "bg-lime-50 text-lime-600 border-lime-200",
  },

  base64: {
    label: "Base64",
    icon: Binary,
    accent: "text-purple-600",
    badge: "bg-purple-50 text-purple-600 border-purple-200",
  },

  number: {
    label: "Number",
    icon: Calculator,
    accent: "text-cyan-600",
    badge: "bg-cyan-50 text-cyan-600 border-cyan-200",
  },

  date: {
    label: "Date",
    icon: CalendarDays,
    accent: "text-yellow-600",
    badge: "bg-yellow-50 text-yellow-600 border-yellow-200",
  },
};

export const FILTER_META = {
  all: {
    label: "All Items",
    icon: LayoutGrid,
  },

  pinned: {
    label: "Pinned",
    icon: Pin,
  },

  text: {
    label: "Text",
    icon: FileText,
  },

  url: {
    label: "URLs",
    icon: LinkIcon,
  },

  code: {
    label: "Code",
    icon: Code2,
  },

  json: {
    label: "JSON",
    icon: Braces,
  },

  email: {
    label: "Emails",
    icon: Mail,
  },

  color: {
    label: "Colors",
    icon: Palette,
  },
};

export const FILTER_ORDER = [
  "all",
  "pinned",
  "text",
  "url",
  "code",
  "json",
  "email",
  "color",
];
