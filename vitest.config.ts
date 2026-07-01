import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Unit tests only (domain logic: calcUnitCogs, ServiceDay resolution, snapshot).
// Playwright e2e is separate (npm run test:e2e).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
