import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { slugifyHeading, VALID_DOC_SLUGS } from "../../utils/docsHelpers";

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-4 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden shadow-hairline">
      <div className="px-3.5 py-2 border-b border-zinc-800/90 flex items-center justify-between gap-2 bg-zinc-900/70">
        <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-700/80 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span>Đã sao chép</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Sao chép</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto custom-scrollbar text-zinc-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text, keyPrefix, onNavigateSlug) {
  const parts = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIdx = 0;
  let match;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-zinc-950">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const inner = token.slice(1, -1);
      const mdSlug = inner.endsWith(".md") ? inner.slice(0, -3) : "";
      if (mdSlug && VALID_DOC_SLUGS.has(mdSlug) && onNavigateSlug) {
        parts.push(
          <button
            key={`${keyPrefix}-doc-${idx}`}
            type="button"
            onClick={() => onNavigateSlug(mdSlug)}
            className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-mono text-[12px] border border-blue-200/80 transition-colors cursor-pointer"
          >
            {inner}
          </button>
        );
      } else {
        parts.push(
          <code
            key={`${keyPrefix}-c-${idx}`}
            className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-mono text-[12px] border border-zinc-200/60"
          >
            {inner}
          </code>
        );
      }
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        const safeHref =
          href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/")
            ? href
            : "#";
        parts.push(
          <a
            key={`${keyPrefix}-a-${idx}`}
            href={safeHref}
            target={safeHref.startsWith("http") ? "_blank" : undefined}
            rel={safeHref.startsWith("http") ? "noopener noreferrer" : undefined}
            className="text-blue-600 hover:text-blue-700 underline decoration-blue-300 underline-offset-2 font-medium"
          >
            {label}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIdx = tokenRe.lastIndex;
    idx += 1;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts.length > 0 ? parts : text;
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

/**
 * Pure React, XSS-safe Markdown renderer tailored for Syragent integration documentation:
 * supports headings with TOC anchors, fenced code blocks with copy buttons,
 * GFM tables, blockquotes, ordered/unordered lists, and internal doc links.
 */
export function DocsMarkdown({ content, onNavigateSlug }) {
  if (!content) return null;

  const lines = String(content).replace(/\r\n/g, "\n").split("\n");
  const elements = [];
  const seenIds = new Map();

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block (supports indented fences inside lists too)
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_-]*)$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || "";
      const codeLines = [];
      const baseIndent = rawLine.match(/^(\s*)/)?.[1]?.length || 0;
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        const lineContent =
          baseIndent > 0 && lines[i].startsWith(" ".repeat(baseIndent))
            ? lines[i].slice(baseIndent)
            : lines[i];
        codeLines.push(lineContent);
        i += 1;
      }
      i += 1; // skip closing fence
      elements.push(
        <CodeBlock key={`code-${i}`} language={lang} code={codeLines.join("\n")} />
      );
      continue;
    }

    // Horizontal rule
    if (/^-{3,}$/.test(trimmed)) {
      elements.push(<hr key={`hr-${i}`} className="my-7 border-zinc-200" />);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const plainTitle = text.replace(/`/g, "").replace(/\*\*/g, "").trim();
      const baseId = slugifyHeading(plainTitle) || `sec-${i}`;
      const count = seenIds.get(baseId) || 0;
      seenIds.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;

      if (level === 1) {
        elements.push(
          <h1
            key={`h1-${i}`}
            className="text-2xl sm:text-[26px] font-bold tracking-[-0.025em] text-zinc-950 leading-tight mb-4"
          >
            {renderInline(text, `h1-${i}`, onNavigateSlug)}
          </h1>
        );
      } else if (level === 2) {
        elements.push(
          <h2
            key={`h2-${i}`}
            id={id}
            className="scroll-mt-20 text-lg font-bold tracking-[-0.015em] text-zinc-950 mt-8 mb-3 pb-2 border-b border-zinc-200/80"
          >
            {renderInline(text, `h2-${i}`, onNavigateSlug)}
          </h2>
        );
      } else {
        elements.push(
          <h3
            key={`h3-${i}`}
            id={id}
            className="scroll-mt-20 text-sm font-bold text-zinc-900 mt-6 mb-2"
          >
            {renderInline(text, `h3-${i}`, onNavigateSlug)}
          </h3>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote / Callout
    if (trimmed.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      elements.push(
        <div
          key={`quote-${i}`}
          className="my-4 px-4 py-3 rounded-lg bg-blue-50/60 border border-blue-200/80 border-l-4 border-l-blue-600 text-xs sm:text-[13px] text-zinc-700 leading-relaxed space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInline(ql, `q-${i}-${qIdx}`, onNavigateSlug)}</p>
          ))}
        </div>
      );
      continue;
    }

    // Markdown table
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())
    ) {
      const headers = parseTableRow(lines[i]);
      i += 2; // skip header & divider
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      elements.push(
        <div
          key={`tbl-${i}`}
          className="my-5 rounded-xl border border-zinc-200/90 overflow-hidden bg-white shadow-hairline"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                <tr>
                  {headers.map((h, hIdx) => (
                    <th key={hIdx} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                      {renderInline(h, `th-${i}-${hIdx}`, onNavigateSlug)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700">
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-zinc-50/70">
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 align-top leading-relaxed">
                        {renderInline(row[cIdx] || "", `td-${i}-${rIdx}-${cIdx}`, onNavigateSlug)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
      continue;
    }

    // Unordered or Ordered list
    const isUl = /^[-*•]\s+/.test(trimmed);
    const isOl = /^\d+\.\s+/.test(trimmed);
    if (isUl || isOl) {
      const items = [];
      const listStart = i;
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) break;
        if (isUl && /^[-*•]\s+/.test(cur)) {
          items.push(cur.replace(/^[-*•]\s+/, ""));
          i += 1;
        } else if (isOl && /^\d+\.\s+/.test(cur)) {
          items.push(cur.replace(/^\d+\.\s+/, ""));
          i += 1;
        } else if (cur.startsWith("```")) {
          // Stop list so the outer loop renders the indented code block cleanly
          break;
        } else if (/^\s{2,}/.test(lines[i]) && items.length > 0) {
          items[items.length - 1] += ` ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      const ListTag = isOl ? "ol" : "ul";
      elements.push(
        <ListTag
          key={`list-${listStart}`}
          className={`my-3 pl-5 space-y-2 text-[13.5px] text-zinc-700 leading-relaxed ${
            isOl ? "list-decimal" : "list-disc"
          }`}
        >
          {items.map((item, liIdx) => (
            <li key={liIdx}>{renderInline(item, `li-${listStart}-${liIdx}`, onNavigateSlug)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    // Regular paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith(">") &&
      !lines[i].trim().startsWith("|") &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^-{3,}$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      elements.push(
        <p key={`p-${i}`} className="my-3 text-[13.5px] text-zinc-700 leading-relaxed">
          {renderInline(paraLines.join(" "), `p-${i}`, onNavigateSlug)}
        </p>
      );
    } else {
      i += 1;
    }
  }

  return <article className="min-w-0">{elements}</article>;
}
