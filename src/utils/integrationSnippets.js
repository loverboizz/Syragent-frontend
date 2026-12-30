/**
 * Framework-aware code snippets and "Copy for AI" / "Open in Claude" builders
 * for Syragent Setup Center.
 *
 * Security rule: NEVER interpolate any Identity Secret into generated code or prompts.
 * Always reference `SYRAGENT_IDENTITY_SECRET` from backend environment variables.
 */

export const FRAMEWORKS = [
  { id: "html", label: "HTML thuần", kind: "frontend" },
  { id: "react", label: "React / Next.js", kind: "fullstack" },
  { id: "express", label: "Express (Node.js)", kind: "backend" },
  { id: "fastapi", label: "FastAPI (Python)", kind: "backend" },
  { id: "laravel", label: "Laravel (PHP)", kind: "backend" },
  { id: "django", label: "Django (Python)", kind: "backend" },
];

export function getWidgetSnippet(framework, { apiBase, serviceCode }) {
  const base = (apiBase || "https://syragent-backend.onrender.com").replace(/\/+$/, "");
  const code = serviceCode || "YOUR_SERVICE_CODE";

  if (framework === "react") {
    return `// Next.js (App Router) — app/layout.tsx
import Script from "next/script";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        {children}
        <Script
          src="${base}/widget.js"
          data-service="${code}"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}

// Hoặc React (Vite/CRA) — dán vào index.html trước </body>:
// <script src="${base}/widget.js" data-service="${code}" defer></script>`;
  }

  return `<!-- Dán ngay trước thẻ đóng </body> trong layout chung -->
<script src="${base}/widget.js" data-service="${code}" defer></script>`;
}

export function getBackendTokenSnippet(framework) {
  switch (framework) {
    case "react":
      return `// Next.js (App Router) — app/api/syragent-token/route.ts
// npm install jsonwebtoken
import jwt from "jsonwebtoken";
import { auth } from "@/auth"; // thay bằng hàm lấy user đăng nhập của dự án

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const identity_token = jwt.sign(
    {
      sub: String(session.user.id),
      name: session.user.name,
      email: session.user.email,
      role: (session.user as { role?: string }).role || "customer",
    },
    process.env.SYRAGENT_IDENTITY_SECRET!,
    { algorithm: "HS256", expiresIn: "30m" }
  );
  return Response.json({ identity_token });
}`;

    case "fastapi":
      return `# FastAPI (Python) — pip install pyjwt
import os, time, jwt
from fastapi import Depends

@app.get("/api/syragent-token")
def syragent_token(user = Depends(get_current_user)):
    token = jwt.encode(
        {
            "sub": str(user.id),
            "name": user.full_name,
            "email": user.email,
            "role": getattr(user, "role", "customer"),
            "exp": int(time.time()) + 1800,  # 30 phút
        },
        os.environ["SYRAGENT_IDENTITY_SECRET"],
        algorithm="HS256",
    )
    return {"identity_token": token}`;

    case "django":
      return `# Django (Python) — pip install pyjwt
import os, time, jwt
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse

@login_required
def syragent_token(request):
    u = request.user
    token = jwt.encode(
        {
            "sub": str(u.pk),
            "name": u.get_full_name() or u.username,
            "email": u.email,
            "exp": int(time.time()) + 1800,  # 30 phút
        },
        os.environ["SYRAGENT_IDENTITY_SECRET"],
        algorithm="HS256",
    )
    return JsonResponse({"identity_token": token})`;

    case "laravel":
      return `// Laravel (PHP) — composer require firebase/php-jwt
use Firebase\\JWT\\JWT;
use Illuminate\\Support\\Facades\\Route;

Route::middleware('auth')->get('/api/syragent-token', function () {
    $u = auth()->user();
    $token = JWT::encode([
        'sub'   => (string) $u->id,
        'name'  => $u->name,
        'email' => $u->email,
        'role'  => $u->role ?? 'customer',
        'exp'   => time() + 1800, // 30 phút
    ], env('SYRAGENT_IDENTITY_SECRET'), 'HS256');

    return response()->json(['identity_token' => $token]);
});`;

    case "express":
    case "html":
    default:
      return `// Express (Node.js) — npm install jsonwebtoken
import jwt from "jsonwebtoken";

app.get("/api/syragent-token", requireAuth, (req, res) => {
  const identity_token = jwt.sign(
    {
      sub: String(req.user.id),      // Bắt buộc: User ID thật từ session server
      name: req.user.fullName,
      email: req.user.email,
      role: req.user.role || "customer",
    },
    process.env.SYRAGENT_IDENTITY_SECRET,
    { algorithm: "HS256", expiresIn: "30m" }
  );
  res.json({ identity_token });
});`;
  }
}

export function getFrontendIdentifySnippet(framework) {
  if (framework === "react") {
    return `// Gắn trong component gốc sau khi user đăng nhập (React / Next.js)
import { useEffect } from "react";

export function SyragentIdentitySync({ isLoggedIn }: { isLoggedIn: boolean }) {
  useEffect(() => {
    const fetchToken = async () => {
      const r = await fetch("/api/syragent-token", { credentials: "same-origin" });
      return r.ok ? (await r.json()).identity_token : "";
    };

    const timer = setInterval(async () => {
      const w = (window as unknown as { SyragentWidget?: any }).SyragentWidget;
      if (!w) return;
      clearInterval(timer);
      w.onTokenExpired = fetchToken;
      if (isLoggedIn) {
        const token = await fetchToken();
        if (token) await w.identify({ identity_token: token });
      } else {
        w.logout();
      }
    }, 200);

    return () => clearInterval(timer);
  }, [isLoggedIn]);

  return null;
}`;
  }

  return `// Chạy trên mọi trang khi user đã đăng nhập
async function fetchSyragentToken() {
  const r = await fetch("/api/syragent-token", { credentials: "same-origin" });
  return r.ok ? (await r.json()).identity_token : "";
}

const waitWidget = setInterval(async () => {
  if (!window.SyragentWidget) return;
  clearInterval(waitWidget);

  // Tự gia hạn khi token hết hạn giữa phiên chat
  window.SyragentWidget.onTokenExpired = fetchSyragentToken;

  const token = await fetchSyragentToken();
  if (token) await window.SyragentWidget.identify({ identity_token: token });
}, 200);

// Gọi trong hàm đăng xuất để xóa sạch lịch sử chat của user cũ:
window.SyragentWidget?.logout();`;
}

export function getOutboundVerifySnippet(framework) {
  if (framework === "fastapi" || framework === "django") {
    return `# Python — xác minh request Tool thực sự đến từ Syragent
import hashlib, hmac, os, time

def verify_syragent_request(headers, raw_body: bytes = b"") -> str | None:
    ts = (headers.get("X-Syragent-Timestamp") or "").strip()
    uid = (headers.get("X-Syragent-User-Id") or "").strip()
    try:
        ts_int = int(ts)
    except ValueError:
        return None
    if not uid or abs(time.time() - ts_int) > 300:  # chống replay ±5 phút
        return None
    expected = "sha256=" + hmac.new(
        os.environ["SYRAGENT_IDENTITY_SECRET"].encode(),
        f"{ts}.{uid}.".encode() + raw_body,
        hashlib.sha256,
    ).hexdigest()
    return uid if hmac.compare_digest(headers.get("X-Syragent-Signature", ""), expected) else None`;
  }

  if (framework === "laravel") {
    return `// PHP / Laravel — xác minh request Tool từ Syragent
function verifySyragentRequest(\\Illuminate\\Http\\Request $request): ?string {
    $ts  = (string) $request->header('X-Syragent-Timestamp', '');
    $uid = (string) $request->header('X-Syragent-User-Id', '');
    if ($ts === '' || abs(time() - (float) $ts) > 300) return null;
    $rawBody  = $request->isMethod('GET') || $request->isMethod('DELETE') ? '' : $request->getContent();
    $expected = 'sha256=' . hash_hmac('sha256', "{$ts}.{$uid}." . $rawBody, env('SYRAGENT_IDENTITY_SECRET'));
    $got = (string) $request->header('X-Syragent-Signature', '');
    return ($uid !== '' && hash_equals($expected, $got)) ? $uid : null;
}`;
  }

  return `// Node.js — xác minh request Tool thực sự đến từ Syragent
import crypto from "crypto";

export function verifySyragentRequest(req, rawBody = "") {
  const ts = (req.header("X-Syragent-Timestamp") || "").trim();
  const uid = (req.header("X-Syragent-User-Id") || "").trim();
  const tsNum = Number(ts);
  if (!uid || !Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) return null;
  const expected = "sha256=" + crypto
    .createHmac("sha256", process.env.SYRAGENT_IDENTITY_SECRET)
    .update(ts + "." + uid + ".")
    .update(rawBody) // GET/DELETE để chuỗi rỗng ""
    .digest("hex");
  const gotBuf = Buffer.from(req.header("X-Syragent-Signature") || "", "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  const ok = gotBuf.length === expBuf.length && crypto.timingSafeEqual(gotBuf, expBuf);
  return ok ? uid : null;
}`;
}

export function buildStepAiPrompt(stepKey, { framework, apiBase, serviceCode, serviceUrl, level = 2 }) {
  const base = (apiBase || "https://syragent-backend.onrender.com").replace(/\/+$/, "");
  const code = serviceCode || "YOUR_SERVICE_CODE";
  const fw = FRAMEWORKS.find((f) => f.id === framework)?.label || framework;
  const fullDocs = `${base}/llms-full.txt?service_code=${encodeURIComponent(code)}`;

  if (stepKey === "widget") {
    return `Hãy nhúng Syragent Chat Widget vào dự án này (${fw}).
- SERVICE_CODE: ${code}
- WIDGET_URL: ${base}/widget.js
- Whitelist domain: ${serviceUrl || "chưa khai báo"}
- Đặt thẻ <script src="${base}/widget.js" data-service="${code}" defer></script> (hoặc next/script nếu là Next.js) đúng 1 lần trong layout chung.
- Tài liệu tham chiếu: ${base}/docs/quickstart.md?service_code=${encodeURIComponent(code)}`;
  }

  if (stepKey === "backend_jwt") {
    return `Hãy thêm route GET /api/syragent-token cho dự án này (${fw}) để ký HS256 JWT xác thực người dùng cho Syragent.
- Quy tắc bảo mật:
  1. Đọc khóa bí mật từ biến môi trường SYRAGENT_IDENTITY_SECRET (KHÔNG hardcode, KHÔNG đưa ra frontend). Thêm SYRAGENT_IDENTITY_SECRET= vào .env.example nếu chưa có.
  2. Tái sử dụng cơ chế kiểm tra đăng nhập sẵn có của dự án; trả 401 nếu chưa đăng nhập.
  3. Claims: sub = String(user.id) từ session server, exp = now + 1800s (30 phút), kèm name, email, role nếu có.
  4. Trả JSON { "identity_token": "<jwt>" }.
- Tài liệu: ${base}/docs/identity-verification.md?service_code=${encodeURIComponent(code)}`;
  }

  if (stepKey === "frontend_sdk") {
    return `Hãy nối Frontend của dự án (${fw}) với Syragent Widget SDK sau khi user đăng nhập:
1. Chờ window.SyragentWidget sẵn sàng (poll 200ms).
2. Gán window.SyragentWidget.onTokenExpired = async () => <gọi /api/syragent-token trả identity_token mới>.
3. Gọi window.SyragentWidget.identify({ identity_token }) khi user đang đăng nhập.
4. Gọi window.SyragentWidget?.logout() trong luồng đăng xuất sẵn có.
- Tài liệu: ${base}/docs/identity-verification.md?service_code=${encodeURIComponent(code)}`;
  }

  if (stepKey === "tools_verify") {
    return `Hãy thêm middleware/helper xác minh request từ Syragent Tool Gateway cho API của dự án (${fw}):
- Kiểm tra header X-Syragent-Timestamp trong khoảng ±300 giây (chống replay).
- Tính expected = "sha256=" + HMAC_SHA256(process.env.SYRAGENT_IDENTITY_SECRET, "{timestamp}.{user_id}." + raw_body_bytes).
- So sánh timing-safe với X-Syragent-Signature.
- Dùng X-Syragent-User-Id làm chủ sở hữu dữ liệu; trả 403 nếu query/body cố đòi dữ liệu của user khác (anti-IDOR).
- Tài liệu: ${base}/docs/tools-zero-trust.md?service_code=${encodeURIComponent(code)}`;
  }

  if (level === 1) {
    return `Hãy tích hợp Syragent AI Chat Widget (Mức 1: Widget tư vấn & Kho Tri Thức RAG — không cần backend JWT) vào dự án này.
Thông số cố định:
- SERVICE_CODE: ${code}
- WIDGET_URL: ${base}/widget.js
- Whitelist website: ${serviceUrl || "chưa khai báo"}
- Tài liệu tham chiếu: ${base}/docs/quickstart.md?service_code=${encodeURIComponent(code)}

Nhiệm vụ:
1. Tự dò framework frontend của dự án (HTML / React / Next.js / Vue / Laravel Blade / Django).
2. Nhúng đúng 1 thẻ <script src="${base}/widget.js" data-service="${code}" defer></script> (hoặc next/script với strategy="afterInteractive" cho Next.js App Router) vào layout chung.
3. Không sửa hệ thống đăng nhập hay tạo route backend nào.`;
  }

  return `Hãy tích hợp Syragent AI Chat Widget (Mức 2: Widget + Xác thực User doanh nghiệp) vào dự án này.
Thông số cố định:
- SERVICE_CODE: ${code}
- WIDGET_URL: ${base}/widget.js
- API_BASE: ${base}
- Whitelist website: ${serviceUrl || "chưa khai báo"}
- Tài liệu đầy đủ (đọc khi cần): ${fullDocs}

Quy tắc bắt buộc:
1. KHÔNG BAO GIỜ đặt Identity Secret trong code frontend hoặc hardcode; chỉ đọc từ biến môi trường backend SYRAGENT_IDENTITY_SECRET.
2. Tự dò framework và cơ chế đăng nhập sẵn có; tạo GET /api/syragent-token ký HS256 JWT (sub từ session server, exp 30 phút, name/email/role).
3. Gắn thẻ script widget vào layout chung, nối SyragentWidget.identify(), onTokenExpired và logout().
4. Nếu dự án có API để Syragent Tool gọi, thêm helper xác minh X-Syragent-Signature (sha256=HMAC_SHA256(secret, "{ts}.{uid}." + raw_body)) trong ±300s.
5. Tự kiểm tra: git diff không chứa secret, /api/syragent-token trả 401 khi chưa login và JWT 3 phần khi đã login.`;
}

export function buildClaudeUrl(promptText) {
  return `https://claude.ai/new?q=${encodeURIComponent(promptText)}`;
}
