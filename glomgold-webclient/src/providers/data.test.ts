import { describe, expect, it } from "vitest";

import { ApiError } from "./http";
import { errorJson, json, mockApi } from "../test/api";
import { panelDataProvider } from "./data";

describe("panelDataProvider custom resources", () => {
  it("loads panel accounts with a real total", async () => {
    const accounts = [
      { id: 1, name: "Checking" },
      { id: 2, name: "Credit Card" },
    ];
    mockApi([{ method: "GET", path: "/api/panel/accounts", reply: json(accounts) }]);

    await expect(panelDataProvider.getList({ resource: "panel-accounts" })).resolves.toEqual({
      data: accounts,
      total: 2,
    });
  });

  it("creates, updates and deletes panel accounts on dedicated endpoints", async () => {
    const fetchMock = mockApi([
      { method: "POST", path: "/api/panel/accounts", reply: json({ id: 3, name: "New" }) },
      { method: "PATCH", path: "/api/panel/accounts/3", reply: json({ id: 3, name: "Renamed" }) },
      { method: "DELETE", path: "/api/panel/accounts/3", reply: json({ id: 3 }) },
    ]);

    await expect(
      panelDataProvider.create({ resource: "panel-accounts", variables: { name: "New" } })
    ).resolves.toEqual({ data: { id: 3, name: "New" } });
    await expect(
      panelDataProvider.update({
        resource: "panel-accounts",
        id: 3,
        variables: { name: "Renamed" },
      })
    ).resolves.toEqual({ data: { id: 3, name: "Renamed" } });
    await expect(
      panelDataProvider.deleteOne({ resource: "panel-accounts", id: 3 })
    ).resolves.toEqual({ data: { id: 3 } });

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("deletes panel categories and groups when the server answers with an empty 200", async () => {
    const fetchMock = mockApi([
      { method: "DELETE", path: "/api/panel/categories/3", reply: { status: 200 } },
      { method: "DELETE", path: "/api/panel/category-groups/4", reply: { status: 200 } },
    ]);

    await expect(
      panelDataProvider.deleteOne({ resource: "panel/categories", id: 3 })
    ).resolves.toEqual({ data: undefined });
    await expect(
      panelDataProvider.deleteOne({ resource: "panel/category-groups", id: 4 })
    ).resolves.toEqual({ data: undefined });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("handles panel items endpoints including bulk delete", async () => {
    const fetchMock = mockApi([
      { method: "POST", path: "/api/panel/add-item", reply: json({ id: 7 }) },
      { method: "PATCH", path: "/api/panel/edit-item/7", reply: json({ id: 7, value: 20 }) },
      { method: "DELETE", path: "/api/panel/remove-item/7", reply: json({ id: 7 }) },
      { method: "DELETE", path: "/api/panel/remove-items/2024-01", reply: json([1, 2]) },
    ]);

    await expect(
      panelDataProvider.create({ resource: "panel-items", variables: { description: "Lunch" } })
    ).resolves.toEqual({ data: { id: 7 } });
    await expect(
      panelDataProvider.update({
        resource: "panel-items",
        id: 7,
        variables: { value: 20 },
      })
    ).resolves.toEqual({ data: { id: 7, value: 20 } });
    await expect(
      panelDataProvider.deleteOne({ resource: "panel-items", id: 7 })
    ).resolves.toEqual({ data: { id: 7 } });
    await expect(
      panelDataProvider.deleteMany?.({
        resource: "panel-items",
        ids: [1, 2],
        meta: { period: "2024-01" },
      })
    ).resolves.toEqual({ data: [1, 2] });

    const bulkUrl = String(fetchMock.mock.calls[3]?.[0]);
    expect(bulkUrl).toContain("/api/panel/remove-items/2024-01?ids=1,2");
  });

  it("loads and updates the panel profile", async () => {
    mockApi([
      { method: "GET", path: "/api/panel/profile", reply: json({ name: "Donald" }) },
      { method: "PATCH", path: "/api/panel/profile", reply: json({ name: "Updated" }) },
    ]);

    await expect(panelDataProvider.getOne({ resource: "panel-profile", id: 1 })).resolves.toEqual({
      data: { name: "Donald" },
    });
    await expect(
      panelDataProvider.update({
        resource: "panel-profile",
        id: 1,
        variables: { name: "Updated" },
      })
    ).resolves.toEqual({ data: { name: "Updated" } });
  });

  it("loads one panel account and maps getMany ids to repeated id query params", async () => {
    const fetchMock = mockApi([
      { method: "GET", path: "/api/panel/accounts/4", reply: json({ id: 4, name: "Wallet" }) },
      { method: "GET", path: "/api/items", reply: json([{ id: 1 }, { id: 2 }]) },
    ]);

    await expect(panelDataProvider.getOne({ resource: "panel-accounts", id: 4 })).resolves.toEqual({
      data: { id: 4, name: "Wallet" },
    });
    await expect(panelDataProvider.getMany?.({ resource: "items", ids: [1, 2] })).resolves.toEqual({
      data: [{ id: 1 }, { id: 2 }],
    });

    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("/api/items?id=1&id=2");
  });
});

describe("panelDataProvider default REST resources", () => {
  it("delegates generic resources to the simple-rest provider", async () => {
    const users = [{ id: 1, name: "Donald" }];
    mockApi([
      { method: "GET", path: "/api/users", reply: json(users) },
      { method: "GET", path: "/api/users/1", reply: json(users[0]) },
      { method: "POST", path: "/api/users", reply: json({ id: 2 }) },
      { method: "PATCH", path: "/api/users/1", reply: json({ id: 1, name: "Updated" }) },
      { method: "DELETE", path: /^\/api\/users\/\d+$/, reply: json({}) },
    ]);

    const list = await panelDataProvider.getList({ resource: "users" });
    expect(list.data).toEqual(users);
    await expect(panelDataProvider.getOne({ resource: "users", id: 1 })).resolves.toEqual({
      data: users[0],
    });
    await expect(
      panelDataProvider.create({ resource: "users", variables: { name: "New" } })
    ).resolves.toEqual({ data: { id: 2 } });
    await expect(
      panelDataProvider.update({ resource: "users", id: 1, variables: { name: "Updated" } })
    ).resolves.toEqual({ data: { id: 1, name: "Updated" } });
    await expect(
      panelDataProvider.deleteMany?.({ resource: "users", ids: [1, 2] })
    ).resolves.toEqual({ data: [1, 2] });
  });

  it("surfaces 401 responses instead of returning an empty list", async () => {
    mockApi([{ method: "GET", path: "/api/users", reply: errorJson(401, {}) }]);

    await expect(panelDataProvider.getList({ resource: "users" })).rejects.toBeInstanceOf(
      ApiError
    );
  });
});
