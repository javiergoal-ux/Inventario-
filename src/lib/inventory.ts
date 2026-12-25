import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/db";
import { locations, movements, products, stock, users } from "@/db/schema";
import { AppError, pgCode, UNIQUE_VIOLATION } from "./errors";

const MAX = 1_000_000;
const locationId = z.coerce.number({ error: "Elige la ubicación." }).int().positive("Elige la ubicación.");
const base = {
  productId: z.coerce.number({ error: "Elige el producto." }).int().positive("Elige el producto."),
  quantity: z.coerce
    .number({ error: "La cantidad no es válida." })
    .int("La cantidad debe ser un número entero.")
    .positive("La cantidad debe ser mayor que cero.")
    .max(MAX, "La cantidad es demasiado grande."),
  note: z.string().trim().max(500).optional().transform((value) => value || null),
};

const movementInput = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("entrada"), toLocationId: locationId, ...base }),
    z.object({ type: z.literal("salida"), fromLocationId: locationId, ...base }),
    z.object({ type: z.literal("traslado"), fromLocationId: locationId, toLocationId: locationId, ...base }),
  ])
  .refine((m) => m.type !== "traslado" || m.fromLocationId !== m.toLocationId, {
    message: "El origen y el destino deben ser distintos.",
  });

/** Registra el movimiento y ajusta las existencias en una sola transacción. */
export async function registerMovement(userId: number, input: unknown): Promise<void> {
  const movement = movementInput.parse(input);
  const { productId, quantity } = movement;

  await db.transaction(async (tx) => {
    // Bloquear el producto pone en fila sus movimientos y evita interbloqueos entre traslados cruzados.
    const [product] = await tx
      .select({ archived: products.archived })
      .from(products)
      .where(eq(products.id, productId))
      .for("update");
    if (!product) throw new AppError("El producto no existe.");
    if (product.archived) throw new AppError("El producto está archivado.");

    // Con las ubicaciones bloqueadas, nadie puede archivarlas mientras se guarda el movimiento.
    const placeIds = [
      ...(movement.type !== "entrada" ? [movement.fromLocationId] : []),
      ...(movement.type !== "salida" ? [movement.toLocationId] : []),
    ];
    const places = await tx
      .select({ archived: locations.archived })
      .from(locations)
      .where(inArray(locations.id, placeIds))
      .for("share");
    if (places.length < placeIds.length) throw new AppError("La ubicación no existe.");
    if (places.some((place) => place.archived)) throw new AppError("La ubicación está archivada.");

    if (movement.type !== "entrada") {
      const updated = await tx
        .update(stock)
        .set({ quantity: sql`${stock.quantity} - ${quantity}` })
        .where(
          and(
            eq(stock.productId, productId),
            eq(stock.locationId, movement.fromLocationId),
            gte(stock.quantity, quantity),
          ),
        )
        .returning({ quantity: stock.quantity });
      if (updated.length === 0) throw new AppError("No hay existencias suficientes en la ubicación de origen.");
    }
    if (movement.type !== "salida") {
      await tx
        .insert(stock)
        .values({ productId, locationId: movement.toLocationId, quantity })
        .onConflictDoUpdate({
          target: [stock.productId, stock.locationId],
          set: { quantity: sql`${stock.quantity} + ${quantity}` },
        });
    }
    await tx.insert(movements).values({ ...movement, userId });
  });
}

const productInput = z.object({
  sku: z.string().trim().toUpperCase().min(1, "Falta la referencia.").max(50),
  name: z.string().trim().min(1, "Falta el nombre.").max(200),
  unit: z.string().trim().min(1, "Falta la unidad.").max(20),
  minStock: z.coerce.number({ error: "El mínimo no es válido." }).int().min(0, "El mínimo no puede ser negativo.").max(MAX),
});

const locationInput = z.object({
  code: z.string().trim().toUpperCase().min(1, "Falta el código.").max(50),
  name: z.string().trim().min(1, "Falta el nombre.").max(200),
});

async function orDuplicate<T>(write: PromiseLike<T>, message: string): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION) throw new AppError(message);
    throw error;
  }
}

const DUPLICATE_PRODUCT = "Ya existe un producto con esa referencia. Puede estar archivado.";
const DUPLICATE_LOCATION = "Ya existe una ubicación con ese código. Puede estar archivada.";
const rowId = z.coerce.number().int().positive().max(2 ** 31 - 1);

export async function createProduct(input: unknown) {
  await orDuplicate(db.insert(products).values(productInput.parse(input)), DUPLICATE_PRODUCT);
}

export async function createLocation(input: unknown) {
  await orDuplicate(db.insert(locations).values(locationInput.parse(input)), DUPLICATE_LOCATION);
}

export async function updateProduct(id: unknown, input: unknown) {
  const { rowCount } = await orDuplicate(
    db.update(products).set(productInput.parse(input)).where(eq(products.id, rowId.parse(id))),
    DUPLICATE_PRODUCT,
  );
  if (!rowCount) throw new AppError("El producto no existe.");
}

export async function updateLocation(id: unknown, input: unknown) {
  const { rowCount } = await orDuplicate(
    db.update(locations).set(locationInput.parse(input)).where(eq(locations.id, rowId.parse(id))),
    DUPLICATE_LOCATION,
  );
  if (!rowCount) throw new AppError("La ubicación no existe.");
}

/** Solo se archiva lo que no tiene existencias, para que nunca haya mercancía oculta. */
export async function setProductArchived(id: unknown, archived: boolean) {
  const productId = rowId.parse(id);
  await db.transaction(async (tx) => {
    const [product] = await tx.select({ id: products.id }).from(products).where(eq(products.id, productId)).for("update");
    if (!product) throw new AppError("El producto no existe.");
    if (archived && (await tx.$count(stock, and(eq(stock.productId, productId), gte(stock.quantity, 1))))) {
      throw new AppError("No se puede archivar: todavía tiene existencias.");
    }
    await tx.update(products).set({ archived }).where(eq(products.id, productId));
  });
}

export async function setLocationArchived(id: unknown, archived: boolean) {
  const placeId = rowId.parse(id);
  await db.transaction(async (tx) => {
    const [place] = await tx.select({ id: locations.id }).from(locations).where(eq(locations.id, placeId)).for("update");
    if (!place) throw new AppError("La ubicación no existe.");
    if (archived && (await tx.$count(stock, and(eq(stock.locationId, placeId), gte(stock.quantity, 1))))) {
      throw new AppError("No se puede archivar: todavía tiene existencias.");
    }
    await tx.update(locations).set({ archived }).where(eq(locations.id, placeId));
  });
}

/** Devuelven `undefined` si el id de la dirección no es válido o no existe. */
export async function findProduct(id: string) {
  const parsed = rowId.safeParse(id);
  if (!parsed.success) return undefined;
  return db.query.products.findFirst({ where: eq(products.id, parsed.data) });
}

export async function findLocation(id: string) {
  const parsed = rowId.safeParse(id);
  if (!parsed.success) return undefined;
  return db.query.locations.findFirst({ where: eq(locations.id, parsed.data) });
}

export const listProducts = (archived = false) =>
  db.select().from(products).where(eq(products.archived, archived)).orderBy(products.name);
export const listLocations = (archived = false) =>
  db.select().from(locations).where(eq(locations.archived, archived)).orderBy(locations.code);

/** Existencias por producto sin archivar, con el total y el desglose por ubicación. */
export async function stockSummary() {
  const [items, rows] = await Promise.all([
    listProducts(),
    db
      .select({ productId: stock.productId, code: locations.code, quantity: stock.quantity })
      .from(stock)
      .innerJoin(locations, eq(locations.id, stock.locationId))
      .where(gte(stock.quantity, 1))
      .orderBy(locations.code),
  ]);
  const byProduct = Map.groupBy(rows, (row) => row.productId);
  return items.map((product) => {
    const places = byProduct.get(product.id) ?? [];
    const total = places.reduce((sum, place) => sum + place.quantity, 0);
    return { ...product, places, total, low: total < product.minStock };
  });
}

export function recentMovements(limit = 50) {
  const origin = alias(locations, "origin");
  const target = alias(locations, "target");
  return db
    .select({
      id: movements.id,
      type: movements.type,
      quantity: movements.quantity,
      note: movements.note,
      createdAt: movements.createdAt,
      product: products.name,
      unit: products.unit,
      from: origin.code,
      to: target.code,
      user: users.name,
    })
    .from(movements)
    .innerJoin(products, eq(products.id, movements.productId))
    .innerJoin(users, eq(users.id, movements.userId))
    .leftJoin(origin, eq(origin.id, movements.fromLocationId))
    .leftJoin(target, eq(target.id, movements.toLocationId))
    .orderBy(desc(movements.id))
    .limit(limit);
}
