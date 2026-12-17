import { describe, expect, it } from "vitest";

import { mockApi } from "../test/api";
import { ApiError, jsonRequest, request } from "./http";

describe("http helpers", () => {
  it("parses JSON responses and treats empty responses as undefined", async () => {
    mockApi([
      { method: "GET", path: "/api/thing", reply: { status: 200, body: { ok: true } } },
      { method: "GET", path: "/api/empty", reply: { status: 204 } },
    ]);

    await expect(request<{ ok: boolean }>("/api/thing")).resolves.toEqual({ ok: true });
    await expect(request<unknown>("/api/empty")).resolves.toBeUndefined();
  });

  it("throws ApiError with both status shapes on non-2xx responses", async () => {
    mockApi([{ method: "GET", path: "/api/missing", reply: { status: 404, body: {} } }]);

    await expect(request("/api/missing")).rejects.toMatchObject({
      name: "ApiError",
      message: "Not Found",
      statusCode: 404,
      response: { status: 404 },
    });

    const error = new ApiError(401, "Unauthorized");
    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(401);
  });

  it("builds JSON request init objects", () => {
    expect(jsonRequest("POST", { name: "Checking" })).toEqual({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Checking" }),
    });
    expect(jsonRequest("DELETE")).toEqual({
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: undefined,
    });
  });
});
