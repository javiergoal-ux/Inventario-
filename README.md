# Inventario

Aplicación web para controlar un almacén: productos, ubicaciones, entradas, salidas, traslados y avisos de stock bajo.

Next.js, TypeScript, PostgreSQL y Drizzle.

## Puesta en marcha

Requiere Node 22 o posterior y PostgreSQL.

```bash
npm ci
npm run db:local   # Debian/Ubuntu: arranca PostgreSQL, crea las bases y aplica las migraciones
ADMIN_EMAIL=tu@correo ADMIN_PASSWORD='al menos 12 caracteres' npm run crear-admin
npm run dev        # http://localhost:3000
```

En otros sistemas, copia `.env.example` a `.env`, ajusta `DATABASE_URL` y ejecuta `npm run db:migrate`.

## Roles

| Rol | Ver existencias | Registrar movimientos | Productos y ubicaciones | Usuarios |
|---|---|---|---|---|
| operario | sí | sí | no | no |
| encargado | sí | sí | sí | no |
| admin | sí | sí | sí | sí |

## Desarrollo

- `npm test`: pruebas; vacían la base `inventario_test` (o la de `TEST_DATABASE_URL`)
- `npm run typecheck`, `npm run lint`, `npm run build`
- Tras cambiar `src/db/schema.ts`: `npm run db:generate` y `npm run db:migrate`
