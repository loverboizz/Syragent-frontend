import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  FileCode,
  Trash2,
  Layers,
  RefreshCw,
  Globe,
  MessageSquare,
  Search,
  ChevronDown,
  ChevronRight,
  Pencil,
  Check,
  X,
  Power,
  AlertCircle,
  Database,
  BookOpen,
  SlidersHorizontal,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";

const ACCEPTED_FILE_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".doc",
  ".xlsx",
  ".xlsm",
  ".xls",
  ".txt",
  ".md",
  ".markdown",
  ".csv",
  ".json",
  ".html",
  ".htm",
];

const ACCEPTED_FILE_ATTR = ACCEPTED_FILE_EXTENSIONS.join(",");

const INGEST_TABS = [
  { id: "file", label: "Tải File", icon: UploadCloud },
  { id: "text", label: "Nhập Văn Bản", icon: FileText },
  { id: "qa", label: "Thêm Hỏi–Đáp (Q&A)", icon: MessageSquare },
  { id: "url", label: "Nhập Website URL", icon: Globe },
];

const SOURCE_TYPE_META = {
  file: { label: "File", className: "bg-zinc-100 text-zinc-700 border-zinc-200" },
  text: { label: "Text", className: "bg-zinc-100 text-zinc-700 border-zinc-200" },
  qa: { label: "Q&A", className: "bg-blue-50 text-blue-700 border-blue-200" },
  url: { label: "URL", className: "bg-blue-50 text-blue-700 border-blue-200" },
};

const MATCH_TYPE_META = {
  hybrid: { label: "Hybrid", className: "bg-blue-50 text-blue-700 border-blue-200" },
  vector: { label: "Vector", className: "bg-zinc-100 text-zinc-800 border-zinc-200" },
  keyword: { label: "Keyword", className: "bg-zinc-50 text-zinc-600 border-zinc-200" },
};

function normalizeSourceSummary(src) {
  const chunkCount = src?.chunk_count ?? src?.total_chunks ?? 0;
  const activeChunkCount = src?.active_chunk_count ?? src?.active_chunks ?? 0;
  const isActive =
    src?.is_active !== undefined ? Boolean(src.is_active) : activeChunkCount > 0;
  return {
    source: src?.source || "(Không rõ nguồn)",
    source_type: (src?.source_type || "file").toLowerCase(),
    chunk_count: Number(chunkCount) || 0,
    active_chunk_count: Number(activeChunkCount) || 0,
    is_active: isActive,
    total_chars: Number(src?.total_chars ?? 0) || 0,
    updated_at: src?.updated_at || null,
  };
}

function sortChunksByIndex(list) {
  return [...(list || [])].sort((a, b) => {
    const idxA = a.chunk_index ?? Number.MAX_SAFE_INTEGER;
    const idxB = b.chunk_index ?? Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) return idxA - idxB;
    return String(a.created_at || "").localeCompare(String(b.created_at || ""));
  });
}

function formatDateTime(isoString) {
  if (!isoString) return "—";
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function getSourceIcon(sourceName, sourceType) {
  const type = (sourceType || "").toLowerCase();
  if (type === "url") {
    return <Globe className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} />;
  }
  if (type === "qa") {
    return <MessageSquare className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} />;
  }
  if (type === "text") {
    return <FileText className="w-4 h-4 text-zinc-600 shrink-0" strokeWidth={1.75} />;
  }

  const ext = (sourceName || "").split(".").pop().toLowerCase();
  if (["xlsx", "xlsm", "xls", "csv"].includes(ext)) {
    return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={1.75} />;
  }
  if (["html", "htm", "json", "md", "markdown"].includes(ext)) {
    return <FileCode className="w-4 h-4 text-amber-600 shrink-0" strokeWidth={1.75} />;
  }
  if (["docx", "doc"].includes(ext)) {
    return <FileText className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} />;
  }
  return <FileText className="w-4 h-4 text-zinc-600 shrink-0" strokeWidth={1.75} />;
}

export function KnowledgeTab({ services = [], preselectedServiceId, reloadKey = 0, onKnowledgeChanged }) {
  const [serviceSelection, setServiceSelection] = useState({
    serviceId: preselectedServiceId || "",
    preselected: preselectedServiceId || "",
  });
  const selectedServiceId =
    (serviceSelection.preselected === (preselectedServiceId || "")
      ? serviceSelection.serviceId
      : preselectedServiceId) ||
    services[0]?.id ||
    "";

  const [agent, setAgent] = useState(null);
  const [sources, setSources] = useState([]);
  const [loadingSources, setLoadingSources] = useState(false);

  // Ingestion Panel State
  const [activeIngestTab, setActiveIngestTab] = useState("file");
  const [ingesting, setIngesting] = useState(false);

  // Tab 1: File Upload
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileReplaceExisting, setFileReplaceExisting] = useState(true);
  const [uploadReportState, setUploadReportState] = useState({ serviceId: "", items: null });
  const fileInputRef = useRef(null);

  // Tab 2: Text Input
  const [textSource, setTextSource] = useState("");
  const [textContent, setTextContent] = useState("");
  const [textReplaceExisting, setTextReplaceExisting] = useState(false);

  // Tab 3: Q&A Input
  const [qaQuestion, setQaQuestion] = useState("");
  const [qaAnswer, setQaAnswer] = useState("");
  const [qaSource, setQaSource] = useState("");

  // Tab 4: Website URL Input
  const [urlInput, setUrlInput] = useState("");
  const [urlSource, setUrlSource] = useState("");
  const [urlReplaceExisting, setUrlReplaceExisting] = useState(true);

  // Level 1 & Level 2 Knowledge Manager State (scoped per selectedServiceId)
  const [sourceFilter, setSourceFilter] = useState("");
  const [expandedSourceState, setExpandedSourceState] = useState({ serviceId: "", source: null });
  const [sourceChunksState, setSourceChunksState] = useState({
    serviceId: "",
    source: "",
    items: [],
  });
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [chunkSearch, setChunkSearch] = useState("");
  const [expandedContentMap, setExpandedContentMap] = useState({});

  // Chunk Editing & Row Mutations
  const [editingChunkId, setEditingChunkId] = useState(null);
  const [editingContent, setEditingContent] = useState("");
  const [savingChunkId, setSavingChunkId] = useState(null);
  const [togglingSourceName, setTogglingSourceName] = useState(null);
  const [resyncingSourceName, setResyncingSourceName] = useState(null);
  const [togglingChunkId, setTogglingChunkId] = useState(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: "source" | "chunk", source?, chunkId?, label }
  const [deleting, setDeleting] = useState(false);

  // Retrieval Test Sandbox
  const [sandboxQuery, setSandboxQuery] = useState("");
  const [sandboxTopK, setSandboxTopK] = useState(4);
  const [sandboxTesting, setSandboxTesting] = useState(false);
  const [sandboxResultState, setSandboxResultState] = useState({ serviceId: "", data: null });

  const expandedSource =
    expandedSourceState.serviceId === selectedServiceId ? expandedSourceState.source : null;
  const sourceChunks =
    sourceChunksState.serviceId === selectedServiceId &&
    sourceChunksState.source === expandedSource
      ? sourceChunksState.items
      : [];
  const lastUploadReport =
    uploadReportState.serviceId === selectedServiceId ? uploadReportState.items : null;
  const sandboxResults =
    sandboxResultState.serviceId === selectedServiceId ? sandboxResultState.data : null;

  const setExpandedSource = useCallback(
    (sourceName) => {
      setExpandedSourceState({ serviceId: selectedServiceId, source: sourceName });
    },
    [selectedServiceId]
  );

  const setSourceChunks = useCallback(
    (items, sourceName = expandedSource) => {
      setSourceChunksState({
        serviceId: selectedServiceId,
        source: sourceName || "",
        items: items || [],
      });
    },
    [selectedServiceId, expandedSource]
  );

  const setLastUploadReport = useCallback(
    (items) => {
      setUploadReportState({ serviceId: selectedServiceId, items });
    },
    [selectedServiceId]
  );

  const setSandboxResults = useCallback(
    (data) => {
      setSandboxResultState({ serviceId: selectedServiceId, data });
    },
    [selectedServiceId]
  );

  const knowledgeCacheRef = useRef({});
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canReadKnowledge = hasPermission("knowledge:read");
  const canWriteKnowledge = hasPermission("knowledge:write");
  const canDeleteKnowledge = hasPermission("knowledge:delete");
  const canConfigureAgent = hasPermission("agent:configure");

  const handleServiceChange = (nextServiceId) => {
    setServiceSelection({
      serviceId: nextServiceId,
      preselected: preselectedServiceId || "",
    });
    setChunkSearch("");
    setEditingChunkId(null);
    setEditingContent("");
    setExpandedContentMap({});
  };

  const loadSeqRef = useRef(0);
  const chunkSeqRef = useRef(0);
  const [initializingAgent, setInitializingAgent] = useState(false);

  const fetchChunksForSource = useCallback(
    async (targetAgentId, sourceName, searchTerm = "") => {
      const reqSeq = ++chunkSeqRef.current;
      if (!targetAgentId || !canReadKnowledge || !sourceName) {
        setSourceChunks([], sourceName);
        return [];
      }
      setLoadingChunks(true);
      try {
        const params = new URLSearchParams({
          source: sourceName,
          limit: "200",
        });
        if (searchTerm.trim()) {
          params.set("search", searchTerm.trim());
        }
        const data = await apiRequest(
          `/api/v1/agents/${targetAgentId}/documents?${params.toString()}`
        );
        if (chunkSeqRef.current !== reqSeq) return [];
        const sorted = sortChunksByIndex(data || []);
        setSourceChunks(sorted, sourceName);
        if (selectedServiceId && knowledgeCacheRef.current[selectedServiceId]) {
          knowledgeCacheRef.current[selectedServiceId].chunksBySource = {
            ...(knowledgeCacheRef.current[selectedServiceId].chunksBySource || {}),
            [sourceName]: sorted,
          };
        }
        return sorted;
      } catch (err) {
        if (chunkSeqRef.current !== reqSeq) return [];
        showToast(err.message || "Không thể tải danh sách đoạn tri thức", "error");
        return [];
      } finally {
        if (chunkSeqRef.current === reqSeq) setLoadingChunks(false);
      }
    },
    [canReadKnowledge, selectedServiceId, setSourceChunks, showToast]
  );

  // Load Agent & Document Sources (Level 1) with Cache & sequence guard (NEVER auto-POSTs DB writes on mount)
  const loadAgentAndSources = useCallback(
    async (forceRefresh = false) => {
      if (!selectedServiceId) return;
      const targetServiceId = selectedServiceId;
      const reqSeq = ++loadSeqRef.current;

      if (!forceRefresh && knowledgeCacheRef.current[targetServiceId]) {
        const cached = knowledgeCacheRef.current[targetServiceId];
        setAgent(cached.agent);
        setSources(cached.sources || []);
        return;
      }

      setLoadingSources(true);
      try {
        const srv = await apiRequest(`/api/v1/services/${targetServiceId}`);
        if (loadSeqRef.current !== reqSeq) return;

        const targetAgent = srv.agent || null;
        setAgent(targetAgent);

        let normalizedSources = [];
        if (targetAgent?.id && canReadKnowledge) {
          const rawSources = await apiRequest(
            `/api/v1/agents/${targetAgent.id}/documents/sources`
          );
          if (loadSeqRef.current !== reqSeq) return;
          normalizedSources = (rawSources || []).map(normalizeSourceSummary);
          setSources(normalizedSources);
        } else {
          setSources([]);
        }

        knowledgeCacheRef.current[targetServiceId] = {
          agent: targetAgent,
          sources: normalizedSources,
          chunksBySource: {},
        };
      } catch (err) {
        if (loadSeqRef.current !== reqSeq) return;
        showToast(err.message || "Không thể tải kho tri thức", "error");
      } finally {
        if (loadSeqRef.current === reqSeq) setLoadingSources(false);
      }
    },
    [selectedServiceId, canReadKnowledge, showToast]
  );

  const handleInitDefaultAgent = async () => {
    if (!selectedServiceId || !canConfigureAgent || initializingAgent) return;
    setInitializingAgent(true);
    try {
      const created = await apiRequest("/api/v1/agents/", {
        method: "POST",
        json: {
          service_id: selectedServiceId,
          llm_provider: "google",
          model_name: "models/gemini-3.6-flash",
        },
      });
      delete knowledgeCacheRef.current[selectedServiceId];
      setAgent(created || null);
      showToast("Đã kích hoạt Trợ lý AI mặc định cho dịch vụ!", "success");
      onKnowledgeChanged?.();
      await loadAgentAndSources(true);
    } catch (err) {
      showToast(err.message || "Không thể kích hoạt Trợ lý AI", "error");
    } finally {
      setInitializingAgent(false);
    }
  };

  // Load sources asynchronously when selectedServiceId changes
  useEffect(() => {
    if (!selectedServiceId) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) {
        loadAgentAndSources(false);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedServiceId, loadAgentAndSources]);

  // Refresh sources if another tab (e.g., ConversationsTab 1-Click Q&A) mutated Knowledge Base
  useEffect(() => {
    if (!reloadKey || !selectedServiceId) return;
    delete knowledgeCacheRef.current[selectedServiceId];
    loadAgentAndSources(true);
  }, [reloadKey, selectedServiceId, loadAgentAndSources]);

  // Debounced server-side search when a source is expanded (single owner — immediate when search is empty)
  useEffect(() => {
    if (!expandedSource || !agent?.id || !canReadKnowledge) return;
    const delay = chunkSearch.trim() ? 280 : 0;
    const timer = setTimeout(() => {
      fetchChunksForSource(agent.id, expandedSource, chunkSearch);
    }, delay);
    return () => clearTimeout(timer);
  }, [chunkSearch, expandedSource, agent?.id, canReadKnowledge, fetchChunksForSource]);

  // Invalidate cache, refresh Level 1 sources + Level 2 expanded chunks, and notify parent
  const invalidateAndRefresh = useCallback(
    async (targetAgentId = agent?.id) => {
      if (selectedServiceId) {
        delete knowledgeCacheRef.current[selectedServiceId];
      }
      await loadAgentAndSources(true);

      const effectiveAgentId = targetAgentId || agent?.id;
      if (expandedSource && effectiveAgentId && canReadKnowledge) {
        const refreshedSources =
          knowledgeCacheRef.current[selectedServiceId]?.sources || [];
        const stillExists = refreshedSources.some((s) => s.source === expandedSource);
        if (stillExists) {
          await fetchChunksForSource(effectiveAgentId, expandedSource, chunkSearch);
        } else {
          setExpandedSource(null);
          setSourceChunks([]);
          setEditingChunkId(null);
        }
      }

      if (onKnowledgeChanged) {
        onKnowledgeChanged();
      }
    },
    [
      selectedServiceId,
      agent?.id,
      expandedSource,
      chunkSearch,
      canReadKnowledge,
      loadAgentAndSources,
      fetchChunksForSource,
      setExpandedSource,
      setSourceChunks,
      onKnowledgeChanged,
    ]
  );

  // ---------------------------------------------------------------------------
  // Ingestion Handlers
  // ---------------------------------------------------------------------------
  const addFiles = (newFiles) => {
    const filtered = newFiles.filter((f) => {
      const dotIdx = f.name.lastIndexOf(".");
      if (dotIdx === -1) return false;
      const ext = f.name.slice(dotIdx).toLowerCase();
      return ACCEPTED_FILE_EXTENSIONS.includes(ext);
    });

    if (filtered.length < newFiles.length) {
      showToast(
        "Một số file bị bỏ qua do không thuộc định dạng hỗ trợ (.pdf, .docx, .xlsx, .txt, .md, .csv, .json, .html)",
        "info"
      );
    }

    if (filtered.length > 0) {
      setSelectedFiles((prev) => [...prev, ...filtered]);
      setLastUploadReport(null);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(Array.from(e.target.files));
    }
  };

  const removeFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadBatch = async () => {
    if (selectedFiles.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 file tài liệu để tải lên", "info");
      return;
    }
    if (!agent?.id) {
      showToast("Trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau giây lát.", "error");
      return;
    }

    setIngesting(true);
    setLastUploadReport(null);
    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });
      formData.append("replace_existing", String(fileReplaceExisting));

      const res = await apiRequest(`/api/v1/agents/${agent.id}/documents/upload`, {
        method: "POST",
        body: formData,
      });

      const failedFiles = (res?.files_processed || []).filter((f) => f.status === "error");
      if (failedFiles.length > 0) {
        setLastUploadReport(res.files_processed);
      }

      showToast(
        res?.message || `Đã nạp thành công ${selectedFiles.length} file vào kho tri thức!`,
        failedFiles.length > 0 ? "info" : "success"
      );
      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Lỗi khi vector hóa tài liệu", "error");
    } finally {
      setIngesting(false);
    }
  };

  const handleIngestText = async (e) => {
    e.preventDefault();
    const trimmedContent = textContent.trim();
    if (trimmedContent.length < 10) {
      showToast("Nội dung văn bản cần tối thiểu 10 ký tự.", "info");
      return;
    }
    if (!agent?.id) {
      showToast("Trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau giây lát.", "error");
      return;
    }

    setIngesting(true);
    try {
      const res = await apiRequest(`/api/v1/agents/${agent.id}/documents/text`, {
        method: "POST",
        json: {
          source: textSource.trim() || "manual_input",
          content: trimmedContent,
          replace_existing: textReplaceExisting,
        },
      });
      showToast(
        res?.message || `Đã vector hóa thành công ${res?.chunks_created ?? ""} đoạn văn bản!`,
        "success"
      );
      setTextContent("");
      setTextSource("");
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể nạp văn bản vào kho tri thức", "error");
    } finally {
      setIngesting(false);
    }
  };

  const handleIngestQA = async (e) => {
    e.preventDefault();
    const q = qaQuestion.trim();
    const a = qaAnswer.trim();
    if (!q || !a) {
      showToast("Vui lòng nhập đầy đủ cả câu hỏi và câu trả lời.", "info");
      return;
    }
    if (!agent?.id) {
      showToast("Trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau giây lát.", "error");
      return;
    }

    setIngesting(true);
    try {
      const payload = {
        question: q,
        answer: a,
      };
      if (qaSource.trim()) {
        payload.source = qaSource.trim();
      }
      const res = await apiRequest(`/api/v1/agents/${agent.id}/documents/qa`, {
        method: "POST",
        json: payload,
      });
      showToast(res?.message || "Đã lưu cặp Hỏi–Đáp (Q&A) vào kho tri thức!", "success");
      setQaQuestion("");
      setQaAnswer("");
      setQaSource("");
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể lưu cặp Hỏi–Đáp", "error");
    } finally {
      setIngesting(false);
    }
  };

  const handleIngestUrl = async (e) => {
    e.preventDefault();
    const targetUrl = urlInput.trim();
    if (!targetUrl) {
      showToast("Vui lòng nhập địa chỉ Website (URL).", "info");
      return;
    }
    if (!agent?.id) {
      showToast("Trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau giây lát.", "error");
      return;
    }

    setIngesting(true);
    try {
      const payload = {
        url: targetUrl,
        replace_existing: urlReplaceExisting,
      };
      if (urlSource.trim()) {
        payload.source = urlSource.trim();
      }
      const res = await apiRequest(`/api/v1/agents/${agent.id}/documents/url`, {
        method: "POST",
        json: payload,
      });
      showToast(res?.message || "Đã thu thập và vector hóa nội dung từ Website URL!", "success");
      setUrlInput("");
      setUrlSource("");
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể thu thập nội dung từ URL", "error");
    } finally {
      setIngesting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Level 1 & Level 2 Knowledge Management Handlers
  // ---------------------------------------------------------------------------
  const handleToggleExpandSource = (sourceName) => {
    if (expandedSource === sourceName) {
      setExpandedSource(null);
      setSourceChunks([]);
      setChunkSearch("");
      setEditingChunkId(null);
      return;
    }
    setExpandedSource(sourceName);
    setChunkSearch("");
    setEditingChunkId(null);
  };

  const handleToggleSourceActive = async (src) => {
    if (!agent?.id || !canWriteKnowledge) return;
    setTogglingSourceName(src.source);
    try {
      await apiRequest(`/api/v1/agents/${agent.id}/documents/sources/toggle`, {
        method: "PATCH",
        json: {
          source: src.source,
          is_active: !src.is_active,
        },
      });
      showToast(
        !src.is_active
          ? `Đã kích hoạt lại nguồn "${src.source}"`
          : `Đã tạm tắt nguồn "${src.source}" khỏi tìm kiếm RAG`,
        "success"
      );
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể thay đổi trạng thái tài liệu", "error");
    } finally {
      setTogglingSourceName(null);
    }
  };

  const handleResyncUrlSource = async (src) => {
    if (!agent?.id || !canWriteKnowledge) return;
    setResyncingSourceName(src.source);
    try {
      const res = await apiRequest(`/api/v1/agents/${agent.id}/documents/url`, {
        method: "POST",
        json: {
          url: src.source,
          source: src.source,
          replace_existing: true,
        },
      });
      showToast(
        res?.message || `Đã đồng bộ lại dữ liệu từ "${src.source}"!`,
        "success"
      );
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể đồng bộ lại URL", "error");
    } finally {
      setResyncingSourceName(null);
    }
  };

  const handleStartEditChunk = (chunk) => {
    setEditingChunkId(chunk.id);
    setEditingContent(chunk.content || "");
  };

  const handleSaveChunkContent = async (chunkId) => {
    const trimmed = editingContent.trim();
    if (!trimmed) {
      showToast("Nội dung đoạn tri thức không được để trống.", "info");
      return;
    }
    if (!agent?.id) return;

    setSavingChunkId(chunkId);
    try {
      await apiRequest(`/api/v1/agents/${agent.id}/documents/${chunkId}`, {
        method: "PATCH",
        json: { content: trimmed },
      });
      showToast("Đã cập nhật nội dung và vector hóa lại đoạn tri thức!", "success");
      setEditingChunkId(null);
      setEditingContent("");
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể cập nhật đoạn tri thức", "error");
    } finally {
      setSavingChunkId(null);
    }
  };

  const handleToggleChunkActive = async (chunk) => {
    if (!agent?.id || !canWriteKnowledge) return;
    setTogglingChunkId(chunk.id);
    try {
      await apiRequest(`/api/v1/agents/${agent.id}/documents/${chunk.id}`, {
        method: "PATCH",
        json: { is_active: !chunk.is_active },
      });
      showToast(
        !chunk.is_active ? "Đã bật đoạn tri thức" : "Đã tạm tắt đoạn tri thức",
        "success"
      );
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể cập nhật trạng thái đoạn tri thức", "error");
    } finally {
      setTogglingChunkId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !agent?.id) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === "source") {
        await apiRequest(
          `/api/v1/agents/${agent.id}/documents?source=${encodeURIComponent(deleteTarget.source)}`,
          { method: "DELETE" }
        );
        showToast(`Đã xóa toàn bộ tài liệu "${deleteTarget.source}"!`, "success");
        if (expandedSource === deleteTarget.source) {
          setExpandedSource(null);
          setSourceChunks([]);
        }
      } else if (deleteTarget.type === "chunk") {
        await apiRequest(`/api/v1/agents/${agent.id}/documents/${deleteTarget.chunkId}`, {
          method: "DELETE",
        });
        showToast("Đã xóa đoạn tri thức thành công!", "success");
      }
      setDeleteTarget(null);
      await invalidateAndRefresh(agent.id);
    } catch (err) {
      showToast(err.message || "Không thể thực hiện thao tác xóa", "error");
    } finally {
      setDeleting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Retrieval Test Sandbox Handler
  // ---------------------------------------------------------------------------
  const handleRunSearchTest = async (e) => {
    e.preventDefault();
    const q = sandboxQuery.trim();
    if (!q) {
      showToast("Vui lòng nhập câu hỏi hoặc từ khóa cần kiểm thử.", "info");
      return;
    }
    if (!agent?.id) {
      showToast("Trợ lý AI chưa sẵn sàng.", "error");
      return;
    }

    setSandboxTesting(true);
    try {
      const res = await apiRequest(`/api/v1/agents/${agent.id}/documents/search-test`, {
        method: "POST",
        json: {
          query: q,
          top_k: Number(sandboxTopK) || 4,
        },
      });
      const rawList = Array.isArray(res)
        ? res
        : res?.results || res?.chunks || res?.items || [];
      const normalized = rawList.map((item, idx) => {
        const chunkObj = item.chunk || item;
        return {
          id: chunkObj.id || item.chunk_id || `res-${idx}`,
          content: chunkObj.content ?? item.content ?? "",
          source: chunkObj.source ?? item.source ?? "(Không rõ nguồn)",
          chunk_index: chunkObj.chunk_index ?? item.chunk_index ?? 0,
          similarity_score: Number(item.similarity_score ?? item.score ?? 0),
          match_type: String(item.match_type || "vector").toLowerCase(),
        };
      });
      setSandboxResults({
        query: q,
        items: normalized,
      });
    } catch (err) {
      showToast(err.message || "Lỗi khi kiểm thử truy xuất RAG", "error");
    } finally {
      setSandboxTesting(false);
    }
  };

  // Derived Totals & Filtered Sources
  const filteredSources = useMemo(() => {
    const q = sourceFilter.trim().toLowerCase();
    if (!q) return sources;
    return sources.filter(
      (s) =>
        s.source.toLowerCase().includes(q) ||
        s.source_type.toLowerCase().includes(q)
    );
  }, [sources, sourceFilter]);

  const { totalChunksCount, totalActiveChunksCount } = useMemo(() => {
    return sources.reduce(
      (acc, s) => {
        acc.totalChunksCount += s.chunk_count;
        acc.totalActiveChunksCount += s.active_chunk_count;
        return acc;
      },
      { totalChunksCount: 0, totalActiveChunksCount: 0 }
    );
  }, [sources]);

  const toggleContentExpand = (chunkId) => {
    setExpandedContentMap((prev) => ({
      ...prev,
      [chunkId]: !prev[chunkId],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-bold tracking-tight text-zinc-950">
            Kho Tri Thức & Quản Lý Vector (RAG)
          </h3>
          <p className="text-xs text-zinc-600 mt-0.5">
            Nạp tài liệu đa nguồn, quản lý chi tiết từng đoạn tri thức và kiểm thử truy xuất Hybrid RAG
          </p>
        </div>
        {canReadKnowledge && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-zinc-200 text-xs text-zinc-600 shadow-hairline">
              <Database className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              <span className="font-mono tabular-nums font-medium text-zinc-900">
                {sources.length}
              </span>
              <span>nguồn</span>
              <span className="text-zinc-300">·</span>
              <span className="font-mono tabular-nums font-medium text-zinc-900">
                {totalActiveChunksCount}/{totalChunksCount}
              </span>
              <span>đoạn bật</span>
            </span>
          </div>
        )}
      </div>

      {/* Service Selector Card */}
      <div className="bg-white rounded-xl border border-zinc-200 p-5 shadow-hairline">
        <label className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-2">
          Chọn Dịch Vụ Cần Quản Lý Tri Thức
        </label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <select
            value={selectedServiceId}
            onChange={(e) => handleServiceChange(e.target.value)}
            className="flex-1 px-3.5 py-2.5 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-900 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150 bg-white"
          >
            {services.length === 0 ? (
              <option value="">Chưa có dịch vụ nào</option>
            ) : (
              services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))
            )}
          </select>
          {agent?.id ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] text-zinc-600 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Agent sẵn sàng</span>
              <span className="font-mono text-zinc-400">
                #{String(agent.id).slice(0, 8)}
              </span>
            </div>
          ) : (
            !loadingSources &&
            selectedServiceId && (
              <div className="inline-flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                  Dịch vụ chưa có Trợ lý AI
                </span>
                {canConfigureAgent && (
                  <button
                    type="button"
                    onClick={handleInitDefaultAgent}
                    disabled={initializingAgent}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {initializingAgent ? "Đang kích hoạt..." : "Kích hoạt Trợ lý AI mặc định"}
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {/* 4-Tab Ingestion Panel (Gated by knowledge:write) */}
      {canWriteKnowledge && (
        <div className="bg-white rounded-xl border border-zinc-200 shadow-hairline overflow-hidden">
          {/* Header & Segmented Tabs */}
          <div className="p-5 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-zinc-50/50">
            <div>
              <h4 className="font-bold text-sm text-zinc-950 flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
                <span>Nạp Dữ Liệu Vào Kho Tri Thức</span>
              </h4>
              <p className="text-xs text-zinc-500 mt-0.5">
                Chọn phương thức nạp tài liệu để tự động tách đoạn và tạo vector embedding
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Phương thức nạp tri thức"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-100 border border-zinc-200/80"
            >
              {INGEST_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeIngestTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveIngestTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 ${
                      isActive
                        ? "bg-white text-zinc-950 shadow-hairline border border-zinc-200/80"
                        : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200/50 border border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${isActive ? "text-blue-600" : "text-zinc-500"}`}
                      strokeWidth={1.75}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {/* TAB 1: TẢI FILE */}
            {activeIngestTab === "file" && (
              <div className="space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-colors duration-150 flex flex-col items-center justify-center gap-2.5 ${
                    isDragOver
                      ? "border-blue-600 bg-blue-50/60"
                      : "border-zinc-300 hover:border-blue-500 hover:bg-zinc-50"
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept={ACCEPTED_FILE_ATTR}
                    className="hidden"
                  />
                  <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-zinc-200 text-blue-600 flex items-center justify-center">
                    <UploadCloud className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-zinc-800">
                      Kéo & thả nhiều tệp tài liệu vào đây, hoặc{" "}
                      <span className="text-blue-600 hover:underline">chọn từ máy tính</span>
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-1 font-mono">
                      .pdf, .docx, .doc, .xlsx, .xlsm, .xls, .txt, .md, .markdown, .csv, .json, .html, .htm
                    </p>
                  </div>
                </div>

                {/* Replace Existing Checkbox */}
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={fileReplaceExisting}
                    onChange={(e) => setFileReplaceExisting(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span className="text-xs font-medium text-zinc-700">
                    Tự động ghi đè nếu trùng tên file
                  </span>
                </label>

                {/* Selected Files Queue */}
                {selectedFiles.length > 0 && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                      <span>
                        Danh sách file chờ tải lên (
                        <span className="font-mono tabular-nums">{selectedFiles.length}</span>)
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedFiles([])}
                        className="text-[11px] font-medium text-zinc-500 hover:text-rose-600 transition-colors duration-150"
                      >
                        Xóa tất cả
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto custom-scrollbar">
                      {selectedFiles.map((file, idx) => (
                        <div
                          key={`${file.name}-${idx}`}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {getSourceIcon(file.name, "file")}
                            <span
                              className="font-medium text-zinc-900 truncate"
                              title={file.name}
                            >
                              {file.name}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
                              {(file.size / 1024).toFixed(1)} KB
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFile(idx);
                            }}
                            className="text-zinc-400 hover:text-rose-600 p-1 rounded-md transition-colors duration-150"
                            title="Bỏ file này"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={ingesting}
                      onClick={handleUploadBatch}
                      className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-hairline transition-colors duration-150 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Layers className="w-4 h-4" strokeWidth={1.75} />
                      <span>
                        {ingesting
                          ? `Đang trích xuất & Vector hóa ${selectedFiles.length} tệp...`
                          : `Bắt Đầu Vector Hóa (${selectedFiles.length} Tệp)`}
                      </span>
                    </button>
                  </div>
                )}

                {lastUploadReport && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1">
                    <p className="text-xs font-semibold text-amber-800">
                      Chi tiết xử lý tệp tải lên:
                    </p>
                    {lastUploadReport.map((item, idx) => (
                      <div
                        key={`${item.filename}-${idx}`}
                        className="text-[11px] flex items-center justify-between gap-2 text-zinc-700"
                      >
                        <span className="font-mono truncate">{item.filename}</span>
                        {item.status === "error" ? (
                          <span className="text-rose-700 font-medium shrink-0">
                            Lỗi: {item.error}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-mono tabular-nums shrink-0">
                            +{item.chunks_created} đoạn
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: NHẬP VĂN BẢN */}
            {activeIngestTab === "text" && (
              <form onSubmit={handleIngestText} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Tiêu đề nguồn tài liệu
                  </label>
                  <input
                    type="text"
                    value={textSource}
                    onChange={(e) => setTextSource(e.target.value)}
                    placeholder="VD: Chính sách bảo hành 2026.md (để trống sẽ dùng 'manual_input')"
                    maxLength={255}
                    className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">
                      Nội dung văn bản / Markdown <span className="text-rose-600">*</span>
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                      {textContent.trim().length} ký tự (tối thiểu 10)
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="Dán hoặc nhập nội dung chính sách, hướng dẫn nghiệp vụ, bảng giá Markdown..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150 leading-relaxed"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={textReplaceExisting}
                      onChange={(e) => setTextReplaceExisting(e.target.checked)}
                      className="w-4 h-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className="text-xs font-medium text-zinc-700">
                      Tự động ghi đè nếu trùng tiêu đề nguồn
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={ingesting || textContent.trim().length < 10}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-hairline transition-colors duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{ingesting ? "Đang vector hóa..." : "Vector Hóa Văn Bản"}</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: THÊM HỎI–ĐÁP (Q&A) */}
            {activeIngestTab === "qa" && (
              <form onSubmit={handleIngestQA} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      Câu hỏi thường gặp (Question) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={qaQuestion}
                      onChange={(e) => setQaQuestion(e.target.value)}
                      placeholder="VD: Thời gian bảo hành sản phẩm là bao lâu?"
                      className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      Câu trả lời chuẩn (Answer) <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={4}
                      value={qaAnswer}
                      onChange={(e) => setQaAnswer(e.target.value)}
                      placeholder="VD: Tất cả sản phẩm chính hãng được bảo hành 12 tháng 1 đổi 1 trong 30 ngày đầu..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150 leading-relaxed"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      Nhãn nguồn (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={qaSource}
                      onChange={(e) => setQaSource(e.target.value)}
                      placeholder="VD: FAQ Bảo hành (để trống hệ thống sẽ tự tạo nhãn nguồn)"
                      maxLength={255}
                      className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={ingesting || !qaQuestion.trim() || !qaAnswer.trim()}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-hairline transition-colors duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{ingesting ? "Đang lưu Q&A..." : "Lưu Cặp Hỏi–Đáp"}</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 4: NHẬP WEBSITE URL */}
            {activeIngestTab === "url" && (
              <form onSubmit={handleIngestUrl} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Địa chỉ Website (URL) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/chinh-sach-bao-hanh"
                    className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Nhãn nguồn (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={urlSource}
                    onChange={(e) => setUrlSource(e.target.value)}
                    placeholder="Mặc định dùng chính URL làm tên nguồn để hỗ trợ Đồng bộ lại"
                    maxLength={2048}
                    className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors duration-150"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={urlReplaceExisting}
                      onChange={(e) => setUrlReplaceExisting(e.target.checked)}
                      className="w-4 h-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className="text-xs font-medium text-zinc-700">
                      Tự động ghi đè nếu nguồn / URL đã tồn tại
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={ingesting || !urlInput.trim()}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-hairline transition-colors duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Globe className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{ingesting ? "Đang thu thập & vector hóa..." : "Thu Thập & Vector Hóa URL"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 2-Level Knowledge Manager (Tài liệu -> Chunks) */}
      <div className="bg-white rounded-xl border border-zinc-200 shadow-hairline overflow-hidden">
        <div className="p-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h4 className="font-bold text-sm text-zinc-950 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
              <span>Danh Sách Tài Liệu & Đoạn Tri Thức</span>
            </h4>
            <p className="text-xs text-zinc-500 mt-0.5">
              Quản lý theo từng nguồn tài liệu (Level 1) và xem, chỉnh sửa, bật/tắt từng đoạn chunk (Level 2)
            </p>
          </div>

          {canReadKnowledge && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  placeholder="Lọc theo tên tài liệu..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none w-48 sm:w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => invalidateAndRefresh(agent?.id)}
                disabled={loadingSources}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors duration-150 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingSources ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                <span>Làm mới</span>
              </button>
            </div>
          )}
        </div>

        {!canReadKnowledge ? (
          <div className="p-8 text-center text-xs text-zinc-500 flex flex-col items-center gap-2">
            <AlertCircle className="w-5 h-5 text-zinc-400" strokeWidth={1.75} />
            <span>Tài khoản của bạn chưa được cấp quyền xem kho tri thức (knowledge:read).</span>
          </div>
        ) : loadingSources ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            Đang tải danh sách nguồn tài liệu từ kho vector...
          </div>
        ) : filteredSources.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            {sources.length === 0
              ? "Kho tri thức của dịch vụ này đang trống. Hãy nạp tài liệu ở khu vực phía trên."
              : "Không tìm thấy nguồn tài liệu phù hợp với bộ lọc."}
          </div>
        ) : (
          <div className="divide-y divide-zinc-200">
            {filteredSources.map((src) => {
              const isExpanded = expandedSource === src.source;
              const typeMeta = SOURCE_TYPE_META[src.source_type] || SOURCE_TYPE_META.file;
              const isTogglingSource = togglingSourceName === src.source;
              const isResyncing = resyncingSourceName === src.source;

              return (
                <div key={src.source} className="bg-white">
                  {/* Level 1 Row */}
                  <div className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 hover:bg-zinc-50/70 transition-colors duration-150">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleToggleExpandSource(src.source)}
                        className="mt-0.5 p-1 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors duration-150 shrink-0"
                        title={isExpanded ? "Thu gọn danh sách đoạn" : "Mở xem các đoạn chunk"}
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>

                      <div className="mt-0.5 shrink-0">
                        {getSourceIcon(src.source, src.source_type)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleExpandSource(src.source)}
                            className="text-xs font-semibold text-zinc-950 hover:text-blue-600 text-left truncate max-w-full sm:max-w-md transition-colors duration-150"
                            title={src.source}
                          >
                            {src.source}
                          </button>

                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${typeMeta.className}`}
                          >
                            {typeMeta.label}
                          </span>

                          {src.is_active ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                              Đang bật
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                              Đã tắt
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-[11px] text-zinc-500">
                          <span className="font-mono tabular-nums">
                            <strong className="font-semibold text-zinc-800">
                              {src.active_chunk_count} / {src.chunk_count}
                            </strong>{" "}
                            đoạn hoạt động
                          </span>
                          <span className="font-mono tabular-nums">
                            {src.total_chars.toLocaleString("vi-VN")} ký tự
                          </span>
                          <span>Cập nhật: {formatDateTime(src.updated_at)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Level 1 Actions */}
                    <div className="flex flex-wrap items-center gap-2 pl-8 lg:pl-0 shrink-0">
                      {canWriteKnowledge && src.source_type === "url" && /^https?:\/\//i.test(src.source || "") && (
                        <button
                          type="button"
                          disabled={isResyncing}
                          onClick={() => handleResyncUrlSource(src)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors duration-150 disabled:opacity-50"
                          title="Thu thập lại dữ liệu mới nhất từ URL này"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 text-blue-600 ${
                              isResyncing ? "animate-spin" : ""
                            }`}
                            strokeWidth={1.75}
                          />
                          <span>{isResyncing ? "Đang đồng bộ..." : "Đồng bộ lại"}</span>
                        </button>
                      )}

                      {canWriteKnowledge && (
                        <button
                          type="button"
                          disabled={isTogglingSource}
                          onClick={() => handleToggleSourceActive(src)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 disabled:opacity-50 ${
                            src.is_active
                              ? "border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700"
                              : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                          }`}
                          title={
                            src.is_active
                              ? "Tạm tắt toàn bộ nguồn này khỏi truy xuất RAG"
                              : "Kích hoạt lại toàn bộ nguồn này"
                          }
                        >
                          <Power className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>
                            {isTogglingSource
                              ? "Đang xử lý..."
                              : src.is_active
                                ? "Tạm tắt"
                                : "Kích hoạt"}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleExpandSource(src.source)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                          isExpanded
                            ? "border-blue-200 bg-blue-50 text-blue-700"
                            : "border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700"
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{isExpanded ? "Thu gọn" : "Xem đoạn"}</span>
                      </button>

                      {canDeleteKnowledge && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: "source",
                              source: src.source,
                              label: `toàn bộ tài liệu "${src.source}" (${src.chunk_count} đoạn)`,
                            })
                          }
                          className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors duration-150"
                          title="Xóa toàn bộ tài liệu này"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Level 2: Expanded Chunks View */}
                  {isExpanded && (
                    <div className="bg-zinc-50 border-t border-zinc-200 p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                        <div className="relative flex-1 max-w-md">
                          <Search
                            className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"
                            strokeWidth={1.75}
                          />
                          <input
                            type="text"
                            value={chunkSearch}
                            onChange={(e) => setChunkSearch(e.target.value)}
                            placeholder="Tìm kiếm nội dung trong các đoạn chunk..."
                            className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
                          />
                          {chunkSearch && (
                            <button
                              type="button"
                              onClick={() => setChunkSearch("")}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                              title="Xóa từ khóa tìm kiếm"
                            >
                              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                          {loadingChunks
                            ? "Đang tải đoạn..."
                            : `Hiển thị ${sourceChunks.length} đoạn (theo chunk_index)`}
                        </span>
                      </div>

                      {loadingChunks ? (
                        <div className="py-6 text-center text-xs text-zinc-500 bg-white rounded-lg border border-zinc-200">
                          Đang tải danh sách các đoạn tri thức...
                        </div>
                      ) : sourceChunks.length === 0 ? (
                        <div className="py-6 text-center text-xs text-zinc-500 bg-white rounded-lg border border-zinc-200">
                          {chunkSearch
                            ? "Không có đoạn chunk nào khớp với từ khóa tìm kiếm."
                            : "Nguồn tài liệu này chưa có đoạn chunk nào."}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {sourceChunks.map((chunk, idx) => {
                            const isEditing = editingChunkId === chunk.id;
                            const isSavingThis = savingChunkId === chunk.id;
                            const isTogglingThis = togglingChunkId === chunk.id;
                            const chunkActive = chunk.is_active !== false;
                            const contentText = chunk.content || "";
                            const isLong = contentText.length > 420;
                            const isContentExpanded = Boolean(expandedContentMap[chunk.id]);

                            return (
                              <div
                                key={chunk.id}
                                className={`rounded-lg border p-4 space-y-2.5 transition-colors duration-150 ${
                                  chunkActive
                                    ? "bg-white border-zinc-200"
                                    : "bg-zinc-100/70 border-zinc-200/80"
                                }`}
                              >
                                {/* Chunk Metadata & Actions */}
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-100 border border-zinc-200 font-mono tabular-nums text-[11px] font-semibold text-zinc-800">
                                      #{chunk.chunk_index ?? idx}
                                    </span>
                                    {chunkActive ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-700">
                                        Hoạt động
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-200/70 border border-zinc-300 text-[11px] font-medium text-zinc-600">
                                        Đã tắt
                                      </span>
                                    )}
                                    <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                                      {contentText.length.toLocaleString("vi-VN")} ký tự
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    {canWriteKnowledge && !isEditing && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleStartEditChunk(chunk)}
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 transition-colors duration-150"
                                        >
                                          <Pencil className="w-3 h-3" strokeWidth={1.75} />
                                          <span>Sửa</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isTogglingThis}
                                          onClick={() => handleToggleChunkActive(chunk)}
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 transition-colors duration-150 disabled:opacity-50"
                                        >
                                          <Power className="w-3 h-3" strokeWidth={1.75} />
                                          <span>{chunkActive ? "Tắt" : "Bật"}</span>
                                        </button>
                                      </>
                                    )}
                                    {canDeleteKnowledge && !isEditing && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            type: "chunk",
                                            chunkId: chunk.id,
                                            label: `đoạn tri thức #${chunk.chunk_index ?? idx} của "${src.source}"`,
                                          })
                                        }
                                        className="p-1 rounded-md border border-zinc-200 bg-white text-zinc-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors duration-150"
                                        title="Xóa đoạn tri thức này"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Chunk Content or Inline Editor */}
                                {isEditing ? (
                                  <div className="space-y-2.5">
                                    <textarea
                                      rows={5}
                                      value={editingContent}
                                      onChange={(e) => setEditingContent(e.target.value)}
                                      className="w-full px-3 py-2 rounded-lg border border-blue-300 text-xs text-zinc-900 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none leading-relaxed"
                                    />
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                      <span className="text-[11px] text-zinc-500">
                                        Lưu thay đổi nội dung sẽ tự động tạo lại vector embedding.
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={isSavingThis}
                                          onClick={() => {
                                            setEditingChunkId(null);
                                            setEditingContent("");
                                          }}
                                          className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors duration-150"
                                        >
                                          Hủy
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isSavingThis || !editingContent.trim()}
                                          onClick={() => handleSaveChunkContent(chunk.id)}
                                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors duration-150 inline-flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                          <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                                          <span>
                                            {isSavingThis
                                              ? "Đang lưu & vector hóa..."
                                              : "Lưu thay đổi"}
                                          </span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <p
                                      className={`text-xs text-zinc-800 whitespace-pre-wrap leading-relaxed ${
                                        !chunkActive ? "text-zinc-500" : ""
                                      } ${isLong && !isContentExpanded ? "line-clamp-4" : ""}`}
                                    >
                                      {contentText}
                                    </p>
                                    {isLong && (
                                      <button
                                        type="button"
                                        onClick={() => toggleContentExpand(chunk.id)}
                                        className="mt-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                                      >
                                        {isContentExpanded ? "Thu gọn nội dung" : "Xem đầy đủ nội dung"}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Retrieval Test Sandbox (Gated by knowledge:read) */}
      {canReadKnowledge && (
        <div className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 shadow-hairline space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h4 className="font-bold text-sm text-zinc-950 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
                <span>Kiểm Thử Truy Xuất Hybrid RAG (Retrieval Sandbox)</span>
              </h4>
              <p className="text-xs text-zinc-500 mt-0.5">
                Đánh giá trực tiếp độ khớp Vector + Từ khóa (RRF) trên dữ liệu đang bật mà không tốn token LLM
              </p>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-zinc-100 border border-zinc-200 font-mono text-[11px] font-medium text-zinc-700 self-start sm:self-auto">
              0 LLM tokens
            </span>
          </div>

          <form
            onSubmit={handleRunSearchTest}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={sandboxQuery}
                onChange={(e) => setSandboxQuery(e.target.value)}
                placeholder="Nhập câu hỏi hoặc mã sản phẩm để kiểm thử truy xuất..."
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-zinc-600 shrink-0">Top-K:</label>
              <select
                value={sandboxTopK}
                onChange={(e) => setSandboxTopK(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-zinc-200 bg-white font-mono tabular-nums text-xs font-semibold text-zinc-900 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
              >
                {[2, 4, 6, 8, 10].map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={sandboxTesting || !sandboxQuery.trim()}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-hairline transition-colors duration-150 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{sandboxTesting ? "Đang truy xuất..." : "Kiểm thử truy xuất"}</span>
              </button>
            </div>
          </form>

          {sandboxResults && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between text-xs text-zinc-600">
                <span>
                  Kết quả cho truy vấn:{" "}
                  <span className="font-semibold text-zinc-900">"{sandboxResults.query}"</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                  {sandboxResults.items.length} đoạn khớp
                </span>
              </div>

              {sandboxResults.items.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500 rounded-lg border border-zinc-200 bg-zinc-50">
                  Không tìm thấy đoạn tri thức nào đang kích hoạt khớp với truy vấn này.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sandboxResults.items.map((item, idx) => {
                    const pct = Math.min(
                      100,
                      Math.max(0, Math.round((item.similarity_score || 0) * 100))
                    );
                    const matchMeta =
                      MATCH_TYPE_META[item.match_type] || MATCH_TYPE_META.vector;
                    const barColor =
                      pct >= 70
                        ? "bg-emerald-600"
                        : pct >= 40
                          ? "bg-blue-600"
                          : "bg-amber-500";

                    return (
                      <div
                        key={`${item.id}-${idx}`}
                        className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-zinc-500">
                              Top {idx + 1}
                            </span>
                            <span
                              className="text-xs font-semibold text-zinc-900 truncate max-w-xs sm:max-w-md"
                              title={item.source}
                            >
                              {item.source}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-zinc-200 font-mono tabular-nums text-[11px] font-medium text-zinc-700">
                              #{item.chunk_index}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${matchMeta.className}`}
                            >
                              {matchMeta.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="w-24 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-150 ${barColor}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-xs font-semibold text-zinc-900 w-10 text-right">
                              {pct}%
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-zinc-800 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-lg border border-zinc-200/80">
                          {item.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-knowledge-title"
        >
          <div className="bg-white rounded-xl border border-zinc-200 shadow-elevated max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h5
                  id="delete-knowledge-title"
                  className="text-sm font-bold text-zinc-950"
                >
                  Xác nhận xóa dữ liệu tri thức
                </h5>
                <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                  Bạn có chắc chắn muốn xóa {deleteTarget.label} khỏi cơ sở dữ liệu vector?
                  Thao tác này không thể hoàn tác.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors duration-150"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors duration-150 disabled:opacity-50"
              >
                {deleting ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
