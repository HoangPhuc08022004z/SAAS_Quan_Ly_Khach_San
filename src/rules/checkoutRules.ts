export function calculateBalance(totalCharges: number, totalPaid: number): number {
  return totalCharges - totalPaid;
}

export function canCheckOut(
  reservationStatus: string,
  balance: number
): { canCheckOut: boolean; reason?: string } {
  if (reservationStatus !== "CHECKED_IN") {
    return {
      canCheckOut: false,
      reason: `Đặt phòng đang ở trạng thái "${reservationStatus}", chỉ có thể trả phòng khi đang "CHECKED_IN".`,
    };
  }

  if (balance > 0) {
    return {
      canCheckOut: false,
      reason: `Khách còn nợ ${balance.toLocaleString("vi-VN")} ₫. Cần thanh toán hết công nợ trước khi trả phòng.`,
    };
  }

  // Backend: balanceDue = max(0, …) → khách trả thừa vẫn được check-out (phần dư xử lý bằng hoàn tiền)

  return { canCheckOut: true };
}

export function needsRefundOnCheckout(balance: number): boolean {
  return balance < 0;
}

export function needsPaymentOnCheckout(balance: number): boolean {
  return balance > 0;
}
