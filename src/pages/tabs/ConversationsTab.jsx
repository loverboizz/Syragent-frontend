import React, { useState, useEffect, useRef } from "react";
import {
  MessagesSquare,
  MessageSquare,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  Bot,
  User,
  BookOpen,
  ChevronRight,
  ChevronDown,
  Wrench,
  ShieldAlert,
  Tag,
  ThumbsUp,
  ThumbsDown,
  BookmarkPlus,
  Loader2,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../../components/ui/ModalShell";
import { SimpleMarkdown, stripMarkdownPreview } from "../../components/ui/SimpleMarkdown";

export function ConversationsTab({
  services = [],
  preselectedServiceId = null,
  lockedServiceId = null,
  onQaSaved,
}) {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canReadConversations = hasPermission("conversation:read");
  const canUpdateConversation = hasPermission("conversation:update");
  const canDeleteConversation = hasPermission("conversation:delete");
  const canWriteKnowledge = hasPermission("knowledge:write");
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters
  const [selectedServiceId, setSelectedServiceId] = useState(
    lockedServiceId || preselectedServiceId || ""
  );
  const [selectedStatus, setSelectedStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const nextId = lockedServiceId || preselectedServiceId;
    if (nextId) {
      setSelectedServiceId(nextId);
    }
  }, [lockedServiceId, preselectedServiceId]);

  // Active Selected Session
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Status updating state
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [expandedTraces, setExpandedTraces] = useState({});

  // 1-Click Save-to-Q&A Modal State
  const [qaModalOpen, setQaModalOpen] = useState(false);
  const [qaQuestion, setQaQuestion] = useState("");
  const [qaAnswer, setQaAnswer] = useState("");
  const [qaSource, setQaSource] = useState("");
  const [savingQa, setSavingQa] = useState(false);

  const toggleTrace = (msgId) => {
    setExpandedTraces((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const handleOpenQaModal = (assistantMsg, msgIdx) => {
    const msgs = sessionDetail?.messages || [];
    let matchedUserQuestion = "";
    for (let i = msgIdx - 1; i >= 0; i--) {
      if (msgs[i]?.role === "user" && msgs[i]?.content?.trim()) {
        matchedUserQuestion = msgs[i].content.trim();
        break;
      }
    }
    setQaQuestion(matchedUserQuestion);
    setQaAnswer((assistantMsg?.content || "").trim());
    setQaSource(
      matchedUserQuestion
        ? `Q&A: ${matchedUserQuestion.slice(0, 60)}`
        : "Q&A từ Hội thoại"
    );
    setQaModalOpen(true);
  };

  const handleSaveQa = async (e) => {
    e.preventDefault();
    if (!sessionDetail?.agent_id) {
      showToast("Dịch vụ này chưa có Trợ lý AI để lưu Q&A.", "error");
      return;
    }
    if (!qaQuestion.trim() || !qaAnswer.trim()) {
      showToast("Vui lòng nhập đầy đủ Câu hỏi và Câu trả lời chuẩn.", "info");
      return;
    }

    setSavingQa(true);
    try {
      const payload = {
        question: qaQuestion.trim(),
        answer: qaAnswer.trim(),
      };
      if (qaSource.trim()) {
        payload.source = qaSource.trim();
      }
      const res = await apiRequest(
        `/api/v1/agents/${sessionDetail.agent_id}/documents/qa`,
        {
          method: "POST",
          json: payload,
        }
      );
      showToast(
        res?.message || "Đã lưu cặp Hỏi–Đáp (Q&A) vào Kho Tri Thức thành công!",
        "success"
      );
      setQaModalOpen(false);
      onQaSaved?.();
    } catch (err) {
      showToast(err.message || "Không thể lưu Q&A vào Kho Tri Thức", "error");
    } finally {
      setSavingQa(false);
    }
  };

  const messagesEndRef = useRef(null);
  const convSeqRef = useRef(0);
  const detailSeqRef = useRef(0);

  // Fetch Conversation Sessions List (sequence-guarded against rapid filter/service switching)
  const fetchConversations = async (silent = false) => {
    if (!canReadConversations) {
      setConversations([]);
      setLoading(false);
      setIsRefreshing(false);
      return;
    }
    const reqSeq = ++convSeqRef.current;
    if (silent) setIsRefreshing(true);
    else setLoading(true);

    try {
      let endpoint = "/api/v1/conversations/?limit=100";
      if (selectedServiceId) {
        endpoint += `&service_id=${selectedServiceId}`;
      }
      if (selectedStatus) {
        endpoint += `&status=${selectedStatus}`;
      }
      if (searchQuery.trim()) {
        endpoint += `&q=${encodeURIComponent(searchQuery.trim())}`;
      }

      const data = await apiRequest(endpoint);
      if (convSeqRef.current !== reqSeq) return;
      setConversations(data || []);

      // Auto-select first conversation if none is selected or current selection is gone
      if (data && data.length > 0) {
        const currentStillExists = data.some((c) => c.id === selectedSessionId);
        if (!selectedSessionId || !currentStillExists) {
          setSelectedSessionId(data[0].id);
        }
      } else {
        setSelectedSessionId(null);
        setSessionDetail(null);
      }
    } catch (err) {
      if (convSeqRef.current !== reqSeq) return;
      console.error("Failed to load conversations:", err);
    } finally {
      if (convSeqRef.current === reqSeq) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  };

  // Fetch Detail for Active Session (sequence-guarded so slow session A never overwrites session B)
  const fetchSessionDetail = async (sessionId) => {
    const reqSeq = ++detailSeqRef.current;
    if (!sessionId) {
      setSessionDetail(null);
      setLoadingDetail(false);
      return;
    }
    setLoadingDetail(true);
    try {
      const data = await apiRequest(`/api/v1/conversations/${sessionId}`);
      if (detailSeqRef.current !== reqSeq) return;
      setSessionDetail(data);
    } catch (err) {
      if (detailSeqRef.current !== reqSeq) return;
      console.error("Failed to fetch session transcript:", err);
    } finally {
      if (detailSeqRef.current === reqSeq) setLoadingDetail(false);
    }
  };

  // Single unified effect for filter + debounced search (eliminates double mount fetch)
  const isFirstSearchRef = useRef(true);
  useEffect(() => {
    if (isFirstSearchRef.current) {
      isFirstSearchRef.current = false;
      fetchConversations(false);
      return undefined;
    }
    const delay = searchQuery ? 350 : 0;
    const timer = setTimeout(() => {
      fetchConversations(Boolean(searchQuery));
    }, delay);
    return () => clearTimeout(timer);
  }, [selectedServiceId, selectedStatus, searchQuery]);

  // Load detail whenever active session changes
  useEffect(() => {
    if (selectedSessionId) {
      fetchSessionDetail(selectedSessionId);
    }
  }, [selectedSessionId]);

  // Scroll to bottom when messages load
  useEffect(() => {
    if (sessionDetail?.messages?.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [sessionDetail?.messages]);

  // Update Status handler
  const handleUpdateStatus = async (newStatus) => {
    if (!selectedSessionId || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      await apiRequest(`/api/v1/conversations/${selectedSessionId}`, {
        method: "PATCH",
        json: { status: newStatus },
      });

      // Update in detail
      setSessionDetail((prev) => (prev ? { ...prev, status: newStatus } : prev));

      // Update in master list
      setConversations((prev) =>
        prev.map((c) => (c.id === selectedSessionId ? { ...c, status: newStatus } : c))
      );
    } catch (err) {
      showToast("Không thể cập nhật trạng thái cuộc trò chuyện: " + (err.message || err), "error");
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Delete Conversation handler
  const handleDeleteConversation = async () => {
    if (!selectedSessionId || isDeleting) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/v1/conversations/${selectedSessionId}`, {
        method: "DELETE",
      });

      setShowDeleteConfirm(false);
      const remaining = conversations.filter((c) => c.id !== selectedSessionId);
      setConversations(remaining);
      setSelectedSessionId(remaining.length > 0 ? remaining[0].id : null);
      showToast("Đã xóa cuộc trò chuyện.", "success");
    } catch (err) {
      showToast("Không thể xóa cuộc trò chuyện: " + (err.message || err), "error");
    } finally {
      setIsDeleting(false);
    }
  };

  // Helpers
  const formatTime = (isoString) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return "Vừa xong";
      if (diffMins < 60) return `${diffMins} phút trước`;
      if (diffHours < 24) return `${diffHours} giờ trước`;
      if (diffDays === 1) return "Hôm qua";
      if (diffDays < 7) return `${diffDays} ngày trước`;
      return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
    } catch {
      return "";
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "active":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            Đang chat
          </span>
        );
      case "resolved":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-600 border border-zinc-200">
            <CheckCircle2 className="w-3 h-3 text-zinc-500" />
            Đã xong
          </span>
        );
      case "needs_support":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-3 h-3 text-rose-500" />
            Cần hỗ trợ
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-[calc(100vh-8.5rem)] max-w-7xl mx-auto flex flex-col space-y-4">
      {/* 1. Control & Filter Bar */}
      <div className="bg-white px-4 py-3 rounded-xl border border-zinc-200/90 shadow-hairline flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          {/* Search Box */}
          <div className="relative min-w-[180px] max-w-xs flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo nội dung, mã khách..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 transition-all placeholder:text-zinc-400"
            />
          </div>

          {/* Service Filter (hidden when locked to a single Service Dashboard) */}
          {!lockedServiceId && (
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 text-zinc-700 font-medium max-w-[200px]"
              >
                <option value="">Tất cả dịch vụ</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-zinc-100 p-0.5 rounded-lg shrink-0">
            {[
              { id: "", label: "Tất cả" },
              { id: "active", label: "Đang chat" },
              { id: "needs_support", label: "Cần hỗ trợ" },
              { id: "resolved", label: "Đã xong" },
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => setSelectedStatus(st.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${selectedStatus === st.id
                    ? "bg-white text-zinc-950 shadow-hairline"
                    : "text-zinc-500 hover:text-zinc-900"
                  }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Refresh button */}
        <button
          onClick={() => fetchConversations(true)}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-600 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-all cursor-pointer disabled:opacity-50 shrink-0"
          title="Làm mới danh sách hội thoại"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-600" : ""}`} />
          <span>{isRefreshing ? "Đang tải..." : "Đồng bộ"}</span>
        </button>
      </div>

      {/* 2. Main Master-Detail View */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-4">
        {/* Left Column: Conversation List */}
        <div className="col-span-12 lg:col-span-4 bg-white rounded-xl border border-zinc-200/90 shadow-hairline flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Hội Thoại ({conversations.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-zinc-100">
            {loading ? (
              <div className="p-8 text-center text-zinc-400">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
                <p className="text-xs">Đang tải cuộc trò chuyện...</p>
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-10 text-center text-zinc-400">
                <MessagesSquare className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-[1.5]" />
                <p className="text-xs font-semibold text-zinc-600">Chưa có cuộc trò chuyện nào</p>
                <p className="text-[11px] text-zinc-500 mt-1 max-w-[200px] mx-auto">
                  Khách truy cập website và gửi tin nhắn qua Widget sẽ xuất hiện ở đây.
                </p>
              </div>
            ) : (
              conversations.map((item) => {
                const isSelected = item.id === selectedSessionId;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedSessionId(item.id)}
                    className={`p-3.5 cursor-pointer transition-all ${isSelected
                        ? "bg-blue-50/70 border-l-4 border-l-sky-600 shadow-hairline"
                        : "hover:bg-zinc-50 border-l-4 border-l-transparent"
                      }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-slate-200 to-slate-100 border border-zinc-300/60 flex items-center justify-center text-zinc-600 font-bold text-xs shrink-0">
                          {(item.visitor_id && item.visitor_id.length >= 6) ? item.visitor_id.slice(4, 6).toUpperCase() : "KH"}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-bold text-zinc-900 truncate">
                              {item.external_user_name || item.title || `Khách #${(item.visitor_id || "unknown").slice(0, 8)}`}
                            </h4>
                            {item.external_user_id && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9.5px] font-semibold shrink-0">
                                Đã xác thực
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-zinc-500 block truncate">
                            {item.external_user_email
                              ? `${item.external_user_email} • ${item.service_name || "Dịch vụ"}`
                              : item.external_user_id
                                ? `ID: ${item.external_user_id} • ${item.service_name || "Dịch vụ"}`
                                : item.service_name || "Dịch vụ"}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] text-zinc-500 whitespace-nowrap shrink-0">
                        {formatTime(item.last_active_at)}
                      </span>
                    </div>

                    {item.last_message_preview && (
                      <p className="text-[11.5px] text-zinc-500 line-clamp-2 mb-2 leading-relaxed">
                        {stripMarkdownPreview(item.last_message_preview)}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="inline-flex items-center gap-1 text-zinc-400 font-medium">
                        <MessageSquare className="w-3 h-3" strokeWidth={1.75} />
                        <span>{item.message_count} tin nhắn</span>
                      </span>
                      {getStatusBadge(item.status)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Detailed Transcript */}
        <div className="col-span-12 lg:col-span-8 bg-white rounded-xl border border-zinc-200/90 shadow-hairline flex flex-col overflow-hidden">
          {!selectedSessionId ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
              <MessagesSquare className="w-12 h-12 text-slate-300 stroke-[1.5] mb-3" />
              <h3 className="text-sm font-bold text-zinc-700">Chưa chọn cuộc trò chuyện</h3>
              <p className="text-xs text-zinc-500 mt-1 max-w-sm">
                Hãy bấm vào một cuộc trò chuyện từ danh sách bên trái để đọc toàn bộ câu hỏi và câu trả lời của AI.
              </p>
            </div>
          ) : loadingDetail && !sessionDetail ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600 mb-2" />
              <p className="text-xs font-medium">Đang tải toàn bộ cuộc trò chuyện...</p>
            </div>
          ) : sessionDetail ? (
            <>
              {/* Detail Header */}
              <div className="px-6 py-3.5 border-b border-zinc-200 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-100 border border-blue-200 text-blue-700 flex items-center justify-center font-bold text-sm">
                    {(sessionDetail.visitor_id && sessionDetail.visitor_id.length >= 6) ? sessionDetail.visitor_id.slice(4, 6).toUpperCase() : "KH"}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-bold text-zinc-900">
                        {sessionDetail.external_user_name || sessionDetail.title || `Khách #${sessionDetail.visitor_id.substring(0, 8)}`}
                      </h3>
                      {sessionDetail.external_user_id && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Đã xác thực{sessionDetail.external_user_role ? ` • ${sessionDetail.external_user_role}` : ""}
                        </span>
                      )}
                      {getStatusBadge(sessionDetail.status)}
                    </div>
                    <p className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-2 mt-0.5">
                      {sessionDetail.external_user_id && (
                        <>
                          <span className="font-mono text-zinc-700">
                            {sessionDetail.external_user_email || sessionDetail.external_user_id}
                          </span>
                          <span>•</span>
                        </>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Tag className="w-3 h-3 text-zinc-400" strokeWidth={1.75} />
                        <span>Dịch vụ: <strong className="text-zinc-700 font-semibold">{sessionDetail.service_name}</strong></span>
                      </span>
                      <span>•</span>
                      <span>Bắt đầu: {new Date(sessionDetail.created_at).toLocaleDateString("vi-VN")}</span>
                    </p>
                  </div>
                </div>

                {/* Status Switcher & Delete Action */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-white border border-zinc-200 rounded-xl p-0.5 shadow-hairline">
                    <button
                      onClick={() => canUpdateConversation && handleUpdateStatus("active")}
                      disabled={updatingStatus || !canUpdateConversation}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all disabled:opacity-50 ${sessionDetail.status === "active"
                          ? "bg-emerald-50 text-emerald-700"
                          : "text-zinc-500 hover:text-zinc-900"
                        }`}
                    >
                      Đang chat
                    </button>
                    <button
                      onClick={() => canUpdateConversation && handleUpdateStatus("needs_support")}
                      disabled={updatingStatus || !canUpdateConversation}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all disabled:opacity-50 ${sessionDetail.status === "needs_support"
                          ? "bg-rose-50 text-rose-700"
                          : "text-zinc-500 hover:text-zinc-900"
                        }`}
                    >
                      Cần hỗ trợ
                    </button>
                    <button
                      onClick={() => canUpdateConversation && handleUpdateStatus("resolved")}
                      disabled={updatingStatus || !canUpdateConversation}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all disabled:opacity-50 ${sessionDetail.status === "resolved"
                          ? "bg-zinc-100 text-zinc-700"
                          : "text-zinc-500 hover:text-zinc-900"
                        }`}
                    >
                      Đã xong
                    </button>
                  </div>

                  {canDeleteConversation && (
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 border border-zinc-200 rounded-xl transition-all cursor-pointer"
                      title="Xóa cuộc trò chuyện này"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Messages Transcript Scroll Feed */}
              <div className="flex-1 p-6 overflow-y-auto custom-scrollbar space-y-4 bg-zinc-50/30">
                {sessionDetail.messages?.length === 0 ? (
                  <p className="text-center text-xs text-zinc-500 py-10">
                    Chưa có tin nhắn nào trong phiên này.
                  </p>
                ) : (
                  sessionDetail.messages.map((msg, msgIdx) => {
                    const isUser = msg.role === "user";
                    const sources = msg.sources || [];

                    return (
                      <div
                        key={msg.id}
                        className={`flex gap-3 max-w-[85%] ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"
                          }`}
                      >
                        {/* Avatar */}
                        <div
                          className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs shadow-hairline ${isUser
                              ? "bg-blue-600 text-white"
                              : "bg-slate-800 text-sky-400 border border-slate-700"
                            }`}
                        >
                          {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                        </div>

                        {/* Bubble */}
                        <div className="space-y-1.5">
                          <div
                            className={`p-3.5 rounded-2xl text-xs leading-relaxed shadow-hairline ${isUser
                                ? "bg-blue-600 text-white rounded-tr-none"
                                : "bg-white text-zinc-900 border border-zinc-200 rounded-tl-none"
                              }`}
                          >
                            {isUser ? (
                              <p className="whitespace-pre-wrap">{msg.content}</p>
                            ) : (
                              <SimpleMarkdown text={msg.content} />
                            )}

                            {/* Cited Sources for AI Responses */}
                            {!isUser && sources.length > 0 && (
                              <div className="mt-3 pt-2.5 border-t border-zinc-100 text-[11px] text-zinc-500">
                                <div className="font-semibold text-zinc-600 flex items-center gap-1 mb-1">
                                  <BookOpen className="w-3 h-3 text-blue-600" />
                                  <span>Tài liệu trích dẫn:</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {sources.map((srcItem, idx) => {
                                    const srcName = typeof srcItem === "string" ? srcItem : srcItem.source;
                                    return (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 border border-zinc-200/80 text-zinc-600 text-[10px]"
                                      >
                                        📄 {srcName || "Tài liệu nội bộ"}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* ReAct Trace Ladder for Tool-Calling AI Responses */}
                            {!isUser && msg.traces && Array.isArray(msg.traces.steps) && msg.traces.steps.length > 0 && (
                              <div className="mt-3 pt-2.5 border-t border-zinc-100 text-[11px]">
                                <button
                                  type="button"
                                  onClick={() => toggleTrace(msg.id)}
                                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-blue-50/80 hover:bg-sky-100/70 border border-blue-200/70 text-sky-800 font-semibold transition-colors cursor-pointer"
                                >
                                  <span className="flex items-center gap-1.5">
                                    <Wrench className="w-3.5 h-3.5 text-blue-600" />
                                    <span>
                                      Vết suy luận ReAct ({msg.traces.tool_calls_count || 0} lệnh gọi API • {msg.traces.total_latency_ms}ms)
                                    </span>
                                  </span>
                                  {expandedTraces[msg.id] ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-blue-600" />
                                  )}
                                </button>

                                {expandedTraces[msg.id] && (
                                  <div className="mt-2 p-2.5 rounded-xl bg-slate-900 text-slate-200 font-mono text-[10px] space-y-2 border border-slate-800">
                                    {msg.traces.steps.map((step, sIdx) => (
                                      <div key={sIdx} className="border-l-2 border-sky-500/60 pl-2 py-0.5">
                                        {step.phase === "REASONING" && (
                                          <div>
                                            <span className="text-amber-400 font-bold">[1. THOUGHT]</span>{" "}
                                            <span className="text-slate-300">{step.decision}</span>
                                            {step.thought && (
                                              <div className="text-zinc-400 mt-0.5">{step.thought}</div>
                                            )}
                                          </div>
                                        )}
                                        {step.phase === "VALIDATION" && (
                                          <div>
                                            <span className="text-indigo-400 font-bold">[2. VALIDATION]</span>{" "}
                                            <span>Tool: {step.tool_name}</span>{" "}
                                            <span className={step.passed ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                                              {step.passed ? "→ PASSED" : `→ FAILED (${step.error})`}
                                            </span>
                                          </div>
                                        )}
                                        {step.phase === "TOOL_EXECUTION" && (
                                          <div>
                                            <span className="text-emerald-400 font-bold">[3. ACTION GATEWAY]</span>{" "}
                                            <span>{step.method} {step.endpoint}</span>{" "}
                                            <span className="text-sky-300">
                                              (HTTP {step.http_status || "ERR"} • {step.latency_ms}ms)
                                            </span>
                                          </div>
                                        )}
                                        {step.phase === "RESPONSE_SYNTHESIS" && (
                                          <div>
                                            <span className="text-cyan-400 font-bold">[4. SYNTHESIS]</span>{" "}
                                            <span>Tổng hợp câu trả lời qua {step.model} ({step.latency_ms}ms)</span>
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <div
                            className={`flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 px-1 ${isUser ? "justify-end" : "justify-start"
                              }`}
                          >
                            <span>
                              {new Date(msg.created_at).toLocaleTimeString("vi-VN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>

                            {!isUser && msg.feedback === "up" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                                <ThumbsUp className="w-3 h-3" strokeWidth={1.75} />
                                <span>Hữu ích</span>
                              </span>
                            )}

                            {!isUser && msg.feedback === "down" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold">
                                <ThumbsDown className="w-3 h-3" strokeWidth={1.75} />
                                <span>Chưa tốt</span>
                              </span>
                            )}

                            {!isUser && canWriteKnowledge && sessionDetail?.agent_id && (
                              <button
                                type="button"
                                onClick={() => handleOpenQaModal(msg, msgIdx)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-zinc-200 bg-white hover:border-blue-200 hover:bg-blue-50 text-zinc-600 hover:text-blue-700 text-[10px] font-semibold transition-colors duration-150 cursor-pointer"
                                title="Chỉnh sửa và lưu cặp Hỏi–Đáp này vào Kho Tri Thức RAG"
                              >
                                <BookmarkPlus className="w-3 h-3" strokeWidth={1.75} />
                                <span>Lưu thành Q&A</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* 1-Click Save-to-Q&A Modal */}
      <ModalShell
        isOpen={qaModalOpen}
        onClose={() => !savingQa && setQaModalOpen(false)}
        title="Lưu thành cặp Hỏi–Đáp (Q&A) vào Kho Tri Thức"
        subtitle="Chỉnh sửa lại câu trả lời chuẩn để Trợ lý AI học ngay cho các lượt hỏi sau"
        icon={BookmarkPlus}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveQa} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Câu hỏi của khách hàng <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={qaQuestion}
              onChange={(e) => setQaQuestion(e.target.value)}
              placeholder="Nhập câu hỏi khách hàng thường hỏi..."
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Câu trả lời chuẩn <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={5}
              value={qaAnswer}
              onChange={(e) => setQaAnswer(e.target.value)}
              placeholder="Hiệu chỉnh câu trả lời chính xác nhất để AI ghi nhớ..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Nhãn nguồn tài liệu (tùy chọn)
            </label>
            <input
              type="text"
              value={qaSource}
              onChange={(e) => setQaSource(e.target.value)}
              placeholder="VD: FAQ Bảo hành"
              maxLength={255}
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setQaModalOpen(false)}
              disabled={savingQa}
              className="px-3.5 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingQa || !qaQuestion.trim() || !qaAnswer.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-hairline inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {savingQa ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang vector hóa Q&A...</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Lưu vào Kho Tri Thức</span>
                </>
              )}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Delete Confirmation Modal (Unified ModalShell with Portal + Escape + Close X) */}
      <ModalShell
        isOpen={showDeleteConfirm}
        onClose={() => !isDeleting && setShowDeleteConfirm(false)}
        title="Xóa cuộc trò chuyện?"
        subtitle="Hành động này sẽ xóa vĩnh viễn toàn bộ tin nhắn trong phiên."
        icon={ShieldAlert}
        maxWidth="max-w-sm"
      >
        <div className="p-5 space-y-4">
          <p className="text-xs text-zinc-600 leading-relaxed bg-zinc-50 p-3 rounded-lg border border-zinc-200/80">
            {sessionDetail?.external_user_name ? (
              <>
                Bạn có chắc chắn muốn xóa cuộc trò chuyện của khách hàng{" "}
                <strong className="text-zinc-900">{sessionDetail.external_user_name}</strong> không?
              </>
            ) : (
              <>
                Bạn có chắc chắn muốn xóa cuộc trò chuyện{" "}
                <strong className="text-zinc-900">
                  {sessionDetail?.title ? `"${sessionDetail.title}"` : "này"}
                </strong>{" "}
                không?
              </>
            )}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              disabled={isDeleting}
              className="px-3.5 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleDeleteConversation}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50"
            >
              {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
