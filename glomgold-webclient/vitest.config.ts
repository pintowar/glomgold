import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react-router"],
  },
  test: {
    server: {
      deps: {
        inline: [
          "react-router",
          "@refinedev/react-router",
          "@refinedev/react-table",
          "@refinedev/react-hook-form",
        ],
      },
    },
    environment: "jsdom",
    environmentOptions: {
      jsdom: {
        url: "http://localhost:3000/",
      },
    },
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      reporter: ["text", "lcov", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/**/*.d.ts",
        "src/index.tsx",
        "src/vite-env.d.ts",
        "src/components/ui/**",
        "src/components/refine-ui/**",
        // The control panel is being remodelled in #20; its tests are deferred with it.
        "src/pages/panel/control/**",
        "src/components/panel/control/**",
      ],
      thresholds: {
        statements: 60,
        branches: 45,
        functions: 55,
        lines: 55,
      },
    },
  },
});
