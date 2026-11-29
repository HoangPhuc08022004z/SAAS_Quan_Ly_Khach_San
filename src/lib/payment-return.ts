/**
 * Backend dùng chung một cặp URL thành công/hủy của Stripe cho cả thuê bao Owner lẫn đặt cọc của khách.
 * Trước khi chuyển sang Stripe, trình duyệt ghi lại đặt phòng đang thanh toán; trang /payments/return
 * dựa vào đó để biết phải đưa người dùng về trang nào.
 */
const KEY = "pending_reservation_payment";
const TTL_MS = 2 * 60 * 60 * 1000;

export interface PendingReservationPayment {
  code: string;
  email?: string;
  phone?: string;
  ts: number;
}

export function markReservationPayment(p: Omit<PendingReservationPayment, "ts">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, ts: Date.now() }));
  } catch {
    // trình duyệt chặn lưu trữ: bỏ qua, khách vẫn tra cứu được bằng mã đặt phòng
  }
}

export function readReservationPayment(): PendingReservationPayment | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingReservationPayment;
    return Date.now() - p.ts < TTL_MS ? p : null;
  } catch {
    return null;
  }
}

export function clearReservationPayment() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // bỏ qua
  }
}

export type PaymentResult = "success" | "cancel";

export interface PaymentReturnTarget {
  kind: "guest" | "owner";
  href: string;
  label: string;
}

/**
 * Nơi đưa người dùng về sau khi Stripe quay lại:
 * - Khách đặt phòng (có dấu vết đặt cọc): trang tra cứu đặt phòng, kèm mã + liên hệ để tự tra cứu.
 * - Owner trả thuê bao: trang chủ của Owner (hủy thì về trang thuê bao để thanh toán lại).
 */
export function resolvePaymentReturn(result: PaymentResult): PaymentReturnTarget {
  const pending = readReservationPayment();
  if (pending) {
    const contact = pending.email
      ? `email=${encodeURIComponent(pending.email)}`
      : `phone=${encodeURIComponent(pending.phone ?? "")}`;
    return {
      kind: "guest",
      href: `/p/reservation?code=${encodeURIComponent(pending.code)}&${contact}&payment=${result}`,
      label: "Về trang tra cứu đặt phòng",
    };
  }
  return {
    kind: "owner",
    href: result === "cancel" ? "/owner/subscription" : "/owner",
    label: result === "cancel" ? "Về trang thuê bao" : "Về trang chủ",
  };
}
