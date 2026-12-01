/**
 * fetch dùng chung cho mọi lệnh gọi backend, chống lỗi "fetch failed" chập chờn:
 * - Giới hạn số request chạy đồng thời: một trang Owner có thể bắn hàng chục request cùng lúc
 *   (mỗi khách sạn ~10 API) → đường hầm/backend nhỏ bị quá tải và cắt kết nối.
 * - Gộp các GET giống hệt đang bay (profile, danh sách khách sạn... bị nhiều component gọi cùng lúc).
 * - GET lỗi mạng hoặc 502/503/504 thì tự thử lại; thao tác ghi (POST/PUT/PATCH/DELETE) KHÔNG tự thử lại.
 * - Cache ngắn (30 giây) cho các GET dữ liệu cấu hình ít đổi (loại phòng, giá, chính sách, hồ sơ...) để chuyển trang
 *   không phải tải lại; mọi thao tác ghi đều xoá toàn bộ cache. Dữ liệu vận hành (đặt phòng, thanh toán, phòng trống,
 *   buồng phòng, thống kê) KHÔNG cache vì có thể đổi do người khác/webhook.
 */
const MAX_CONCURRENT = 10;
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

const CACHE_TTL_MS = 30_000;
const CACHEABLE = [
  /\/api\/v1\/user\/profile$/,
  /\/api\/properties$/,
  /\/api\/properties\/[^/]+$/,
  /\/api\/properties\/[^/]+\/(room-types|room-rates|hotel-policies|services|fnb-menu|users|payment-gateway|policy-documents|rooms\/configuration)$/,
  /\/api\/(services\/catalog|roles|policy-formulas|payment-gateways)$/,
];
let writeEpoch = 0;
const cache = new Map<string, { at: number; status: number; statusText: string; headers: [string, string][]; body: string }>();

const isCacheable = (url: string) => {
  const path = url.split("?")[0];
  return CACHEABLE.some((re) => re.test(path));
};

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

/** Chatbot có trạng thái (memory, Ticket chờ xác nhận): không gộp, không cache, không tự thử lại, không xoá cache cấu hình. */
const isChatUrl = (url: string) => /\/chat(\/saas)?(\?|$)/.test(url);

export function httpFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  if (isChatUrl(url)) return attempt(url, init, false);
  if (method !== "GET") {
    // Thao tác ghi (kể cả đang chạy hoặc lỗi giữa chừng) → bỏ cache để lần đọc sau luôn lấy dữ liệu mới
    writeEpoch++;
    cache.clear();
    return attempt(url, init, false).finally(() => {
      writeEpoch++;
      cache.clear();
    });
  }

  const headers = (init.headers || {}) as Record<string, string>;
  const key = `${url}|${headers["Authorization"] ?? ""}`;
  const cacheable = isCacheable(url);

  if (cacheable) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return Promise.resolve(new Response(hit.status === 204 ? null : hit.body, { status: hit.status, statusText: hit.statusText, headers: hit.headers }));
    }
    cache.delete(key);
  }

  let pending = inflight.get(key);
  if (!pending) {
    const startedAt = Date.now();
    pending = attempt(url, init, true).finally(() => inflight.delete(key));
    inflight.set(key, pending);
    if (cacheable) {
      // Chỉ lưu bản trả về thành công; nếu có thao tác ghi xen giữa (cache bị xoá) thì bỏ qua kết quả cũ
      const writesBefore = writeEpoch;
      pending.then(async (res) => {
        if (!res.ok || res.status === 204 || writesBefore !== writeEpoch) return;
        try {
          const body = await res.clone().text();
          if (writesBefore !== writeEpoch) return; // có thao tác ghi xen vào lúc đọc body
          cache.set(key, { at: startedAt, status: res.status, statusText: res.statusText, headers: [...res.headers.entries()], body });
        } catch {
          // không lưu được cache thì thôi
        }
      }).catch(() => {});
    }
  }
  return pending.then((res) => res.clone());
}
