import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { db, pool } from "@/db";
import { movements, sessions, users } from "@/db/schema";
import { createLocation, createProduct, listLocations, listProducts, registerMovement, stockSummary } from "@/lib/inventory";
import { can } from "@/lib/permissions";
import { authenticate, createUser, updateUser } from "@/lib/users";

const password = "una-clave-de-prueba";
let userId: number, productId: number, a: number, b: number;

beforeAll(() => migrate(db, { migrationsFolder: "drizzle" }));
afterAll(() => pool.end());

beforeEach(async () => {
  await db.execute(sql`truncate movements, stock, sessions, products, locations, users restart identity`);
  await createUser({ email: "Ana@Example.com", name: "Ana", password, role: "operario" });
  await createProduct({ sku: "tor-1", name: "Tornillo", unit: "ud", minStock: 5 });
  await createLocation({ code: "a", name: "Pasillo A" });
  await createLocation({ code: "b", name: "Pasillo B" });
  userId = (await db.select().from(users))[0].id;
  productId = (await listProducts())[0].id;
  [a, b] = (await listLocations()).map((l) => l.id);
});

const move = (data: object) => registerMovement(userId, { productId, ...data });
const places = async () => (await stockSummary())[0].places.map((p) => [p.code, p.quantity]);

test("entradas, salidas y traslados ajustan las existencias", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 10 });
  await move({ type: "traslado", fromLocationId: a, toLocationId: b, quantity: 4 });
  await move({ type: "salida", fromLocationId: b, quantity: 1 });
  expect(await places()).toEqual([["A", 6], ["B", 3]]);
  expect((await db.select().from(movements)).length).toBe(3);
});

test("no se puede sacar más de lo que hay, y no queda rastro del intento", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 2 });
  await expect(move({ type: "traslado", fromLocationId: a, toLocationId: b, quantity: 3 })).rejects.toThrow("suficientes");
  expect(await places()).toEqual([["A", 2]]);
  expect((await db.select().from(movements)).length).toBe(1);
});

test("rechaza cantidades y ubicaciones no válidas", async () => {
  for (const quantity of [0, -1, 1.5, "x"]) {
    await expect(move({ type: "entrada", toLocationId: a, quantity })).rejects.toThrow();
  }
  await expect(move({ type: "traslado", fromLocationId: a, toLocationId: a, quantity: 1 })).rejects.toThrow("distintos");
});

test("las salidas simultáneas no dejan existencias negativas", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 5 });
  const results = await Promise.allSettled(
    Array.from({ length: 10 }, () => move({ type: "salida", fromLocationId: a, quantity: 1 })),
  );
  expect(results.filter((r) => r.status === "fulfilled").length).toBe(5);
  expect(await places()).toEqual([]);
});

test("los traslados cruzados simultáneos no se bloquean", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 20 });
  await move({ type: "entrada", toLocationId: b, quantity: 20 });
  await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      move({ type: "traslado", fromLocationId: i % 2 ? a : b, toLocationId: i % 2 ? b : a, quantity: 1 }),
    ),
  );
  expect(await places()).toEqual([["A", 20], ["B", 20]]);
});

test("avisa del stock bajo", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 4 });
  expect((await stockSummary())[0].low).toBe(true);
  await move({ type: "entrada", toLocationId: a, quantity: 1 });
  expect((await stockSummary())[0].low).toBe(false);
});

test("no admite referencias ni correos repetidos", async () => {
  await expect(createProduct({ sku: "TOR-1", name: "Otro", unit: "ud", minStock: 0 })).rejects.toThrow("Ya existe");
  await expect(createUser({ email: "ana@example.com", name: "Otra", password, role: "admin" })).rejects.toThrow("Ya existe");
});

test("el acceso exige contraseña correcta y cuenta activa", async () => {
  expect((await authenticate("ana@example.com", password))?.id).toBe(userId);
  expect(await authenticate("ana@example.com", "incorrecta")).toBeNull();
  expect(await authenticate("nadie@example.com", password)).toBeNull();
  await db.insert(sessions).values({ tokenHash: "x", userId, expiresAt: new Date(Date.now() + 1e6) });
  await updateUser(0, userId, { role: "operario", active: false });
  expect(await authenticate("ana@example.com", password)).toBeNull();
  expect(await db.select().from(sessions).where(eq(sessions.userId, userId))).toEqual([]);
  await expect(updateUser(userId, userId, { role: "admin", active: true })).rejects.toThrow("propio rol");
});

test("cada rol tiene sus permisos", () => {
  expect([can("operario", "movimientos"), can("operario", "catalogo"), can("operario", "usuarios")]).toEqual([true, false, false]);
  expect([can("encargado", "catalogo"), can("encargado", "usuarios")]).toEqual([true, false]);
  expect(can("admin", "usuarios")).toBe(true);
});
