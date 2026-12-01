import { describe, it, expect, vi, beforeEach } from "vitest";
import { httpFetch } from "./http";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("httpFetch cache", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn(async () => json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
  });

  it("serves repeated config GETs from cache", async () => {
    const h = { headers: { Authorization: "Bearer a" } };
    await (await httpFetch("/api/properties/1/room-types", h)).json();
    const second = await httpFetch("/api/properties/1/room-types", h);
    expect(await second.json()).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache operational endpoints", async () => {
    await httpFetch("/api/public/reservations/ABC?email=x");
    await httpFetch("/api/public/reservations/ABC?email=x");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("clears the cache after a write", async () => {
    await httpFetch("/api/properties/2/services");
    await httpFetch("/api/properties/2/services", { method: "POST", body: "{}" });
    await httpFetch("/api/properties/2/services");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps caches separate per token", async () => {
    await httpFetch("/api/v1/user/profile", { headers: { Authorization: "Bearer u1" } });
    await httpFetch("/api/v1/user/profile", { headers: { Authorization: "Bearer u2" } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
