/**
 * fetch dùng chung cho mọi lệnh gọi backend, chống lỗi "fetch failed" chập chờn:
 * - Giới hạn số request chạy đồng thời: một trang Owner có thể bắn hàng chục request cùng lúc
 *   (mỗi khách sạn ~10 API) → đường hầm/backend nhỏ bị quá tải và cắt kết nối.
 * - Gộp các GET giống hệt đang bay (profile, danh sách khách sạn... bị nhiều component gọi cùng lúc).
 * - GET lỗi mạng hoặc 502/503/504 thì tự thử lại; thao tác ghi (POST/PUT/PATCH/DELETE) KHÔNG tự thử lại.
 */
const MAX_CONCURRENT = 6;
const RETRY_DELAYS_MS = [400, 1200];

let active = 0;
const waiting: Array<() => void> = [];

async function acquire() {
  if (active < MAX_CONCURRENT) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => waiting.push(resolve));
}

function release() {
  const next = waiting.shift();
  if (next) next(); // giữ nguyên chỗ cho request kế tiếp
  else active--;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inflight = new Map<string, Promise<Response>>();

async function attempt(url: string, init: RequestInit, canRetry: boolean): Promise<Response> {
  for (let i = 0; ; i++) {
    await acquire();
    try {
      const res = await fetch(url, init);
      if (canRetry && [502, 503, 504].includes(res.status) && i < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[i]);
        continue;
      }
      return res;
    } catch (err) {
      if (!canRetry || i >= RETRY_DELAYS_MS.length) throw err;
      await sleep(RETRY_DELAYS_MS[i]);
    } finally {
      release();
    }
  }
}

export function httpFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  if (method !== "GET") return attempt(url, init, false);

  const headers = (init.headers || {}) as Record<string, string>;
  const key = `${url}|${headers["Authorization"] ?? ""}`;
  let pending = inflight.get(key);
  if (!pending) {
    pending = attempt(url, init, true).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  return pending.then((res) => res.clone());
}
