import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

const NativeRequest = globalThis.Request;

/**
 * Node's `Request` rejects relative URLs, while the browser (and the app's
 * data provider via ky) resolves them against the current origin. The jsdom
 * environment keeps Node's implementation, so resolve relative URLs here.
 */
class RelativeRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const resolved =
      typeof input === "string" && input.startsWith("/")
        ? new URL(input, window.location.origin).toString()
        : input;
    super(resolved, init);
  }
}

vi.stubGlobal("Request", RelativeRequest);

const matchMediaMock = (query: string): MediaQueryList =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }) as unknown as MediaQueryList;

Object.defineProperty(window, "matchMedia", {
  writable: true,
  configurable: true,
  value: vi.fn(matchMediaMock),
});

class ResizeObserverMock implements ResizeObserver {
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    const contentRect = {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      bottom: 320,
      right: 800,
      width: 800,
      height: 320,
      toJSON: () => ({}),
    } as DOMRectReadOnly;

    this.callback(
      [
        {
          target,
          contentRect,
          borderBoxSize: [{ inlineSize: 800, blockSize: 320 }],
          contentBoxSize: [{ inlineSize: 800, blockSize: 320 }],
          devicePixelContentBoxSize: [{ inlineSize: 800, blockSize: 320 }],
        } as unknown as ResizeObserverEntry,
      ],
      this
    );
  }

  unobserve() {}

  disconnect() {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock);

if (!("PointerEvent" in window)) {
  vi.stubGlobal(
    "PointerEvent",
    class PointerEvent extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, params: PointerEventInit = {}) {
        super(type, params);
        this.pointerId = params.pointerId ?? 1;
        this.pointerType = params.pointerType ?? "mouse";
      }
    }
  );
}

// Radix primitives rely on pointer capture and scrolling APIs missing from jsdom.
Element.prototype.scrollIntoView = vi.fn();
if (!Element.prototype.scrollTo) Element.prototype.scrollTo = vi.fn();
Element.prototype.hasPointerCapture = vi.fn(() => false);
Element.prototype.setPointerCapture = vi.fn();
Element.prototype.releasePointerCapture = vi.fn();
window.HTMLElement.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = "";
  vi.unstubAllGlobals();
  // Keep the relative Request shim and browser polyfills after unstubbing globals.
  vi.stubGlobal("Request", RelativeRequest);
  vi.stubGlobal("ResizeObserver", ResizeObserverMock);
  vi.stubGlobal("matchMedia", window.matchMedia);
  if (!("PointerEvent" in window)) {
    vi.stubGlobal(
      "PointerEvent",
      class PointerEvent extends MouseEvent {
        pointerId: number;
        pointerType: string;
        constructor(type: string, params: PointerEventInit = {}) {
          super(type, params);
          this.pointerId = params.pointerId ?? 1;
          this.pointerType = params.pointerType ?? "mouse";
        }
      }
    );
  }
});
