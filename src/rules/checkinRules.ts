export interface RoomCheckinState {
  roomId: string;
  roomNumber: string;
  status: "READY" | "OCCUPIED" | "DIRTY" | "CLEANING" | "MAINTENANCE";
  hasUnresolvedIssue?: boolean;
}

/** Ngày hiện tại (YYYY-MM-DD) theo múi giờ nghiệp vụ Asia/Ho_Chi_Minh — khớp cách backend tính. */
export function todayInBusinessZone(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Chưa đến ngày nhận phòng → không được check-in. Đúng ngày hoặc đã qua ngày nhận phòng thì không bị chặn bởi điều kiện này. */
export function isBeforeCheckInDate(checkInDate: string, today: string = todayInBusinessZone()): boolean {
  return today < checkInDate.slice(0, 10);
}

export function checkInTooEarlyMessage(checkInDate: string): string {
  return `Chưa đến ngày nhận phòng. Bạn chỉ có thể Check-in từ ngày ${checkInDate.slice(0, 10)}.`;
}

export function canCheckInReservation(
  reservationStatus: string,
  rooms: RoomCheckinState[],
  checkInDate?: string,
  today?: string
): { canCheckIn: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (checkInDate && isBeforeCheckInDate(checkInDate, today)) {
    reasons.push(checkInTooEarlyMessage(checkInDate));
  }

  if (reservationStatus !== "CONFIRMED") {
    reasons.push(`Đặt phòng đang ở trạng thái "${reservationStatus}", chỉ có thể nhận phòng khi "CONFIRMED".`);
  }

  if (rooms.length === 0) {
    reasons.push("Chưa có phòng nào được gán cho đặt phòng này.");
  }

  for (const r of rooms) {
    if (r.status !== "READY") {
      reasons.push(`Phòng ${r.roomNumber} chưa sẵn sàng (trạng thái hiện tại: ${r.status}).`);
    }
    if (r.hasUnresolvedIssue) {
      reasons.push(`Phòng ${r.roomNumber} có sự cố buồng phòng chưa được giải quyết.`);
    }
  }

  return {
    canCheckIn: reasons.length === 0,
    reasons,
  };
}
