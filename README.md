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

Los productos y las ubicaciones no se borran: se archivan desde **Editar** cuando no tienen existencias, y se pueden recuperar. Su historial se conserva.

## Acceso

- Tras 5 intentos fallidos con el mismo correo, el acceso a esa cuenta se bloquea hasta 15 minutos. También se bloquea una dirección IP tras 30 fallos, si `CLIENT_IP_HEADER` está definida.
- Cada persona cambia su contraseña pulsando su nombre en la cabecera. Un `admin` puede cambiar la de los demás en Usuarios, lo que también quita el bloqueo.
- Cambiar una contraseña cierra las demás sesiones de esa cuenta.

## Publicación gratuita en Render y Neon

[Render](https://render.com/docs/free) aloja la aplicación y [Neon](https://neon.com) la base de datos.

1. En Neon, crea un proyecto en **Fráncfort** y copia su dirección de conexión (empieza por `postgresql://`). Contiene la contraseña: no la compartas.
2. Abre [este enlace de Render](https://render.com/deploy?repo=https://github.com/javiergoal-ux/Inventario-) y rellena:
   - `DATABASE_URL`: la dirección de Neon.
   - `ADMIN_EMAIL` y `ADMIN_PASSWORD`: tu acceso como administrador, con una contraseña de al menos 12 caracteres.
3. Cuando termine el despliegue, entra en la dirección `onrender.com`. Cambia tu contraseña desde tu cuenta, borra `ADMIN_PASSWORD` en **Environment** y crea un segundo `admin`.

Al arrancar se aplican las migraciones. El primer administrador solo se crea si no hay ninguna cuenta.

**Límites:** la aplicación se duerme tras 15 minutos sin uso y tarda cerca de un minuto en despertar. Render no recomienda su plan gratuito para producción. Haz copias propias de los datos, por ejemplo con `pg_dump`.

**Para uso diario:** cambia `plan: free` por un plan de pago en `render.yaml`, para que no se duerma.

## Desarrollo

- `npm test`: pruebas; vacían la base `inventario_test` (o la de `TEST_DATABASE_URL`)
- `npm run typecheck`, `npm run lint`, `npm run build`
- Tras cambiar `src/db/schema.ts`: `npm run db:generate` y `npm run db:migrate`
