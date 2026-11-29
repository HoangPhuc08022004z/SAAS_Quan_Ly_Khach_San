"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { clearReservationPayment, resolvePaymentReturn, type PaymentResult, type PaymentReturnTarget } from "@/lib/payment-return";

const REDIRECT_SECONDS = 5;

export function PaymentResultScreen({ result }: { result: PaymentResult }) {
  const router = useRouter();
  const [target, setTarget] = useState<PaymentReturnTarget | null>(null);
  const [left, setLeft] = useState(REDIRECT_SECONDS);

  // Đọc dấu vết đặt cọc trên trình duyệt để biết đây là khách hay Owner
  useEffect(() => {
    const t = resolvePaymentReturn(result);
    // Owner trả thuê bao: xóa dấu vết cũ. Với khách, giữ lại để trang tra cứu tự theo dõi trạng thái.
    if (t.kind === "owner") clearReservationPayment();
    setTarget(t);
  }, [result]);

  useEffect(() => {
    if (!target) return;
    const timer = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [target]);

  useEffect(() => {
    if (target && left <= 0) router.replace(target.href);
  }, [left, target, router]);

  const ok = result === "success";
  const Icon = ok ? CheckCircle2 : XCircle;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
        <Icon className={`w-16 h-16 mx-auto ${ok ? "text-emerald-500" : "text-amber-500"}`} />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {ok ? "Thanh toán thành công" : "Thanh toán đã bị hủy"}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {ok
            ? "Cảm ơn bạn. Giao dịch đã được ghi nhận. Hệ thống sẽ cập nhật trạng thái trong giây lát."
            : "Bạn chưa bị trừ tiền. Bạn có thể thử thanh toán lại bất cứ lúc nào."}
        </p>
        {target && (
          <>
            <p className="text-xs text-slate-400">Tự động chuyển trang sau {Math.max(left, 0)} giây...</p>
            <Link
              href={target.href}
              className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              {target.label}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
