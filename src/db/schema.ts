import { sql } from "drizzle-orm";
import {
  boolean, check, index, integer, pgEnum, pgTable, primaryKey, text, timestamp,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["admin", "encargado", "operario"]);
export const movementTypeEnum = pgEnum("movement_type", ["entrada", "salida", "traslado"]);

const id = () => integer("id").primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("operario"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  // Solo se guarda el hash: leer la tabla no permite suplantar una sesión.
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** Intentos de acceso recientes. La clave es `correo:…` (exista o no la cuenta) o `ip:…`. */
export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(1),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
});

export const locations = pgTable("locations", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
});

export const products = pgTable(
  "products",
  {
    id: id(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    unit: text("unit").notNull().default("ud"),
    minStock: integer("min_stock").notNull().default(0),
    archived: boolean("archived").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [check("products_min_stock_check", sql`${t.minStock} >= 0`)],
);

export const stock = pgTable(
  "stock",
  {
    productId: integer("product_id").notNull().references(() => products.id),
    locationId: integer("location_id").notNull().references(() => locations.id),
    quantity: integer("quantity").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.locationId] }),
    check("stock_quantity_check", sql`${t.quantity} >= 0`),
  ],
);

export const movements = pgTable(
  "movements",
  {
    id: id(),
    type: movementTypeEnum("type").notNull(),
    productId: integer("product_id").notNull().references(() => products.id),
    fromLocationId: integer("from_location_id").references(() => locations.id),
    toLocationId: integer("to_location_id").references(() => locations.id),
    quantity: integer("quantity").notNull(),
    note: text("note"),
    userId: integer("user_id").notNull().references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("movements_created_at_idx").on(t.createdAt),
    check("movements_quantity_check", sql`${t.quantity} > 0`),
    check(
      "movements_locations_check",
      sql`(${t.type} = 'entrada' and ${t.fromLocationId} is null and ${t.toLocationId} is not null)
        or (${t.type} = 'salida' and ${t.fromLocationId} is not null and ${t.toLocationId} is null)
        or (${t.type} = 'traslado' and ${t.fromLocationId} is not null and ${t.toLocationId} is not null and ${t.fromLocationId} <> ${t.toLocationId})`,
    ),
  ],
);

export type Role = (typeof roleEnum.enumValues)[number];
export type User = typeof users.$inferSelect;
