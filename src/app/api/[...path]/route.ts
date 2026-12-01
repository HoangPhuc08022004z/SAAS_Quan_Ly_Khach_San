import { NextRequest, NextResponse } from "next/server";

// Chatbot gọi LLM nên có thể mất hàng chục giây; Vercel cho phép tối đa 300 giây trên Fluid Compute
export const maxDuration = 120;

// Cookie phiên chat của khách (HttpOnly, backend tạo) — chỉ chuyển đúng cookie này lên backend
const CHAT_COOKIE = "customer_chat_session";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_SAAS_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8080";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function OPTIONS(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

async function proxyRequest(
  req: NextRequest,
  params: { path: string[] }
) {
  const path = params.path.join("/");
  const searchParams = req.nextUrl.searchParams.toString();
  // Route nằm ở /api/[...path] nên params.path đã bị mất tiền tố "api" → thêm lại
  const targetUrl = `${BACKEND_URL.replace(/\/+$/, "")}/api/${path}${searchParams ? `?${searchParams}` : ""}`;

  // Xây dựng headers — override Origin để khớp với giá trị backend chấp nhận
  const forwardHeaders: Record<string, string> = {
    "Content-Type": req.headers.get("content-type") || "application/json",
    Accept: req.headers.get("accept") || "application/json",
    "ngrok-skip-browser-warning": "true",
    // Giả mạo Origin là localhost:5173 vì backend Spring Boot chỉ cho phép origin này
    Origin: "http://localhost:5173",
  };

  // Forward Authorization nếu có
  const auth = req.headers.get("authorization");
  if (auth) forwardHeaders["Authorization"] = auth;

  // Forward cookie phiên chat khách để backend nhận ra đúng cuộc hội thoại (memory theo cookie)
  const chatCookie = (req.headers.get("cookie") || "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${CHAT_COOKIE}=`));
  if (chatCookie) forwardHeaders["Cookie"] = chatCookie;

  // Chatbot có trạng thái (memory/Ticket chờ xác nhận) → không tự thử lại; LLM trả lời chậm nên cho timeout dài
  const isChat = /(^|\/)chat(\/saas)?$/.test(path);

  let body: string | undefined;
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    try {
      body = await req.text();
    } catch {
      body = undefined;
    }
  }

  try {
    // GET/HEAD: tự thử lại khi đường hầm rớt kết nối chập chờn; thao tác ghi thì không (tránh ghi trùng)
    const retryable = (req.method === "GET" || req.method === "HEAD") && !isChat;
    let backendRes: Response | undefined;
    for (let i = 0; ; i++) {
      try {
        backendRes = await fetch(targetUrl, {
          method: req.method,
          headers: forwardHeaders,
          body: body || undefined,
          signal: AbortSignal.timeout(isChat ? 110000 : 25000),
        });
        break;
      } catch (e) {
        if (!retryable || i >= 2) throw e;
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }

    // ngrok tự trả lỗi (HTML) khi tunnel tắt hoặc backend phía sau không phản hồi
    const ngrokError = backendRes.headers.get("ngrok-error-code");
    if (ngrokError) {
      const reason =
        ngrokError === "ERR_NGROK_8012" || ngrokError === "8012"
          ? "ngrok kết nối được nhưng ứng dụng Spring Boot không phản hồi (đã dừng/treo/crash khi xử lý yêu cầu). Kiểm tra log backend."
          : "Hãy bật lại backend/ngrok hoặc cập nhật NEXT_PUBLIC_SAAS_API_BASE_URL trong .env.";
      console.error(`[proxy] ngrok ${ngrokError} khi ${req.method} ${targetUrl}`);
      return NextResponse.json({ message: `Backend không phản hồi (ngrok ${ngrokError}). ${reason}` }, { status: 502 });
    }

    const responseHeaders = new Headers({
      "Content-Type": backendRes.headers.get("content-type") || "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, ngrok-skip-browser-warning",
    });
    // Chuyển Set-Cookie của chatbot khách (customer_chat_session) về trình duyệt
    for (const c of backendRes.headers.getSetCookie?.() ?? []) {
      if (c.startsWith(`${CHAT_COOKIE}=`)) responseHeaders.append("Set-Cookie", c);
    }

    let responseBody: string;
    try {
      responseBody = await backendRes.text();
    } catch {
      responseBody = "";
    }

    // 204/205/304 không được phép có body (Response constructor sẽ ném lỗi) → trả null body
    const noBody = [204, 205, 304].includes(backendRes.status);
    return new NextResponse(noBody ? null : responseBody, {
      status: backendRes.status,
      headers: responseHeaders,
    });
  } catch (err: any) {
    console.error(`[proxy] Error proxying to ${targetUrl}:`, err?.message);
    return NextResponse.json(
      { message: "Backend không thể kết nối được: " + (err?.message || "Unknown error") },
      { status: 502 }
    );
  }
}
