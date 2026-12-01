const matchesPath = (pathname: string, href: string) =>
  pathname === href || (href !== "/" && pathname.startsWith(href + "/"));

/** Mục menu được chọn = mục có href khớp đường dẫn hiện tại và dài nhất trong cùng menu (chỉ sáng một mục). */
export function isNavItemActive(pathname: string, href: string, allHrefs: string[] = [href]) {
  if (!matchesPath(pathname, href)) return false;
  return !allHrefs.some((other) => other !== href && other.length > href.length && matchesPath(pathname, other));
}
