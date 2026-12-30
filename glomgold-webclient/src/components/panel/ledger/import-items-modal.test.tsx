import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient } from "@tanstack/react-query";

import { json, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import { ImportItemsModal } from "./ImportItemsModal";
import type { ImportPreviewResponse, ImportResult } from "./types";

const defaultPreview: ImportPreviewResponse = {
  headers: ["Description", "Value", "Type", "Date"],
  hasHeader: true,
  rows: [
    {
      description: "Coffee",
      value: 12.5,
      itemType: "EXPENSE",
      date: "2024-03-15",
      period: "2024-03",
      valid: true,
    },
    {
      description: "Broken",
      value: null,
      itemType: "EXPENSE",
      date: null,
      period: "2024-03",
      valid: false,
      error: "Invalid value",
    },
  ],
  periodGroups: { "2024-03": 2 },
  origin: "CSV",
};

const importResult: ImportResult = {
  imported: 1,
  skipped: 1,
  errors: [],
  periods: ["2024-03"],
};

const csvFile = (name = "items.csv", content = "Description,Value,Type,Date\nCoffee,12.5,EXPENSE,2024-03-15") =>
  new File([content], name, { type: "text/csv" });

const parseMultipart = (body: unknown): Record<string, string> => {
  const fields: Record<string, string> = {};
  const parts = String(body).split(/--[^\r\n]*\r?\n/);
  for (const part of parts) {
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd < 0) continue;
    const headers = part.slice(0, headerEnd);
    const name = headers.match(/name="([^"]+)"/)?.[1];
    if (!name) continue;
    const filename = headers.match(/filename="([^"]*)"/)?.[1];
    if (filename) fields[`${name}.filename`] = filename;
    fields[name] = part.slice(headerEnd + 4).replace(/\r?\n$/, "");
  }
  return fields;
};

interface RecordedRequest {
  method: string;
  url: URL;
  body: unknown;
}

const ModalHarness = ({
  initialOpen,
  onClose,
  onImported,
}: {
  initialOpen: boolean;
  onClose: () => void;
  onImported: (periods: string[]) => void;
}) => {
  const [open, setOpen] = useState(initialOpen);
  const [imported, setImported] = useState<string[] | null>(null);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        open-import
      </button>
      <ImportItemsModal
        open={open}
        formattedPeriod="2024-03"
        accountId={1}
        locale="en-US"
        currency="USD"
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        onImported={(periods) => {
          onImported(periods);
          setImported(periods);
        }}
      />
      <span data-testid="imported-periods">{imported ? imported.join(",") : "none"}</span>
    </div>
  );
};

const renderModal = ({
  routes,
  initialOpen = true,
}: {
  routes: ApiRoute[];
  initialOpen?: boolean;
}) => {
  const requests: RecordedRequest[] = [];
  const api: ApiRoute[] = routes.map((route) => ({
    ...route,
    reply: async (context) => {
      requests.push({ method: context.method, url: context.url, body: context.body });
      return typeof route.reply === "function" ? route.reply(context) : route.reply;
    },
  }));
  const { provider, notifications } = createNotificationRecorder();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
  const onClose = vi.fn();
  const onImported = vi.fn();

  const result = renderWithProviders(
    <ModalHarness initialOpen={initialOpen} onClose={onClose} onImported={onImported} />,
    { api, notificationProvider: provider, queryClient }
  );

  return { ...result, requests, notifications, invalidateSpy, onClose, onImported };
};

const requestFields = (requests: RecordedRequest[], pathname: string) =>
  requests
    .filter((request) => request.url.pathname === pathname)
    .map((request) => ({ request, fields: parseMultipart(request.body) }));

describe("ImportItemsModal", () => {
  it("loads a CSV preview with auto-mapped columns and imports it", async () => {
    const user = userEvent.setup();
    const { requests, notifications, invalidateSpy, onClose, onImported } = renderModal({
      routes: [
        { method: "POST", path: "/api/panel/import-preview", reply: json(defaultPreview) },
        { method: "POST", path: "/api/panel/import-items", reply: json(importResult) },
      ],
    });
    const modal = await screen.findByTestId("import-items-modal");

    expect(within(modal).getByText("Import Items")).toBeInTheDocument();
    expect(within(modal).getByText(/Upload a CSV or OFX file/)).toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Import" })).toBeDisabled();
    expect(within(modal).queryByText("items.csv")).not.toBeInTheDocument();

    const fileInput = modal.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(fileInput, csvFile());

    expect(await within(modal).findByText("items.csv")).toBeInTheDocument();
    expect(await within(modal).findByText("Coffee", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(within(modal).getByText("Broken")).toBeInTheDocument();
    expect(within(modal).getByText("Invalid value")).toBeInTheDocument();

    const previewText = within(modal).getByText(/Preview/);
    expect(previewText).toHaveTextContent("1 / 2");
    expect(previewText).toHaveTextContent("2024-03 (2)");

    await waitFor(() => {
      expect(within(modal).getByTestId("import-map-description")).toHaveTextContent("Description");
      expect(within(modal).getByTestId("import-map-value")).toHaveTextContent("Value");
      expect(within(modal).getByTestId("import-map-type")).toHaveTextContent("Type");
      expect(within(modal).getByTestId("import-map-date")).toHaveTextContent("Date");
    });

    const firstPreview = requestFields(requests, "/api/panel/import-preview")[0];
    expect(firstPreview.request.method).toBe("POST");
    expect(firstPreview.fields).toMatchObject({
      accountId: "1",
      separator: ",",
      dateFormat: "yyyy-MM-dd",
      hasHeader: "true",
    });
    expect(firstPreview.fields["file.filename"]).toBe("items.csv");
    expect(firstPreview.fields.file).toContain("Coffee,12.5,EXPENSE");

    await user.click(within(modal).getByRole("button", { name: "Import" }));

    await waitFor(() =>
      expect(requests.filter((request) => request.url.pathname === "/api/panel/import-items")).toHaveLength(1)
    );
    const importRequest = requestFields(requests, "/api/panel/import-items")[0];
    expect(importRequest.fields).toMatchObject({
      accountId: "1",
      separator: ",",
      dateFormat: "yyyy-MM-dd",
      hasHeader: "true",
      mapDescription: "Description",
      mapValue: "Value",
      mapType: "Type",
      mapDate: "Date",
    });

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({
          type: "success",
          description: "1 items imported, 1 skipped.",
        })
      )
    );
    expect(onImported).toHaveBeenCalledWith(["2024-03"]);
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByTestId("import-items-modal")).not.toBeInTheDocument());
    expect(screen.getByTestId("imported-periods")).toHaveTextContent("2024-03");
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["control-panel-key", "2024-03"] });
  });

  it("resets the file, preview and mapping when closed and reopened", async () => {
    const user = userEvent.setup();
    const { requests, onClose } = renderModal({
      initialOpen: false,
      routes: [{ method: "POST", path: "/api/panel/import-preview", reply: json(defaultPreview) }],
    });

    expect(screen.queryByTestId("import-items-modal")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "open-import" }));
    let modal = await screen.findByTestId("import-items-modal");
    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile("first.csv")
    );
    expect(await within(modal).findByText("Coffee", {}, { timeout: 3000 })).toBeInTheDocument();
    await waitFor(() =>
      expect(within(modal).getByTestId("import-map-description")).toHaveTextContent("Description")
    );

    // Clearing the file invalidates the preview and disables import.
    const cancelButtons = within(modal).getAllByRole("button", { name: "Cancel" });
    await user.click(cancelButtons[0]);
    expect(within(modal).queryByText("first.csv")).not.toBeInTheDocument();
    expect(within(modal).queryByText("Coffee")).not.toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Import" })).toBeDisabled();

    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile("second.csv")
    );
    expect(await within(modal).findByText("Coffee", {}, { timeout: 3000 })).toBeInTheDocument();

    // Footer cancel closes and resets the modal.
    modal = screen.getByTestId("import-items-modal");
    await user.click(within(modal).getAllByRole("button", { name: "Cancel" }).at(-1) as HTMLElement);
    await waitFor(() => expect(screen.queryByTestId("import-items-modal")).not.toBeInTheDocument());
    expect(onClose).toHaveBeenCalledTimes(1);
    const previewRequestsBeforeReopen = requests.filter(
      (request) => request.url.pathname === "/api/panel/import-preview"
    ).length;

    await user.click(screen.getByRole("button", { name: "open-import" }));
    modal = await screen.findByTestId("import-items-modal");
    expect(within(modal).queryByText("second.csv")).not.toBeInTheDocument();
    expect(within(modal).queryByText("Coffee")).not.toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Import" })).toBeDisabled();
    expect(
      requests.filter((request) => request.url.pathname === "/api/panel/import-preview")
    ).toHaveLength(previewRequestsBeforeReopen);
  });

  it("sends separator, date format, header and mapping changes to the preview", async () => {
    const user = userEvent.setup();
    const { requests } = renderModal({
      routes: [{ method: "POST", path: "/api/panel/import-preview", reply: json(defaultPreview) }],
    });
    const modal = await screen.findByTestId("import-items-modal");

    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile()
    );
    expect(await within(modal).findByText("Coffee", {}, { timeout: 3000 })).toBeInTheDocument();
    await waitFor(() =>
      expect(within(modal).getByTestId("import-map-description")).toHaveTextContent("Description")
    );

    await user.click(within(modal).getByTestId("import-separator"));
    await user.click(await screen.findByRole("option", { name: "Semicolon (;)" }));

    await user.click(within(modal).getByTestId("import-date-format"));
    await user.click(await screen.findByRole("option", { name: "dd/MM/yyyy" }));

    await user.click(within(modal).getByRole("checkbox", { name: "First row is header" }));

    await user.click(within(modal).getByTestId("import-map-description"));
    await user.click(await screen.findByRole("option", { name: "#1 (Description)" }));

    await waitFor(
      () => {
        const matching = requestFields(requests, "/api/panel/import-preview").filter(
          ({ fields }) =>
            fields.separator === ";" &&
            fields.dateFormat === "dd/MM/yyyy" &&
            fields.hasHeader === "false" &&
            fields.mapDescription === "#0"
        );
        expect(matching.length).toBeGreaterThan(0);
        expect(matching.at(-1)?.fields.mapValue).toBe("Value");
        expect(matching.at(-1)?.fields.mapType).toBe("Type");
        expect(matching.at(-1)?.fields.mapDate).toBe("Date");
      },
      { timeout: 4000 }
    );

    expect(within(modal).getByTestId("import-separator")).toHaveTextContent("Semicolon (;)");
    expect(within(modal).getByTestId("import-date-format")).toHaveTextContent("dd/MM/yyyy");
    expect(within(modal).getByRole("checkbox", { name: "First row is header" })).not.toBeChecked();
    expect(within(modal).getByTestId("import-map-description")).toHaveTextContent("#1 (Description)");
  });

  it("paginates the preview and moves between pages", async () => {
    const user = userEvent.setup();
    const rows = Array.from({ length: 25 }, (_, index) => ({
      description: `Row ${index + 1}`,
      value: index + 1,
      itemType: "EXPENSE" as const,
      period: "2024-03",
      valid: true,
    }));
    const preview: ImportPreviewResponse = {
      headers: ["Description", "Value"],
      hasHeader: true,
      rows,
      periodGroups: { "2024-03": 25 },
      origin: "CSV",
    };
    renderModal({
      routes: [{ method: "POST", path: "/api/panel/import-preview", reply: json(preview) }],
    });
    const modal = await screen.findByTestId("import-items-modal");

    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile()
    );
    expect(await within(modal).findByText("Row 1", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(within(modal).getByText("Row 20")).toBeInTheDocument();
    expect(within(modal).queryByText("Row 21")).not.toBeInTheDocument();

    const pagination = within(modal).getByTestId("import-preview-pagination");
    expect(pagination).toHaveTextContent("1–20 of 25 rows");
    expect(pagination).toHaveTextContent("Page 1 of 2");
    expect(within(pagination).getByTestId("import-preview-prev")).toBeDisabled();
    expect(within(pagination).getByTestId("import-preview-next")).toBeEnabled();

    await user.click(within(pagination).getByTestId("import-preview-next"));
    expect(await within(modal).findByText("Row 21")).toBeInTheDocument();
    expect(within(modal).queryByText("Row 1")).not.toBeInTheDocument();
    expect(within(modal).getByText("Row 25")).toBeInTheDocument();
    expect(pagination).toHaveTextContent("21–25 of 25 rows");
    expect(pagination).toHaveTextContent("Page 2 of 2");
    expect(within(pagination).getByTestId("import-preview-next")).toBeDisabled();
    expect(within(pagination).getByTestId("import-preview-prev")).toBeEnabled();

    await user.click(within(pagination).getByTestId("import-preview-prev"));
    expect(await within(modal).findByText("Row 1")).toBeInTheDocument();
    expect(pagination).toHaveTextContent("1–20 of 25 rows");
  });

  it("disables import when the preview has no valid rows", async () => {
    const user = userEvent.setup();
    const preview: ImportPreviewResponse = {
      ...defaultPreview,
      rows: [
        {
          description: "Bad",
          value: null,
          itemType: "EXPENSE",
          date: null,
          period: "2024-03",
          valid: false,
          error: "Invalid value",
        },
      ],
      periodGroups: { "2024-03": 1 },
    };
    renderModal({
      routes: [{ method: "POST", path: "/api/panel/import-preview", reply: json(preview) }],
    });
    const modal = await screen.findByTestId("import-items-modal");

    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile()
    );
    expect(await within(modal).findByText("Bad", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(within(modal).getByText(/Preview/)).toHaveTextContent("0 / 1");
    expect(within(modal).getByRole("button", { name: "Import" })).toBeDisabled();
  });

  it("hides CSV options for OFX files and falls back to the active period on import", async () => {
    const user = userEvent.setup();
    const ofxPreview: ImportPreviewResponse = {
      headers: [],
      hasHeader: true,
      rows: [
        {
          description: "OFX Item",
          value: 50,
          itemType: "INCOME",
          date: "2024-03-10",
          period: "2024-03",
          valid: true,
        },
      ],
      periodGroups: { "2024-03": 1 },
      origin: "OFX",
    };
    const { requests, notifications, invalidateSpy, onImported } = renderModal({
      routes: [
        { method: "POST", path: "/api/panel/import-preview", reply: json(ofxPreview) },
        {
          method: "POST",
          path: "/api/panel/import-items",
          reply: json({ imported: 1, skipped: 0, errors: [], periods: [] }),
        },
      ],
    });
    const modal = await screen.findByTestId("import-items-modal");

    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile("statement.ofx", "OFXHEADER:100")
    );

    expect(within(modal).queryByTestId("import-separator")).not.toBeInTheDocument();
    expect(within(modal).queryByTestId("import-date-format")).not.toBeInTheDocument();
    expect(within(modal).queryByRole("checkbox", { name: "First row is header" })).not.toBeInTheDocument();
    expect(within(modal).queryByTestId("import-map-description")).not.toBeInTheDocument();

    expect(await within(modal).findByText("OFX Item", {}, { timeout: 3000 })).toBeInTheDocument();
    await user.click(within(modal).getByRole("button", { name: "Import" }));

    await waitFor(() =>
      expect(requestFields(requests, "/api/panel/import-items")).toHaveLength(1)
    );
    expect(requestFields(requests, "/api/panel/import-items")[0].fields["file.filename"]).toBe(
      "statement.ofx"
    );
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "1 items imported, 0 skipped." })
      )
    );
    expect(onImported).toHaveBeenCalledWith([]);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["control-panel-key", "2024-03"] });
  });

  it("shows the loading state, reports import failures and keeps the modal open", async () => {
    const user = userEvent.setup();
    const { requests, notifications, onClose } = renderModal({
      routes: [
        { method: "POST", path: "/api/panel/import-preview", reply: json(defaultPreview) },
        { method: "POST", path: "/api/panel/import-items", reply: json({ error: "bad" }, 500) },
      ],
    });
    const modal = await screen.findByTestId("import-items-modal");

    await user.upload(
      modal.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile()
    );
    expect(await within(modal).findByText("Coffee", {}, { timeout: 3000 })).toBeInTheDocument();

    await user.click(within(modal).getByRole("button", { name: "Import" }));

    await waitFor(() =>
      expect(requestFields(requests, "/api/panel/import-items")).toHaveLength(1)
    );
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "error", description: "Could not import items." })
      )
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(within(modal).getByRole("button", { name: "Import" })).toBeEnabled();
  });
});
