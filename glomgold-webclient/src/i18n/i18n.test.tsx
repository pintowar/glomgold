import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { LocaleProvider, useLocale } from "./LocaleContext";
import {
  getStoredLang,
  normalizeLang,
  persistLang,
  resolveInitialLang,
  toBcp47,
} from "./locale";
import { buildI18nProvider } from "./provider";
import { translateKey } from "./translations";

describe("locale helpers", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("normalizes language tags to supported languages", () => {
    expect(normalizeLang("pt-BR")).toBe("pt");
    expect(normalizeLang("PT_br")).toBe("pt");
    expect(normalizeLang("en-US")).toBe("en");
    expect(normalizeLang(undefined)).toBe("en");
    expect(normalizeLang(null)).toBe("en");
  });

  it("maps locales to BCP47 tags with a fallback", () => {
    expect(toBcp47("pt_BR")).toBe("pt-BR");
    expect(toBcp47("pt")).toBe("pt-BR");
    expect(toBcp47("en")).toBe("en-US");
    expect(toBcp47("en_GB")).toBe("en-US");
    expect(toBcp47("fr-FR", "fr-FR")).toBe("fr-FR");
    expect(toBcp47(undefined)).toBe("en-US");
  });

  it("persists and reads the selected language", () => {
    persistLang("pt");
    expect(localStorage.getItem("glomgold-locale")).toBe("pt-BR");
    expect(getStoredLang()).toBe("pt");
    expect(resolveInitialLang()).toBe("pt");

    persistLang("en");
    expect(localStorage.getItem("glomgold-locale")).toBe("en-US");
    expect(getStoredLang()).toBe("en");
    expect(resolveInitialLang()).toBe("en");
  });

  it("falls back to the browser language when storage is empty", () => {
    const spy = vi.spyOn(window.navigator, "language", "get").mockReturnValue("pt-BR");

    expect(resolveInitialLang()).toBe("pt");
    expect(getStoredLang()).toBe("pt");

    spy.mockReturnValue("en-US");
    expect(resolveInitialLang()).toBe("en");
    spy.mockRestore();
  });
});

describe("translations and i18n provider", () => {
  it("translates keys, interpolates options and falls back to defaults", () => {
    expect(translateKey("en", "buttons.edit", undefined, "Edit")).toBe("Edit");
    expect(translateKey("pt", "buttons.edit", undefined, "Edit")).toBe("Editar");
    expect(translateKey("en", "missing.key", undefined, "Fallback")).toBe("Fallback");
    expect(translateKey("en", "missing.key")).toBe("missing.key");
    expect(
      translateKey("pt", "panel.items.imported", { imported: 2, skipped: 1 })
    ).toBe("2 itens importados, 1 ignorados.");
  });

  it("builds a Refine i18n provider that tracks locale changes", async () => {
    const setLang = vi.fn();
    const provider = buildI18nProvider("en", setLang);

    expect(provider.getLocale()).toBe("en");
    expect(provider.translate("buttons.save", "Save")).toBe("Save");
    expect(provider.translate("buttons.save", undefined, "Fallback")).toBe("Fallback");
    expect(provider.translate("buttons.edit", undefined, "Fallback")).toBe("Edit");

    await provider.changeLocale("pt-BR");

    expect(setLang).toHaveBeenCalledWith("pt");
    expect(localStorage.getItem("glomgold-locale")).toBe("pt-BR");

    setLang.mockClear();
    await provider.changeLocale("en-US");
    expect(setLang).toHaveBeenCalledWith("en");
    expect(localStorage.getItem("glomgold-locale")).toBe("en-US");
  });
});

const LocaleProbe = () => {
  const { lang, setLang, bcp47 } = useLocale();
  return (
    <div>
      <span>
        {lang}:{bcp47}
      </span>
      <button type="button" onClick={() => setLang("pt")}>
        Switch
      </button>
    </div>
  );
};

describe("LocaleContext", () => {
  it("reads the stored language and persists updates", async () => {
    const user = userEvent.setup();
    localStorage.setItem("glomgold-locale", "pt-BR");

    renderWithProviders(
      <LocaleProvider>
        <LocaleProbe />
      </LocaleProvider>
    );

    expect(screen.getByText("pt:pt-BR")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Switch" }));
    expect(screen.getByText("pt:pt-BR")).toBeInTheDocument();
    expect(localStorage.getItem("glomgold-locale")).toBe("pt-BR");
  });

  it("defaults to English outside a LocaleProvider", () => {
    renderWithProviders(<LocaleProbe />);
    expect(screen.getByText("en:en-US")).toBeInTheDocument();
  });
});
