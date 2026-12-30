import React, { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { LandingPage } from "./pages/LandingPage";
import { BrandMark } from "./components/ui/BrandMark";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const DocsPage = lazy(() =>
  import("./pages/DocsPage").then((m) => ({ default: m.DocsPage }))
);

function RouteLoadingFallback({ label = "Đang tải giao diện..." }) {
  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-zinc-50 text-zinc-900 select-none">
      <BrandMark className="w-10 h-10 mb-3" />
      <p className="text-xs font-medium text-zinc-500">{label}</p>
    </div>
  );
}

function getNormalizedRoute() {
  if (typeof window === "undefined") return "/";
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const hash = window.location.hash.toLowerCase();

  if (path === "/docs" || path.startsWith("/docs/")) return path;
  if (path === "/dashboard" || hash === "#dashboard") return "/dashboard";
  if (path === "/login" || hash === "#login") return "/login";
  if (path === "/register" || hash === "#register") return "/register";
  return "/";
}

function RootContent() {
  const { isAuthenticated, loading } = useAuth();
  const [currentRoute, setCurrentRoute] = useState(getNormalizedRoute);

  // Navigate helper with clean pushState (supports query strings like /docs?service=shop-pee)
  const navigate = useCallback((toRoute, replace = false) => {
    if (typeof window !== "undefined") {
      if (replace) {
        window.history.replaceState(null, "", toRoute);
      } else {
        window.history.pushState(null, "", toRoute);
      }
    }
    const cleanPath = String(toRoute || "/").split("?")[0].toLowerCase().replace(/\/+$/, "") || "/";
    setCurrentRoute(cleanPath);
  }, []);

  // Listen for browser back / forward buttons
  useEffect(() => {
    const handlePopState = () => {
      setCurrentRoute(getNormalizedRoute());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Sync route with authentication state
  useEffect(() => {
    if (loading) return;

    if (isAuthenticated) {
      // If user just logged in or is logged in while viewing /login, /register, or lingering #login
      if (
        currentRoute === "/login" ||
        currentRoute === "/register" ||
        (typeof window !== "undefined" && (window.location.hash === "#login" || window.location.hash === "#register"))
      ) {
        navigate("/dashboard", true);
      }
    } else {
      // If unauthenticated user tries to directly access /dashboard
      if (currentRoute === "/dashboard") {
        navigate("/login", true);
      }
    }
  }, [isAuthenticated, loading, currentRoute, navigate]);

  if (loading) {
    return <RouteLoadingFallback label="Đang khởi tạo phiên làm việc..." />;
  }

  // 0. Public Documentation Portal (/docs and /docs/:slug — accessible without login)
  if (currentRoute === "/docs" || currentRoute.startsWith("/docs/")) {
    const docSlug = currentRoute.startsWith("/docs/")
      ? currentRoute.slice("/docs/".length)
      : "quickstart";
    return (
      <Suspense fallback={<RouteLoadingFallback label="Đang mở tài liệu tích hợp..." />}>
        <DocsPage
          slug={docSlug}
          isAuthenticated={isAuthenticated}
          onSelectSlug={(nextSlug, qs = "") => navigate(`/docs/${nextSlug}${qs}`)}
          onGoToLanding={() => navigate("/")}
          onGoToDashboard={() => navigate("/dashboard")}
          onLogin={() => navigate("/login")}
        />
      </Suspense>
    );
  }

  // 1. If currently on /dashboard
  if (currentRoute === "/dashboard") {
    if (!isAuthenticated) {
      return <RouteLoadingFallback label="Đang chuyển sang trang đăng nhập..." />;
    }
    return (
      <Suspense fallback={<RouteLoadingFallback label="Đang mở bảng quản trị..." />}>
        <DashboardPage
          onGoToLanding={() => navigate("/")}
          onOpenDocs={(path = "/docs") => navigate(path)}
        />
      </Suspense>
    );
  }

  // 2. If unauthenticated on /login
  if (currentRoute === "/login") {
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

  // 3. If unauthenticated on /register
  if (currentRoute === "/register") {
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

  // 4. Default: Landing Page (both for guests and for logged-in users who visit "/")
  return (
    <LandingPage
      isAuthenticated={isAuthenticated}
      onGoToDashboard={() => navigate("/dashboard")}
      onOpenDocs={(path = "/docs") => navigate(path)}
      onLogin={() => {
        if (isAuthenticated) {
          navigate("/dashboard");
        } else {
          navigate("/login");
        }
      }}
      onRegister={() => {
        if (isAuthenticated) {
          navigate("/dashboard");
        } else {
          navigate("/register");
        }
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
