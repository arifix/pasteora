// Read and write Clipy's snippet export format, so snippets can move between
// Clipy and Pasteora in either direction:
//
//   <?xml version="1.0" encoding="UTF-8"?>
//   <folders>
//     <folder>
//       <title>Folder name</title>
//       <snippets>
//         <snippet><title>Title</title><content>Text</content></snippet>
//       </snippets>
//     </folder>
//   </folders>

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeText(raw) {
  if (raw === undefined || raw === null) return "";
  return String(raw).replace(
    /<!\[CDATA\[([\s\S]*?)\]\]>|&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,
    (match, cdata, entity) => {
      if (cdata !== undefined) return cdata;
      const name = entity.toLowerCase();
      if (name.startsWith("#x")) return safeCodePoint(parseInt(name.slice(2), 16), match);
      if (name.startsWith("#")) return safeCodePoint(parseInt(name.slice(1), 10), match);
      return ENTITIES[name];
    },
  );
}

function safeCodePoint(code, fallback) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return fallback;
  }
}

function encodeText(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Characters XML 1.0 does not allow, other than tab and newlines.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

// Text of the first <tag> element directly in `xml` (empty for <tag/>).
function elementText(xml, tag) {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?(?:/>|>([\\s\\S]*?)</${tag}>)`).exec(xml);
  return match ? decodeText(match[1] ?? "") : null;
}

// Returns { folders: [{ id, name }], snippets: [{ folder_id, title, content }] }
// in the shape importBackup() accepts.
function parseClipyXml(xml) {
  if (typeof xml !== "string" || !/<folders[\s>]/.test(xml)) {
    throw new Error("This is not a Clipy snippets file");
  }
  const folders = [];
  const snippets = [];
  const folderPattern = /<folder(?:\s[^>]*)?>([\s\S]*?)<\/folder>/g;
  let folderMatch;
  let index = 0;
  while ((folderMatch = folderPattern.exec(xml))) {
    const body = folderMatch[1];
    const head = body.split(/<snippets[\s>/]/)[0];
    const name = (elementText(head, "title") || "").trim() || "Imported snippets";
    const id = `clipy-${index}`;
    index += 1;
    folders.push({ id, name, sort_order: index });

    const snippetPattern = /<snippet(?:\s[^>]*)?>([\s\S]*?)<\/snippet>/g;
    let snippetMatch;
    let order = 0;
    while ((snippetMatch = snippetPattern.exec(body))) {
      const content = elementText(snippetMatch[1], "content") ?? "";
      const title =
        (elementText(snippetMatch[1], "title") || "").trim() ||
        content.trim().split("\n")[0].slice(0, 80);
      order += 1;
      snippets.push({ folder_id: id, title, content, sort_order: order });
    }
  }
  if (!folders.length) throw new Error("The Clipy file has no snippet folders");
  return { folders, snippets };
}

function buildClipyXml(folders, snippets) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', "<folders>"];
  for (const folder of folders) {
    lines.push("  <folder>", `    <title>${encodeText(folder.name)}</title>`, "    <snippets>");
    for (const snippet of snippets.filter((s) => s.folder_id === folder.id)) {
      lines.push(
        "      <snippet>",
        `        <title>${encodeText(snippet.title)}</title>`,
        `        <content>${encodeText(snippet.content)}</content>`,
        "      </snippet>",
      );
    }
    lines.push("    </snippets>", "  </folder>");
  }
  lines.push("</folders>", "");
  return lines.join("\n");
}

module.exports = { parseClipyXml, buildClipyXml, decodeText, encodeText };
