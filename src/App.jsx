import React, { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { LandingPage } from "./pages/LandingPage";
import { BrandMark } from "./components/ui/BrandMark";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const ServiceHubPage = lazy(() =>
  import("./pages/ServiceHubPage").then((m) => ({ default: m.ServiceHubPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const DocsPage = lazy(() =>
  import("./pages/DocsPage").then((m) => ({ default: m.DocsPage }))
);

const VALID_SERVICE_TABS = new Set([
  "overview",
  "conversations",
  "knowledge",
  "agents",
  "tools",
  "widget",
  "usage",
  "settings",
]);

function RouteLoadingFallback({ label = "Đang tải giao diện..." }) {
  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-zinc-50 text-zinc-900 select-none">
      <BrandMark className="w-10 h-10 mb-3" />
      <p className="text-xs font-medium text-zinc-500">{label}</p>
    </div>
  );
}

function getCurrentLocation() {
  if (typeof window === "undefined") {
    return { path: "/", search: "" };
  }
  const rawPath = window.location.pathname.replace(/\/+$/, "") || "/";
  const lower = rawPath.toLowerCase();
  const hash = window.location.hash.toLowerCase();

  if (lower === "/docs" || lower.startsWith("/docs/")) {
    return { path: lower, search: window.location.search || "" };
  }
  if (lower === "/services" || lower.startsWith("/services/")) {
    return { path: rawPath, search: window.location.search || "" };
  }
  if (lower === "/dashboard" || hash === "#dashboard") {
    return { path: "/dashboard", search: "" };
  }
  if (lower === "/login" || hash === "#login") {
    return { path: "/login", search: "" };
  }
  if (lower === "/register" || hash === "#register") {
    return { path: "/register", search: "" };
  }
  return { path: "/", search: "" };
}

function parseServiceRoute(path) {
  const match = path.match(/^\/services\/([^/]+)(?:\/([^/]+))?$/i);
  if (!match) return null;
  const serviceCode = decodeURIComponent(match[1]);
  const rawTab = (match[2] || "overview").toLowerCase();
  const tab = VALID_SERVICE_TABS.has(rawTab) ? rawTab : "overview";
  return { serviceCode, tab };
}

function RootContent() {
  const { isAuthenticated, loading } = useAuth();
  const [loc, setLoc] = useState(getCurrentLocation);

  const navigate = useCallback((toRoute, replace = false) => {
    if (typeof window !== "undefined") {
      if (replace) {
        window.history.replaceState(null, "", toRoute);
      } else {
        window.history.pushState(null, "", toRoute);
      }
    }
    const [pathPart, searchPart] = String(toRoute || "/").split("?");
    const normalizedPath = pathPart.replace(/\/+$/, "") || "/";
    setLoc({
      path: normalizedPath.toLowerCase().startsWith("/services/")
        ? normalizedPath
        : normalizedPath.toLowerCase(),
      search: searchPart ? `?${searchPart}` : "",
    });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setLoc(getCurrentLocation());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const currentPath = loc.path;
  const lowerPath = currentPath.toLowerCase();
  const isProtectedRoute =
    lowerPath === "/dashboard" ||
    lowerPath === "/services" ||
    lowerPath.startsWith("/services/");

  // Sync route with authentication state & legacy /dashboard redirect
  useEffect(() => {
    if (loading) return;

    if (isAuthenticated) {
      if (
        lowerPath === "/login" ||
        lowerPath === "/register" ||
        lowerPath === "/dashboard" ||
        (typeof window !== "undefined" &&
          (window.location.hash === "#login" || window.location.hash === "#register"))
      ) {
        navigate("/services", true);
      }
    } else if (isProtectedRoute) {
      navigate("/login", true);
    }
  }, [isAuthenticated, loading, lowerPath, isProtectedRoute, navigate]);

  if (loading) {
    return <RouteLoadingFallback label="Đang khởi tạo phiên làm việc..." />;
  }

  // 0. Public Documentation Portal (/docs and /docs/:slug — accessible without login)
  if (lowerPath === "/docs" || lowerPath.startsWith("/docs/")) {
    const docSlug = lowerPath.startsWith("/docs/")
      ? lowerPath.slice("/docs/".length)
      : "overview";
    return (
      <Suspense fallback={<RouteLoadingFallback label="Đang mở tài liệu tích hợp..." />}>
        <DocsPage
          slug={docSlug}
          isAuthenticated={isAuthenticated}
          onSelectSlug={(nextSlug, qs = "") => navigate(`/docs/${nextSlug}${qs}`)}
          onGoToLanding={() => navigate("/")}
          onGoToDashboard={() => navigate("/services")}
          onLogin={() => navigate("/login")}
        />
      </Suspense>
    );
  }

  // 1. Protected routes: redirect placeholder while unauthenticated or during /dashboard -> /services redirect
  if (isProtectedRoute) {
    if (!isAuthenticated) {
      return <RouteLoadingFallback label="Đang chuyển sang trang đăng nhập..." />;
    }
    if (lowerPath === "/dashboard") {
      return <RouteLoadingFallback label="Đang mở không gian làm việc..." />;
    }

    // 1a. Per-Service Dashboard (/services/:code/:tab)
    const serviceRoute = parseServiceRoute(currentPath);
    if (serviceRoute) {
      return (
        <Suspense fallback={<RouteLoadingFallback label="Đang mở bảng điều khiển dịch vụ..." />}>
          <DashboardPage
            serviceCode={serviceRoute.serviceCode}
            activeTab={serviceRoute.tab}
            onSelectTab={(nextTab) =>
              navigate(`/services/${encodeURIComponent(serviceRoute.serviceCode)}/${nextTab}`)
            }
            onSwitchService={(nextCode, nextTab = "overview") =>
              navigate(`/services/${encodeURIComponent(nextCode)}/${nextTab}`)
            }
            onBackToHub={() => navigate("/services")}
            onOpenDocs={(path = "/docs") => navigate(path)}
          />
        </Suspense>
      );
    }

    // 1b. Company-Level Service Hub (/services & /services?tab=usage|users|billing)
    const hubParams = new URLSearchParams(loc.search);
    const hubTab = hubParams.get("tab") || "services";
    const returnOrderCode = hubParams.get("orderCode") || null;
    const returnStatus = hubParams.get("status") || null;
    return (
      <Suspense fallback={<RouteLoadingFallback label="Đang tải danh sách dịch vụ..." />}>
        <ServiceHubPage
          initialTab={hubTab}
          returnOrderCode={returnOrderCode}
          returnStatus={returnStatus}
          onClearBillingReturn={() => navigate("/services?tab=billing", true)}
          onSelectHubTab={(tabId) =>
            navigate(tabId === "services" ? "/services" : `/services?tab=${tabId}`)
          }
          onOpenService={(code, tab = "overview") =>
            navigate(`/services/${encodeURIComponent(code)}/${tab}`)
          }
          onGoToLanding={() => navigate("/")}
          onOpenDocs={(path = "/docs") => navigate(path)}
        />
      </Suspense>
    );
  }

  // 2. Auth pages
  if (lowerPath === "/login") {
    return (
      <Suspense fallback={<RouteLoadingFallback label="Đang mở trang đăng nhập..." />}>
        <LoginPage
          key="login"
          initialRegister={false}
          onSwitchMode={(reg) => navigate(reg ? "/register" : "/login")}
          onBack={() => navigate("/")}
        />
      </Suspense>
    );
  }

  if (lowerPath === "/register") {
    return (
      <Suspense fallback={<RouteLoadingFallback label="Đang mở trang đăng ký..." />}>
        <LoginPage
          key="register"
          initialRegister={true}
          onSwitchMode={(reg) => navigate(reg ? "/register" : "/login")}
          onBack={() => navigate("/")}
        />
      </Suspense>
    );
  }

  // 3. Default: Landing Page
  return (
    <LandingPage
      isAuthenticated={isAuthenticated}
      onGoToDashboard={() => navigate("/services")}
      onOpenDocs={(path = "/docs") => navigate(path)}
      onLogin={() => {
        if (isAuthenticated) navigate("/services");
        else navigate("/login");
      }}
      onRegister={() => {
        if (isAuthenticated) navigate("/services");
        else navigate("/register");
      }}
    />
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RootContent />
      </AuthProvider>
    </ToastProvider>
  );
}
