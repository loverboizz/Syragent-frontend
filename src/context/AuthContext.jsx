import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { apiRequest, setAuthSession, clearAuthSession, getToken, getUser } from "../api/client";
import { useToast } from "./ToastContext";
import { logoutSyragentWidget, syncSyragentWidgetIdentity } from "../utils/syragentWidget";

const AuthContext = createContext(null);

export const SERVICE_ACCESS_PERMISSIONS = [
  "service:read",
  "service:create",
  "service:update",
  "service:delete",
  "widget:read",
  "widget:update",
  "agent:read",
  "agent:configure",
  "agent:test",
  "knowledge:read",
  "knowledge:write",
  "knowledge:delete",
  "tool:read",
  "tool:manage",
  "tool:test",
  "conversation:read",
  "conversation:update",
  "conversation:delete",
  "usage:read",
  "usage:manage",
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getUser);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const unauthorizedNotifiedRef = useRef(false);
  const { showToast } = useToast();

  const fetchProfile = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setCompany(null);
      setLoading(false);
      return null;
    }

    try {
      const [userData, companyData] = await Promise.all([
        apiRequest("/api/v1/auth/me"),
        apiRequest("/api/v1/companies/me"),
      ]);
      unauthorizedNotifiedRef.current = false;
      setUser(userData);
      setCompany(companyData);
      setAuthSession(token, userData);
      return userData;
    } catch (err) {
      console.error("Auth profile fetch error:", err);
      // Only wipe session on actual authentication/authorization rejection (401/403),
      // never on transient 5xx or network hiccups (e.g., Render cold-start or Wi-Fi blip).
      if (err?.status === 401 || err?.status === 403) {
        clearAuthSession();
        setUser(null);
        setCompany(null);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();

    const handleUnauthorized = () => {
      logoutSyragentWidget();
      setUser(null);
      setCompany(null);
      if (!unauthorizedNotifiedRef.current) {
        unauthorizedNotifiedRef.current = true;
        showToast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", "info");
      }
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, [fetchProfile, showToast]);

  // Sync Syragent Chat Widget Level 2 identity whenever the authenticated user changes
  const authenticatedUserId = user?.id || null;
  useEffect(() => {
    if (!authenticatedUserId) return undefined;
    return syncSyragentWidgetIdentity();
  }, [authenticatedUserId]);

  const login = useCallback(
    async (email, password) => {
      const res = await apiRequest("/api/v1/auth/login", {
        method: "POST",
        json: { email, password },
      });

      if (res?.access_token) {
        unauthorizedNotifiedRef.current = false;
        setAuthSession(res.access_token, res.user || null);
        if (res.user) setUser(res.user);
        const profile = (await fetchProfile()) || res.user;
        const displayName = profile?.full_name || profile?.email || email;
        showToast(`Chào mừng ${displayName} trở lại!`, "success");
        return true;
      }
      return false;
    },
    [fetchProfile, showToast]
  );

  const register = useCallback(
    async ({ full_name, email, password, company_name }) => {
      const res = await apiRequest("/api/v1/auth/register", {
        method: "POST",
        json: { full_name, email, password, company_name },
      });

      if (res?.access_token) {
        unauthorizedNotifiedRef.current = false;
        setAuthSession(res.access_token, res.user || null);
        if (res.user) setUser(res.user);
        await fetchProfile();
        showToast(`Đăng ký thành công! Chào mừng công ty ${company_name}.`, "success");
        return true;
      }
      return false;
    },
    [fetchProfile, showToast]
  );

  const logout = useCallback(() => {
    logoutSyragentWidget();
    clearAuthSession();
    setUser(null);
    setCompany(null);
    showToast("Đã đăng xuất khỏi hệ thống.", "info");
  }, [showToast]);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const permissions = useMemo(() => user?.permissions || [], [user]);
  const permissionSet = useMemo(() => new Set(permissions), [permissions]);

  const hasPermission = useCallback(
    (perm) => {
      if (!user) return false;
      if (user.role === "SUPER_ADMIN") return true;
      return permissionSet.has(perm);
    },
    [user, permissionSet]
  );

  const hasAnyPermission = useCallback(
    (...perms) => {
      if (!user) return false;
      if (user.role === "SUPER_ADMIN") return true;
      return perms.some((p) => permissionSet.has(p));
    },
    [user, permissionSet]
  );

  const hasAllPermissions = useCallback(
    (...perms) => {
      if (!user) return false;
      if (user.role === "SUPER_ADMIN") return true;
      return perms.every((p) => permissionSet.has(p));
    },
    [user, permissionSet]
  );

  const canAccessService = useCallback(
    (serviceId) => {
      if (!user) return false;
      if (user.role === "SUPER_ADMIN" || user.service_scope_mode !== "SELECTED") {
        return true;
      }
      return (user.allowed_service_ids || []).includes(serviceId);
    },
    [user]
  );

  const contextValue = useMemo(
    () => ({
      user,
      company,
      loading,
      login,
      register,
      logout,
      refreshUser: fetchProfile,
      isAuthenticated: !!user,
      isSuperAdmin,
      permissions,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      canAccessService,
    }),
    [
      user,
      company,
      loading,
      login,
      register,
      logout,
      fetchProfile,
      isSuperAdmin,
      permissions,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      canAccessService,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
