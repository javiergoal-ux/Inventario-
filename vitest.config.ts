import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Las pruebas vacían las tablas: usan siempre una base de datos aparte.
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgres://inventario:inventario@localhost:5432/inventario_test",
    },
    fileParallelism: false,
  },
});
