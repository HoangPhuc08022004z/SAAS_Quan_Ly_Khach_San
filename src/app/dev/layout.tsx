import { notFound } from "next/navigation";

// Công cụ phát triển (đặt lại dữ liệu mẫu, giả lập lỗi): không phục vụ ở production
export default function DevLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_ENABLE_DEV_TOOLS !== "true") {
    notFound();
  }
  return <>{children}</>;
}
