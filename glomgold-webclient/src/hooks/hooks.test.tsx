import type { ReactNode } from "react";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { json } from "@/test/api";
import { renderWithProviders } from "@/test/render";
import type { IAccount } from "@/interfaces";
import { useCurrencyFormat } from "./useCurrencyFormat";
import { usePanelAccounts } from "./usePanelAccounts";
import { usePanelSearchParams } from "./usePanelSearchParams";

describe("useCurrencyFormat", () => {
  it("formats values for the provided locale and currency", () => {
    const { result, rerender } = renderHook(
      ({ locale, currency }) => useCurrencyFormat(locale, currency),
      { initialProps: { locale: "en-US", currency: "USD" } }
    );

    expect(result.current(1234.5)).toBe("$1,234.50");

    rerender({ locale: "pt-BR", currency: "BRL" });

    const formatted = result.current(1234.5);
    expect(formatted).toContain("1.234,50");
    expect(formatted).toMatch(/R\$/);
  });
});

describe("usePanelSearchParams", () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={["/panel?period=2024-01&desc=Food"]}>
      {children}
    </MemoryRouter>
  );

  it("merges updates and removes keys set to undefined", () => {
    const { result } = renderHook(() => usePanelSearchParams(), { wrapper });

    expect(result.current.searchParams.get("period")).toBe("2024-01");
    expect(result.current.searchParams.get("desc")).toBe("Food");

    act(() => {
      result.current.updateSearchParams({
        desc: undefined,
        period: "2024-02",
        currency: "USD",
      });
    });

    expect(result.current.searchParams.get("period")).toBe("2024-02");
    expect(result.current.searchParams.get("currency")).toBe("USD");
    expect(result.current.searchParams.has("desc")).toBe(false);
  });
});

const PanelAccountsHarness = () => {
  const { accounts: loaded, isLoading } = usePanelAccounts();
  return <div>{isLoading ? "Loading..." : loaded.map((account) => account.name).join(",")}</div>;
};

describe("usePanelAccounts", () => {
  const accounts: IAccount[] = [
    { id: 1, version: 1, name: "Checking", currency: "USD", type: "CHECKING", userId: 1 },
  ];

  it("loads accounts from the panel accounts endpoint", async () => {
    renderWithProviders(<PanelAccountsHarness />, {
      api: [{ method: "GET", path: "/api/panel/accounts", reply: json(accounts) }],
    });

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Checking")).toBeInTheDocument());
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  });
});
