export const MOCK_ITEMS = [
  {
    id: "1",
    content: `function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}`,
    content_hash: "mock_hash_1",
    type: "code",
    is_pinned: 1,
    copy_count: 3,
    view_count: 4,
    created_at: Date.now() - 1000 * 60 * 2,
    updated_at: Date.now() - 1000 * 60 * 2,
    last_copied_at: Date.now() - 1000 * 60 * 2,
    last_viewed_at: Date.now() - 1000 * 60 * 1,
    deleted_at: null,
  },

  {
    id: "2",
    content:
      "https://github.com/electron/electron/blob/main/docs/api/clipboard.md",
    content_hash: "mock_hash_2",
    type: "url",
    is_pinned: 0,
    copy_count: 1,
    view_count: 2,
    created_at: Date.now() - 1000 * 60 * 15,
    updated_at: Date.now() - 1000 * 60 * 15,
    last_copied_at: Date.now() - 1000 * 60 * 15,
    last_viewed_at: Date.now() - 1000 * 60 * 10,
    deleted_at: null,
  },

  {
    id: "3",
    content: `{
  "name": "Pasteora",
  "version": "1.0.0",
  "private": true,
  "type": "module"
}`,
    content_hash: "mock_hash_3",
    type: "json",
    is_pinned: 0,
    copy_count: 1,
    view_count: 1,
    created_at: Date.now() - 1000 * 60 * 47,
    updated_at: Date.now() - 1000 * 60 * 47,
    last_copied_at: Date.now() - 1000 * 60 * 47,
    last_viewed_at: Date.now() - 1000 * 60 * 40,
    deleted_at: null,
  },

  {
    id: "4",
    content: "sarah.mitchell@designstudio.co",
    content_hash: "mock_hash_4",
    type: "email",
    is_pinned: 0,
    copy_count: 2,
    view_count: 3,
    created_at: Date.now() - 1000 * 60 * 60 * 3,
    updated_at: Date.now() - 1000 * 60 * 60 * 3,
    last_copied_at: Date.now() - 1000 * 60 * 60 * 3,
    last_viewed_at: Date.now() - 1000 * 60 * 60 * 2,
    deleted_at: null,
  },

  {
    id: "5",
    content:
      "Reminder: team standup at 9:30 AM tomorrow. Please bring your weekly metrics and any blockers you want to discuss.",
    content_hash: "mock_hash_5",
    type: "text",
    is_pinned: 0,
    copy_count: 1,
    view_count: 0,
    created_at: Date.now() - 1000 * 60 * 60 * 5,
    updated_at: Date.now() - 1000 * 60 * 60 * 5,
    last_copied_at: Date.now() - 1000 * 60 * 60 * 5,
    last_viewed_at: null,
    deleted_at: null,
  },

  {
    id: "6",
    content: `const [count, setCount] = useState(0);

useEffect(() => {
  document.title = \`Count: \${count}\`;
}, [count]);`,
    content_hash: "mock_hash_6",
    type: "code",
    is_pinned: 0,
    copy_count: 5,
    view_count: 6,
    created_at: Date.now() - 1000 * 60 * 60 * 8,
    updated_at: Date.now() - 1000 * 60 * 60 * 8,
    last_copied_at: Date.now() - 1000 * 60 * 60,
    last_viewed_at: Date.now() - 1000 * 60 * 30,
    deleted_at: null,
  },

  {
    id: "7",
    content:
      "The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.",
    content_hash: "mock_hash_7",
    type: "text",
    is_pinned: 0,
    copy_count: 1,
    view_count: 1,
    created_at: Date.now() - 1000 * 60 * 60 * 24,
    updated_at: Date.now() - 1000 * 60 * 60 * 24,
    last_copied_at: Date.now() - 1000 * 60 * 60 * 24,
    last_viewed_at: Date.now() - 1000 * 60 * 60 * 23,
    deleted_at: null,
  },

  {
    id: "8",
    content: "https://tailwindcss.com/docs/installation",
    content_hash: "mock_hash_8",
    type: "url",
    is_pinned: 0,
    copy_count: 1,
    view_count: 2,
    created_at: Date.now() - 1000 * 60 * 60 * 26,
    updated_at: Date.now() - 1000 * 60 * 60 * 26,
    last_copied_at: Date.now() - 1000 * 60 * 60 * 26,
    last_viewed_at: Date.now() - 1000 * 60 * 60 * 25,
    deleted_at: null,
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
