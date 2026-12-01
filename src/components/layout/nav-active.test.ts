import { describe, it, expect } from "vitest";
import { isNavItemActive } from "./nav-active";

const admin = ["/admin", "/admin/plans", "/admin/subscriptions", "/admin/tenants"];

describe("isNavItemActive", () => {
  it("chỉ sáng mục con khi đang ở trang con", () => {
    expect(isNavItemActive("/admin/plans", "/admin/plans", admin)).toBe(true);
    expect(isNavItemActive("/admin/plans", "/admin", admin)).toBe(false);
  });
  it("mục gốc sáng khi đang ở đúng trang gốc", () => {
    expect(isNavItemActive("/admin", "/admin", admin)).toBe(true);
  });
  it("trang con không có trong menu vẫn sáng mục cha gần nhất", () => {
    expect(isNavItemActive("/admin/tenants/5", "/admin/tenants", admin)).toBe(true);
    expect(isNavItemActive("/admin/tenants/5", "/admin", admin)).toBe(false);
  });
  it("không khớp nhầm tiền tố chuỗi", () => {
    expect(isNavItemActive("/admin/plans-old", "/admin/plans", admin)).toBe(false);
  });
});
