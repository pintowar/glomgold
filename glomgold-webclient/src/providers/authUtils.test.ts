import { describe, expect, it } from "vitest";

import { buildLoginRedirect, getErrorStatus, getReturnToPath, shouldRetryQuery } from "./authUtils";

describe("getErrorStatus", () => {
  it("reads fetch-shaped errors via response.status", () => {
    expect(getErrorStatus({ response: { status: 401 } })).toBe(401);
  });

  it("reads refine-shaped errors via statusCode", () => {
    expect(getErrorStatus({ statusCode: 401 })).toBe(401);
  });

  it("reads plain status errors", () => {
    expect(getErrorStatus({ status: 403 })).toBe(403);
  });

  it("returns undefined when no usable status exists", () => {
    expect(getErrorStatus({})).toBeUndefined();
    expect(getErrorStatus(null)).toBeUndefined();
    expect(getErrorStatus(undefined)).toBeUndefined();
    expect(getErrorStatus({ response: { status: "401" } })).toBeUndefined();
  });
});

describe("getReturnToPath", () => {
  it("returns protected panel/admin hash paths", () => {
    expect(getReturnToPath("#/panel/yearly-report")).toBe("/panel/yearly-report");
    expect(getReturnToPath("#/admin/users")).toBe("/admin/users");
  });

  it("strips any query string from the hash", () => {
    expect(getReturnToPath("#/panel?period=2024-01")).toBe("/panel");
  });

  it("rejects login, root, unknown and non-hash locations", () => {
    expect(getReturnToPath("#/login")).toBeUndefined();
    expect(getReturnToPath("#/login?to=/panel")).toBeUndefined();
    expect(getReturnToPath("#/")).toBeUndefined();
    expect(getReturnToPath("/panel")).toBeUndefined();
  });
});

describe("buildLoginRedirect", () => {
  it("keeps the current page when returnable", () => {
    expect(buildLoginRedirect("#/panel?period=2024-01")).toBe("/login?to=%2Fpanel");
  });

  it("falls back to plain login", () => {
    expect(buildLoginRedirect("#/login")).toBe("/login");
  });
});

describe("shouldRetryQuery", () => {
  it("never retries 401", () => {
    expect(shouldRetryQuery(0, { response: { status: 401 } })).toBe(false);
  });

  it("retries other errors three times", () => {
    expect(shouldRetryQuery(0, { statusCode: 500 })).toBe(true);
    expect(shouldRetryQuery(2, { statusCode: 500 })).toBe(true);
    expect(shouldRetryQuery(3, { statusCode: 500 })).toBe(false);
  });
});
