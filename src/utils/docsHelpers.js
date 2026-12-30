/**
 * Shared helpers & default catalog for the Public Syragent Docs Portal (/docs)
 * and 1-click "Copy link for AI Agent" actions inside Dashboard/EmbedModal.
 *
 * Security rule: NEVER interpolate SYRAGENT_IDENTITY_SECRET into any URL or prompt.
 */

export const DEFAULT_DOC_PAGES = [
  {
    slug: "overview",
    title: "Tổng quan: Syragent là gì & Cách dùng",
    summary: "Kiến trúc 2 máy chủ, lộ trình 5 bước và quy tắc tích hợp chuẩn",
  },
  {
    slug: "quickstart",
    title: "Bắt đầu nhanh (Mức 1)",
    summary: "Nhúng Chat Widget trả lời từ Kho tri thức RAG, không cần code backend",
  },
  {
    slug: "identity-verification",
    title: "Xác thực người dùng (Mức 2)",
    summary: "Ký JWT HS256 ở backend, identify / onTokenExpired / logout, Strict mode",
  },
  {
    slug: "tools-zero-trust",
    title: "Công cụ gọi API doanh nghiệp",
    summary: "Endpoint API doanh nghiệp, biến {{$user_id}}, xác minh HMAC & mẫu JSON",
  },
  {
    slug: "troubleshooting",
    title: "Xử lý lỗi thường gặp",
    summary: "Bảng triệu chứng, nguyên nhân và cách khắc phục nhanh",
  },
];

export const VALID_DOC_SLUGS = new Set(DEFAULT_DOC_PAGES.map((d) => d.slug));

const SAFE_CODE_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function sanitizeServiceCode(raw) {
  const trimmed = String(raw || "").trim();
  return SAFE_CODE_RE.test(trimmed) ? trimmed : "";
}

export function buildDocsUrls({ apiBase, serviceCode, level = 2 }) {
  const base = (
    apiBase ||
    (typeof window !== "undefined" ? window.location.origin : "https://syragent-backend.onrender.com")
  ).replace(/\/+$/, "");
  const code = sanitizeServiceCode(serviceCode);
  const lvl = Number(level) === 1 ? 1 : 2;

  const qs = new URLSearchParams();
  if (code) qs.set("service_code", code);
  if (lvl === 1) qs.set("level", "1");
  const query = qs.toString() ? `?${qs.toString()}` : "";

  const dlQs = new URLSearchParams(qs);
  dlQs.set("download", "1");

  return {
    apiBase: base,
    serviceCode: code,
    level: lvl,
    llmsTxtUrl: `${base}/llms.txt`,
    llmsFullUrl: `${base}/llms-full.txt${query}`,
    readmeUrl: `${base}/README.md${query}`,
    readmeDownloadUrl: `${base}/README.md?${dlQs.toString()}`,
    docMdUrl: (slug) =>
      `${base}/docs/${slug}.md${code ? `?service_code=${encodeURIComponent(code)}` : ""}`,
  };
}

export function buildAgentPrompt({ apiBase, serviceCode, level = 2 }) {
  const { llmsFullUrl, serviceCode: code, level: lvl } = buildDocsUrls({
    apiBase,
    serviceCode,
    level,
  });
  const codeNote = code
    ? `cho dịch vụ \`${code}\``
    : "(hãy hỏi tôi mã dịch vụ `data-service` nếu chưa biết)";
  const levelNote =
    lvl === 1
      ? "Mức 1 (chỉ nhúng Chat Widget + RAG, không cần sửa backend)"
      : "Mức 2 (nhúng Chat Widget + tạo route auth ký JWT HS256 ở backend + gắn identify/onTokenExpired/logout ở frontend + gắn xác minh HMAC lên các API nghiệp vụ sẵn có của dự án và xuất JSON khai báo Tool trỏ vào URL công khai của chính dự án này)";

  return [
    `Hãy đọc tài liệu tích hợp Syragent tại: ${llmsFullUrl}`,
    `Sau đó tích hợp Syragent vào dự án hiện tại ${codeNote} theo ${levelNote}.`,
    `Quy tắc bắt buộc: đọc SYRAGENT_IDENTITY_SECRET từ biến môi trường backend (KHÔNG hardcode vào frontend/git); Endpoint của Tool phải trỏ vào API nghiệp vụ thật của dự án hiện tại (KHÔNG trỏ về máy chủ Syragent). Kiểm tra lại luồng sau khi cài xong.`,
  ].join("\n");
}

export function slugifyHeading(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 64);
}

/**
 * Extract h2/h3 headings outside fenced code blocks for the right-hand TOC.
 */
export function extractHeadings(markdown) {
  if (!markdown) return [];
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const headings = [];
  let inCode = false;
  const seen = new Map();

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = trimmed.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;
    const depth = match[1].length;
    const title = match[2].replace(/`/g, "").replace(/\*\*/g, "").trim();
    const baseId = slugifyHeading(title) || `sec-${headings.length + 1}`;
    const count = seen.get(baseId) || 0;
    seen.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;
    headings.push({ depth, title, id });
  }
  return headings;
}
