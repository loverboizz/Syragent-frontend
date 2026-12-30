import React from "react";

/**
 * Strip basic Markdown syntax for single/two-line plain text previews (e.g., conversation list).
 */
export function stripMarkdownPreview(text) {
  if (!text) return "";
  return String(text)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^-{3,}$/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function renderInline(text, keyPrefix) {
  const parts = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match;
  let i = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-zinc-950">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${i}`}
          className="px-1 py-0.5 rounded bg-zinc-100 text-zinc-800 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = tokenRe.lastIndex;
    i += 1;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts.length > 0 ? parts : text;
}

/**
 * Lightweight, XSS-safe Markdown renderer (pure React elements, no dangerouslySetInnerHTML)
 * for AI assistant messages in ConversationsTab & Playground.
 */
export function SimpleMarkdown({ text }) {
  if (!text) return null;
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let listItems = [];
  let listOrdered = false;

  const flushList = (idx) => {
    if (listItems.length === 0) return;
    const Tag = listOrdered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={`list-${idx}`}
        className={`${
          listOrdered ? "list-decimal" : "list-disc"
        } pl-4 space-y-1 my-1 text-zinc-800`}
      >
        {listItems.map((item, j) => (
          <li key={j} className="leading-relaxed">
            {renderInline(item, `li-${idx}-${j}`)}
          </li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (/^-{3,}$/.test(line)) {
      flushList(idx);
      blocks.push(<hr key={`hr-${idx}`} className="my-2 border-zinc-200/80" />);
      return;
    }
    const headingMatch = line.match(/^#{1,6}\s+(.*)$/);
    if (headingMatch) {
      flushList(idx);
      blocks.push(
        <p key={`h-${idx}`} className="font-semibold text-zinc-950 mt-2 mb-1">
          {renderInline(headingMatch[1], `h-${idx}`)}
        </p>
      );
      return;
    }
    const ulMatch = line.match(/^[-*•]\s+(.*)$/);
    if (ulMatch) {
      if (listItems.length > 0 && listOrdered) flushList(idx);
      listOrdered = false;
      listItems.push(ulMatch[1]);
      return;
    }
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (listItems.length > 0 && !listOrdered) flushList(idx);
      listOrdered = true;
      listItems.push(olMatch[1]);
      return;
    }
    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInline(rawLine, `p-${idx}`)}
      </p>
    );
  });

  flushList(lines.length);
  return <div className="space-y-1.5">{blocks}</div>;
}
