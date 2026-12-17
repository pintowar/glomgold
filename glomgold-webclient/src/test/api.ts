import { vi } from "vitest";

export interface ApiReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface ApiRequestContext {
  request: Request;
  url: URL;
  method: string;
  body: unknown;
}

export type ApiReplyFn = (context: ApiRequestContext) => ApiReply | Response | Promise<ApiReply | Response>;

export interface ApiRoute {
  method?: string;
  /** Exact request pathname, or a pattern tested against it. */
  path: string | RegExp;
  reply: ApiReply | ApiReplyFn;
}

export const json = (body: unknown, status = 200, headers?: Record<string, string>): ApiReply => ({
  status,
  body,
  headers,
});

export const errorJson = (status: number, body: unknown = { error: "error" }): ApiReply => json(body, status);

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  500: "Internal Server Error",
};

const matchesRoute = (route: ApiRoute, method: string, url: URL) =>
  (!route.method || route.method.toUpperCase() === method) &&
  (route.path instanceof RegExp ? route.path.test(url.pathname) : url.pathname === route.path);

const readBody = async (request: Request): Promise<unknown> => {
  if (request.method === "GET" || request.method === "HEAD") return undefined;
  const text = await request.clone().text();
  if (!text) return undefined;
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
};

const buildResponse = (reply: ApiReply | Response): Response => {
  if (reply instanceof Response) return reply;
  const status = reply.status ?? 200;
  const headers = new Headers({ "Content-Type": "application/json", ...reply.headers });
  if (status === 204 || reply.body === undefined) {
    return new Response(null, { status, statusText: STATUS_TEXT[status] ?? "", headers });
  }
  const body = typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body);
  return new Response(body, { status, statusText: STATUS_TEXT[status] ?? "", headers });
};

/**
 * Stubs global `fetch` for `/api/**` calls. Unknown routes answer an empty
 * list for GET and `{}` for mutations, mirroring the e2e API mock helper.
 */
export const mockApi = (routes: ApiRoute[] = []) => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const body = await readBody(request);

    const route = routes.find((candidate) => matchesRoute(candidate, method, url));
    if (!route) {
      const fallback = method === "GET" ? [] : {};
      return buildResponse(json(fallback));
    }

    const reply = typeof route.reply === "function" ? await route.reply({ request, url, method, body }) : route.reply;
    return buildResponse(reply);
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};
