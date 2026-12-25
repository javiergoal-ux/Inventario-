import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { db, pool } from "@/db";
import { loginAttempts, movements, sessions, users } from "@/db/schema";
import {
  createLocation, createProduct, findLocation, findProduct, listLocations, listProducts, recentMovements,
  registerMovement, setLocationArchived, setProductArchived, stockSummary, updateLocation, updateProduct,
} from "@/lib/inventory";
import { can } from "@/lib/permissions";
import { authenticate, changeOwnPassword, createUser, resetPassword, updateUser } from "@/lib/users";

const password = "una-clave-de-prueba";
let userId: number, productId: number, a: number, b: number;

beforeAll(() => migrate(db, { migrationsFolder: "drizzle" }));
afterAll(() => pool.end());

beforeEach(async () => {
  await db.execute(sql`truncate login_attempts, movements, stock, sessions, products, locations, users restart identity`);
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

test("edita productos y ubicaciones sin alterar las existencias", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 3 });
  await updateProduct(productId, { sku: "tor-2", name: "Tornillo largo", unit: "caja", minStock: 1 });
  await updateLocation(a, { code: "c", name: "Pasillo C" });
  const [item] = await stockSummary();
  expect(item).toMatchObject({ sku: "TOR-2", name: "Tornillo largo", unit: "caja", minStock: 1, total: 3, low: false });
  expect(await places()).toEqual([["C", 3]]);
});

test("al editar rechaza duplicados, datos no válidos e ids inexistentes", async () => {
  const product = { sku: "TOR-1", name: "Tornillo", unit: "ud", minStock: 5 };
  await createProduct({ ...product, sku: "TOR-9" });
  await updateProduct(productId, product); // conservar su propia referencia no es un duplicado
  await expect(updateProduct(productId, { ...product, sku: "tor-9" })).rejects.toThrow("Ya existe");
  await expect(updateProduct(productId, { ...product, minStock: -1 })).rejects.toThrow("negativo");
  await expect(updateLocation(a, { code: "B", name: "Otra" })).rejects.toThrow("Ya existe");
  await expect(updateProduct(9999, { ...product, sku: "X" })).rejects.toThrow("no existe");
  await expect(updateLocation(9999, { code: "X", name: "X" })).rejects.toThrow("no existe");
  expect((await findProduct(String(productId)))?.sku).toBe("TOR-1");
  for (const id of ["abc", "0", "9999", "99999999999"]) {
    expect(await findProduct(id)).toBeUndefined();
    expect(await findLocation(id)).toBeUndefined();
  }
});

test("archivar exige no tener existencias, oculta y conserva el historial", async () => {
  await move({ type: "entrada", toLocationId: a, quantity: 2 });
  await expect(setProductArchived(productId, true)).rejects.toThrow("existencias");
  await expect(setLocationArchived(a, true)).rejects.toThrow("existencias");
  await move({ type: "salida", fromLocationId: a, quantity: 2 });
  await setProductArchived(productId, true);
  expect(await stockSummary()).toEqual([]);
  expect((await listProducts(true)).map((p) => p.id)).toEqual([productId]);
  expect((await recentMovements()).length).toBe(2);
  await expect(move({ type: "entrada", toLocationId: a, quantity: 1 })).rejects.toThrow("producto está archivado");
  await setProductArchived(productId, false);
  await setLocationArchived(a, true);
  expect((await listLocations()).map((l) => l.id)).toEqual([b]);
  await expect(move({ type: "entrada", toLocationId: a, quantity: 1 })).rejects.toThrow("ubicación está archivada");
  await setLocationArchived(a, false);
  await move({ type: "entrada", toLocationId: a, quantity: 1 });
  await expect(setProductArchived(9999, true)).rejects.toThrow("no existe");
  await expect(move({ type: "entrada", toLocationId: 9999, quantity: 1 })).rejects.toThrow("ubicación no existe");
});

test("archivar a la vez que entra mercancía nunca deja existencias ocultas", async () => {
  for (let i = 0; i < 15; i++) {
    await Promise.allSettled([
      move({ type: "entrada", toLocationId: a, quantity: 1 }),
      i % 2 ? setProductArchived(productId, true) : setLocationArchived(a, true),
    ]);
    const hidden = await db.execute(sql`
      select 1 from stock s join products p on p.id = s.product_id join locations l on l.id = s.location_id
      where s.quantity > 0 and (p.archived or l.archived)`);
    expect(hidden.rows).toEqual([]);
    await setProductArchived(productId, false);
    await setLocationArchived(a, false);
    await db.execute(sql`truncate stock`);
  }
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

const email = "ana@example.com";
const fail = (address = email) => authenticate(address, "incorrecta");

test("bloquea tras 5 fallos, exista o no la cuenta, y se desbloquea al pasar el tiempo", async () => {
  for (const address of [email, "nadie@example.com"]) {
    for (let i = 0; i < 5; i++) expect(await fail(address)).toBeNull();
    await expect(fail(address)).rejects.toThrow("Demasiados intentos");
  }
  await expect(authenticate(" ANA@example.com", password)).rejects.toThrow("Demasiados intentos");
  await db.update(loginAttempts).set({ startedAt: sql`now() - interval '16 minutes'` });
  expect((await authenticate(email, password))?.id).toBe(userId);
});

test("los intentos simultáneos no se saltan el límite", async () => {
  const results = await Promise.allSettled(Array.from({ length: 12 }, () => fail()));
  expect(results.filter((r) => r.status === "fulfilled").length).toBe(5);
});

test("limita también por dirección IP, y acertar solo descuenta ese intento", async () => {
  const ip = "203.0.113.7";
  for (let i = 0; i < 29; i++) expect(await authenticate(`nadie${i}@example.com`, "x", ip)).toBeNull();
  expect(await authenticate(email, password, ip)).not.toBeNull();
  expect(await authenticate("otro@example.com", "x", ip)).toBeNull();
  await expect(authenticate(email, password, ip)).rejects.toThrow("Demasiados intentos");
  expect(await authenticate(email, password, "203.0.113.8")).not.toBeNull();
}, 30_000);

test("entrar bien pone el contador a cero", async () => {
  for (let i = 0; i < 4; i++) await fail();
  expect(await authenticate(email, password)).not.toBeNull();
  for (let i = 0; i < 5; i++) expect(await fail()).toBeNull();
});

const openSession = () =>
  db.insert(sessions).values({ tokenHash: "x", userId, expiresAt: new Date(Date.now() + 1e6) });
const next = "otra-clave-de-prueba";

test("cambiar la propia contraseña exige la actual y cierra las sesiones", async () => {
  await openSession();
  const change = (data: object) => changeOwnPassword(userId, { current: password, password: next, repeat: next, ...data });
  await expect(change({ repeat: "distinta" })).rejects.toThrow("no coinciden");
  await expect(change({ password: "corta", repeat: "corta" })).rejects.toThrow("12 caracteres");
  await expect(change({ current: "incorrecta" })).rejects.toThrow("actual no es correcta");
  expect((await db.select().from(sessions)).length).toBe(1);
  await change({});
  expect(await db.select().from(sessions)).toEqual([]);
  expect(await authenticate(email, password)).toBeNull();
  expect(await authenticate(email, next)).not.toBeNull();
});

test("adivinar la contraseña actual también tiene límite", async () => {
  const guess = () => changeOwnPassword(userId, { current: "incorrecta", password: next, repeat: next });
  for (let i = 0; i < 5; i++) await expect(guess()).rejects.toThrow("actual no es correcta");
  await expect(guess()).rejects.toThrow("Demasiados intentos");
});

test("un admin cambia la contraseña de otra cuenta y la desbloquea", async () => {
  await openSession();
  for (let i = 0; i < 6; i++) await fail().catch(() => {});
  await expect(resetPassword(userId, userId, next)).rejects.toThrow("desde tu cuenta");
  await expect(resetPassword(0, 9999, next)).rejects.toThrow("no existe");
  await resetPassword(0, userId, next);
  expect(await db.select().from(sessions)).toEqual([]);
  expect(await authenticate(email, next)).not.toBeNull();
});

test("cada rol tiene sus permisos", () => {
  expect([can("operario", "movimientos"), can("operario", "catalogo"), can("operario", "usuarios")]).toEqual([true, false, false]);
  expect([can("encargado", "catalogo"), can("encargado", "usuarios")]).toEqual([true, false]);
  expect(can("admin", "usuarios")).toBe(true);
});
