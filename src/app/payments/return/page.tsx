"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { resolvePaymentReturn } from "@/lib/payment-return";

function ReturnRouter() {
  const router = useRouter();
  const result = useSearchParams().get("result") === "cancel" ? "cancel" : "success";

  useEffect(() => {
    router.replace(resolvePaymentReturn(result).href);
  }, [result, router]);

  return (
    <div className="min-h-screen flex items-center justify-center text-xs text-slate-400 gap-2">
      <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> Đang xác nhận giao dịch...
    </div>
  );
}

export default function PaymentReturnPage() {
  return (
    <Suspense fallback={null}>
      <ReturnRouter />
    </Suspense>
  );
}
