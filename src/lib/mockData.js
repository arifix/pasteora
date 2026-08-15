export const MOCK_ITEMS = [
  {
    id: "1",
    type: "code",
    content:
      "function debounce(fn, delay) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), delay);\n  };\n}",
    timestamp: Date.now() - 1000 * 60 * 2,
    pinned: true,
    copiedCount: 3,
  },
  {
    id: "2",
    type: "url",
    content:
      "https://github.com/electron/electron/blob/main/docs/api/clipboard.md",
    timestamp: Date.now() - 1000 * 60 * 15,
    pinned: false,
    copiedCount: 1,
  },
  {
    id: "3",
    type: "json",
    content:
      '{\n  "name": "Pasteora",\n  "version": "1.0.0",\n  "private": true,\n  "type": "module"\n}',
    timestamp: Date.now() - 1000 * 60 * 47,
    pinned: false,
    copiedCount: 0,
  },
  {
    id: "4",
    type: "email",
    content: "sarah.mitchell@designstudio.co",
    timestamp: Date.now() - 1000 * 60 * 60 * 3,
    pinned: false,
    copiedCount: 2,
  },
  {
    id: "5",
    type: "text",
    content:
      "Reminder: team standup at 9:30 AM tomorrow. Please bring your weekly metrics and any blockers you want to discuss.",
    timestamp: Date.now() - 1000 * 60 * 60 * 5,
    pinned: false,
    copiedCount: 0,
  },
  {
    id: "6",
    type: "code",
    content:
      "const [count, setCount] = useState(0);\n\nuseEffect(() => {\n  document.title = `Count: ${count}`;\n}, [count]);",
    timestamp: Date.now() - 1000 * 60 * 60 * 8,
    pinned: false,
    copiedCount: 5,
  },
  {
    id: "7",
    type: "text",
    content:
      "The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.",
    timestamp: Date.now() - 1000 * 60 * 60 * 24,
    pinned: false,
    copiedCount: 0,
  },
  {
    id: "8",
    type: "url",
    content: "https://tailwindcss.com/docs/installation",
    timestamp: Date.now() - 1000 * 60 * 60 * 26,
    pinned: false,
    copiedCount: 1,
  },
];

export const MOCK_COUNTS = {
  all: 8,
  pinned: 1,
  text: 2,
  url: 2,
  code: 2,
  json: 1,
  email: 1,
};

export const MOCK_TOTAL = 8;
