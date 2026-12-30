import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  KeyRound,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../api/client";
import { useToast } from "../context/ToastContext";
import { BrandMark } from "../components/ui/BrandMark";
import { DocsMarkdown } from "../components/docs/DocsMarkdown";
import {
  DEFAULT_DOC_PAGES,
  VALID_DOC_SLUGS,
  buildAgentPrompt,
  buildDocsUrls,
  extractHeadings,
  sanitizeServiceCode,
} from "../utils/docsHelpers";

const DOC_ICONS = {
  overview: Compass,
  quickstart: BookOpen,
  "identity-verification": KeyRound,
  "tools-zero-trust": Wrench,
  troubleshooting: ShieldCheck,
};

function readInitialSearchParams() {
  if (typeof window === "undefined") return { service: "", level: 2 };
  const params = new URLSearchParams(window.location.search);
  const service = sanitizeServiceCode(params.get("service") || params.get("service_code") || "");
  const level = params.get("level") === "1" ? 1 : 2;
  return { service, level };
}

export function DocsPage({
  slug = "overview",
  isAuthenticated = false,
  onSelectSlug,
  onGoToLanding,
  onGoToDashboard,
  onLogin,
}) {
  const { showToast } = useToast();
  const activeSlug = VALID_DOC_SLUGS.has(slug) ? slug : "overview";

  const initial = useMemo(readInitialSearchParams, []);
  const [serviceCodeInput, setServiceCodeInput] = useState(initial.service);
  const [level, setLevel] = useState(initial.level);
  const [docPages, setDocPages] = useState(DEFAULT_DOC_PAGES);
  const [markdown, setMarkdown] = useState("");
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [docError, setDocError] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const safeCode = sanitizeServiceCode(serviceCodeInput);
  const apiBase =
    API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");

  const urls = useMemo(
    () => buildDocsUrls({ apiBase, serviceCode: safeCode, level }),
    [apiBase, safeCode, level]
  );

  const agentPrompt = useMemo(
    () => buildAgentPrompt({ apiBase, serviceCode: safeCode, level }),
    [apiBase, safeCode, level]
  );

  // Sync URL query string cleanly when user edits service_code or level
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (safeCode) params.set("service", safeCode);
    if (level === 1) params.set("level", "1");
    const qs = params.toString() ? `?${params.toString()}` : "";
    const targetPath = `/docs/${activeSlug}${qs}`;
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.replaceState(null, "", targetPath);
    }
  }, [activeSlug, safeCode, level]);

  // Fetch live catalog metadata (non-blocking; defaults to DEFAULT_DOC_PAGES)
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${urls.apiBase}/api/v1/public/docs`, { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.docs && Array.isArray(data.docs) && data.docs.length > 0) {
          setDocPages(data.docs);
        }
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [urls.apiBase]);

  // Fetch active Markdown document
  const fetchMarkdown = useCallback(
    async (signal) => {
      setLoadingDoc(true);
      setDocError("");
      try {
        const res = await fetch(urls.docMdUrl(activeSlug), { signal });
        if (!res.ok) {
          throw new Error(`Không thể tải tài liệu (HTTP ${res.status}).`);
        }
        const text = await res.text();
        if (!signal?.aborted) setMarkdown(text);
      } catch (err) {
        if (err?.name === "AbortError") return;
        setDocError(err.message || "Không thể kết nối tới máy chủ tài liệu.");
      } finally {
        if (!signal?.aborted) setLoadingDoc(false);
      }
    },
    [urls, activeSlug]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchMarkdown(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchMarkdown]);

  // Scroll to top when changing doc chapter
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [activeSlug]);

  const headings = useMemo(() => extractHeadings(markdown), [markdown]);

  const activeIndex = docPages.findIndex((d) => d.slug === activeSlug);
  const prevDoc = activeIndex > 0 ? docPages[activeIndex - 1] : null;
  const nextDoc =
    activeIndex >= 0 && activeIndex < docPages.length - 1 ? docPages[activeIndex + 1] : null;

  const handleCopy = (text, key, msg) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    showToast(msg, "success");
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const handleNavigateChapter = (nextSlug) => {
    setMobileNavOpen(false);
    const params = new URLSearchParams();
    if (safeCode) params.set("service", safeCode);
    if (level === 1) params.set("level", "1");
    const qs = params.toString() ? `?${params.toString()}` : "";
    onSelectSlug?.(nextSlug, qs);
  };

  const sidebarContent = (
    <div className="space-y-6">
      {/* Service Code Quick Prefill */}
      <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/90 space-y-2">
        <label
          htmlFor="docs-service-code"
          className="block text-[11px] font-semibold text-zinc-700"
        >
          Mã dịch vụ của bạn (tùy chọn)
        </label>
        <input
          id="docs-service-code"
          type="text"
          value={serviceCodeInput}
          onChange={(e) => setServiceCodeInput(e.target.value)}
          placeholder="VD: shop-pee"
          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none"
        />
        <p className="text-[10.5px] text-zinc-500 leading-relaxed">
          Nhập mã dịch vụ để tự điền sẵn vào toàn bộ code mẫu và link đưa cho AI Agent.
        </p>
      </div>

      {/* Doc Chapters */}
      <div>
        <div className="px-2.5 pb-2 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
          Hướng dẫn tích hợp
        </div>
        <div className="space-y-1">
          {docPages.map((doc) => {
            const Icon = DOC_ICONS[doc.slug] || FileText;
            const isActive = doc.slug === activeSlug;
            return (
              <button
                key={doc.slug}
                type="button"
                onClick={() => handleNavigateChapter(doc.slug)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                  isActive
                    ? "bg-blue-50 text-blue-700 font-semibold"
                    : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 font-medium"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? "text-blue-600" : "text-zinc-400"}`}
                  strokeWidth={1.75}
                />
                <span className="truncate">{doc.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Raw Machine-Readable Endpoints for AI Agents */}
      <div className="pt-4 border-t border-zinc-200/80">
        <div className="px-2.5 pb-2 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
          Liên kết thô cho AI Agent
        </div>
        <div className="space-y-1">
          {[
            { label: "llms-full.txt (Đầy đủ)", href: urls.llmsFullUrl },
            { label: "README.md (Chuẩn đọc)", href: urls.readmeUrl },
            { label: "llms.txt (Mục lục)", href: urls.llmsTxtUrl },
          ].map((item) => (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 transition-colors"
            >
              <span className="truncate">{item.label}</span>
              <ExternalLink className="w-3 h-3 text-zinc-400 shrink-0" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-zinc-950 font-sans antialiased">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-zinc-200/90">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Mở mục lục tài liệu"
              className="lg:hidden p-1.5 -ml-1 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onGoToLanding}
              className="flex items-center gap-2 text-left cursor-pointer group shrink-0"
            >
              <BrandMark className="w-7 h-7" />
              <span className="font-bold text-sm tracking-tight text-zinc-950">Syragent</span>
            </button>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 text-[11px] font-mono font-semibold shrink-0">
              Docs
            </span>
            {safeCode && (
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-[11px] font-mono">
                service: <strong className="text-zinc-950">{safeCode}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  agentPrompt,
                  "top-agent",
                  "Đã sao chép lệnh + link cho AI Agent! Dán thẳng vào Antigravity, Claude Code hoặc Cursor."
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedKey === "top-agent" ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {copiedKey === "top-agent" ? "Đã chép cho Agent" : "Copy cho AI Agent"}
              </span>
              <span className="sm:hidden">AI Agent</span>
            </button>

            <a
              href={urls.readmeDownloadUrl}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              <span>README.md</span>
            </a>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onLogin}
                className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                Đăng nhập
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mục lục tài liệu"
        >
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full p-4 overflow-y-auto shadow-elevated border-r border-zinc-200">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-200">
              <div className="flex items-center gap-2">
                <BrandMark className="w-6 h-6" />
                <span className="text-sm font-bold text-zinc-950">Syragent Docs</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Đóng mục lục"
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* 3-Column Documentation Body */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 flex items-start gap-8 py-8">
        {/* Left Navigation Rail (Desktop) */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto custom-scrollbar pr-2">
          {sidebarContent}
        </aside>

        {/* Center Reading Pane */}
        <main className="flex-1 min-w-0 max-w-3xl mx-auto">
          {/* 1-Step AI Agent Handoff Box */}
          <section className="mb-8 rounded-xl border border-blue-200/90 bg-gradient-to-br from-blue-50/70 via-white to-zinc-50/80 p-4 sm:p-5 space-y-3.5 shadow-hairline">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-zinc-950">
                    Đưa cho AI Agent tự cài đặt (1 bước)
                  </h2>
                  <p className="text-[11px] text-zinc-600">
                    Dán link hoặc câu lệnh dưới đây vào Antigravity, Claude Code, Cursor hoặc Codex.
                  </p>
                </div>
              </div>

              <div className="inline-flex bg-zinc-100 p-0.5 rounded-lg border border-zinc-200/80 self-start shrink-0">
                <button
                  type="button"
                  onClick={() => setLevel(1)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    level === 1
                      ? "bg-white text-zinc-950 shadow-hairline"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Mức 1 · Widget
                </button>
                <button
                  type="button"
                  onClick={() => setLevel(2)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    level === 2
                      ? "bg-white text-zinc-950 shadow-hairline"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Mức 2 · User &amp; API
                </button>
              </div>
            </div>

            <div className="rounded-lg bg-zinc-950 text-zinc-200 px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed overflow-x-auto border border-zinc-800">
              <div className="text-zinc-400 select-none text-[10px] mb-1">
                # Dán trực tiếp vào khung chat của AI Agent
              </div>
              <div className="whitespace-pre-wrap break-all sm:break-normal">{agentPrompt}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    agentPrompt,
                    "box-prompt",
                    "Đã sao chép câu lệnh + link tài liệu cho AI Agent."
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedKey === "box-prompt" ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "box-prompt" ? "Đã sao chép" : "Copy lệnh cho Agent"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    urls.llmsFullUrl,
                    "box-link",
                    "Đã sao chép đường link llms-full.txt."
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedKey === "box-link" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <FileCode2 className="w-3.5 h-3.5 text-zinc-500" />
                )}
                <span>
                  {copiedKey === "box-link" ? "Đã sao chép link" : "Copy link llms-full.txt"}
                </span>
              </button>

              <a
                href={urls.readmeDownloadUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-zinc-500" />
                <span>Tải README.md</span>
              </a>
            </div>
          </section>

          {/* Main Markdown Document */}
          {loadingDoc ? (
            <div className="space-y-4 animate-pulse py-4">
              <div className="h-8 w-2/3 bg-zinc-100 rounded-lg" />
              <div className="h-14 w-full bg-zinc-100 rounded-lg" />
              <div className="h-4 w-5/6 bg-zinc-100 rounded" />
              <div className="h-4 w-4/6 bg-zinc-100 rounded" />
              <div className="h-32 w-full bg-zinc-100 rounded-xl" />
            </div>
          ) : docError ? (
            <div className="p-6 rounded-xl border border-rose-200 bg-rose-50/70 text-center space-y-3">
              <AlertCircle className="w-7 h-7 text-rose-600 mx-auto" />
              <p className="text-xs font-semibold text-rose-800">{docError}</p>
              <button
                type="button"
                onClick={() => fetchMarkdown()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Thử tải lại</span>
              </button>
            </div>
          ) : (
            <DocsMarkdown content={markdown} onNavigateSlug={handleNavigateChapter} />
          )}

          {/* Previous / Next Chapter Navigation */}
          <nav
            aria-label="Chuyển chương tài liệu"
            className="mt-12 pt-6 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {prevDoc ? (
              <button
                type="button"
                onClick={() => handleNavigateChapter(prevDoc.slug)}
                className="p-4 rounded-xl border border-zinc-200 hover:border-blue-300 hover:bg-blue-50/30 text-left transition-colors cursor-pointer group"
              >
                <div className="inline-flex items-center gap-1 text-[11px] text-zinc-500 mb-1">
                  <ArrowLeft className="w-3 h-3" />
                  <span>Chương trước</span>
                </div>
                <div className="text-xs font-semibold text-zinc-900 group-hover:text-blue-700">
                  {prevDoc.title}
                </div>
              </button>
            ) : (
              <div />
            )}

            {nextDoc && (
              <button
                type="button"
                onClick={() => handleNavigateChapter(nextDoc.slug)}
                className="p-4 rounded-xl border border-zinc-200 hover:border-blue-300 hover:bg-blue-50/30 text-right transition-colors cursor-pointer group"
              >
                <div className="inline-flex items-center gap-1 text-[11px] text-zinc-500 mb-1">
                  <span>Tiếp theo</span>
                  <ArrowRight className="w-3 h-3" />
                </div>
                <div className="text-xs font-semibold text-zinc-900 group-hover:text-blue-700">
                  {nextDoc.title}
                </div>
              </button>
            )}
          </nav>
        </main>

        {/* Right "On This Page" TOC */}
        <aside className="hidden xl:block w-56 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto custom-scrollbar">
          {headings.length > 0 && (
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400 mb-2.5">
                Trên trang này
              </div>
              <ul className="space-y-1.5 border-l border-zinc-200 pl-3">
                {headings.map((h) => (
                  <li key={h.id} className={h.depth === 3 ? "pl-2.5" : ""}>
                    <a
                      href={`#${h.id}`}
                      className="block text-[11.5px] text-zinc-500 hover:text-blue-600 transition-colors leading-snug"
                    >
                      {h.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
