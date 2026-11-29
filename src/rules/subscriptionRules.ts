import { parseISO, isAfter, isBefore, addDays, addMonths, addYears, format } from "date-fns";

export interface SubscriptionRuleInput {
  status: "PENDING" | "ACTIVE" | "EXPIRED" | "CANCELLED";
  end_date: string;
}

export function canActivateSubscription(status: string, paymentStatus: string): boolean {
  // Backend: PENDING_PAYMENT + payment SUCCEEDED. "PENDING"/"SUCCESS" là giá trị cũ của dữ liệu mẫu.
  const statusOk = status === "PENDING_PAYMENT" || status === "PENDING" || status === "EXPIRED";
  const paid = paymentStatus === "SUCCEEDED" || paymentStatus === "SUCCESS";
  return statusOk && paid;
}

export function canRenewSubscription(status: string): boolean {
  return status === "ACTIVE" || status === "EXPIRED";
}

export function canPaySubscription(status: string): boolean {
  return status === "PENDING_PAYMENT" || status === "PENDING";
}

export function isSubscriptionExpired(endDate: string, referenceDate: string): boolean {
  const end = parseISO(endDate);
  const ref = parseISO(referenceDate);
  return isBefore(end, ref);
}

export function calculateNewEndDate(
  currentEndDate: string,
  duration: number,
  unit: "DAY" | "MONTH" | "YEAR",
  referenceDate: string
): string {
  const currentEnd = parseISO(currentEndDate);
  const ref = parseISO(referenceDate);
  // If already expired, extend from reference date. If still active, extend from current end date.
  const baseDate = isAfter(currentEnd, ref) ? currentEnd : ref;

  let newDate = baseDate;
  if (unit === "DAY") newDate = addDays(baseDate, duration);
  else if (unit === "MONTH") newDate = addMonths(baseDate, duration);
  else if (unit === "YEAR") newDate = addYears(baseDate, duration);

  return format(newDate, "yyyy-MM-dd");
}
