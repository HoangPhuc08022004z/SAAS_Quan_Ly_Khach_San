import { parseISO, differenceInDays } from "date-fns";

export interface CancellationQuote {
  daysBeforeCheckIn: number;
  depositAmount: number;
  refundAmount: number;
  penaltyAmount: number;
  policyDescription: string;
}

export function canCancelReservation(status: string): boolean {
  // Backend: CONFIRMED hoặc PENDING_PAYMENT ("PENDING" là giá trị cũ của dữ liệu mẫu)
  return status === "CONFIRMED" || status === "PENDING_PAYMENT" || status === "PENDING";
}

export type CancellationPolicyType = "FREE_CANCELLATION_BY_DAYS" | "NON_REFUNDABLE";

export interface CancellationPolicy {
  type: CancellationPolicyType;
  /** Số ngày tối thiểu trước check-in để được hủy miễn phí (chỉ dùng với FREE_CANCELLATION_BY_DAYS) */
  freeCancellationDays?: number;
}

export const DEFAULT_CANCELLATION_POLICY: CancellationPolicy = {
  type: "FREE_CANCELLATION_BY_DAYS",
  freeCancellationDays: 7,
};

/**
 * Chính sách cấu hình được như backend: hủy đủ sớm thì hoàn toàn bộ phần còn lại, ngược lại hoặc NON_REFUNDABLE thì không hoàn.
 */
export function calculateCancellationQuote(
  checkInDate: string,
  cancelDate: string,
  depositAmount: number,
  policy: CancellationPolicy = DEFAULT_CANCELLATION_POLICY
): CancellationQuote {
  const daysDiff = differenceInDays(parseISO(checkInDate), parseISO(cancelDate));

  let refundAmount = 0;
  let policyDesc: string;

  if (policy.type === "NON_REFUNDABLE") {
    policyDesc = "Chính sách không hoàn tiền: không hoàn cọc";
  } else {
    const freeDays = policy.freeCancellationDays ?? 0;
    if (daysDiff >= freeDays) {
      refundAmount = depositAmount;
      policyDesc = `Hủy trước ${freeDays} ngày: hoàn toàn bộ tiền cọc`;
    } else {
      policyDesc = `Hủy dưới ${freeDays} ngày: không hoàn cọc`;
    }
  }

  return {
    daysBeforeCheckIn: Math.max(0, daysDiff),
    depositAmount,
    refundAmount,
    penaltyAmount: depositAmount - refundAmount,
    policyDescription: policyDesc,
  };
}
