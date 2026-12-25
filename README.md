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

## Publicación en Render

`render.yaml` define la aplicación y la base de datos, ambas en Fráncfort.

1. En el [panel de Render](https://dashboard.render.com), elige **New > Blueprint**, conecta este repositorio y confirma. Revisa el precio antes de aceptar.
2. Cuando el despliegue termine, abre el servicio `inventario`, entra en **Shell** y crea el primer administrador (la contraseña no se ve al escribirla):

   ```bash
   read -rp "Correo: " ADMIN_EMAIL; read -rsp "Contraseña: " ADMIN_PASSWORD; export ADMIN_EMAIL ADMIN_PASSWORD
   npm run crear-admin
   ```

3. Entra en la dirección `onrender.com` del servicio y crea un segundo `admin` por si el primero pierde el acceso.

Cada cambio en `main` se publica solo: compila, aplica las migraciones y sustituye la versión anterior cuando `/salud` responde.

**Copias:** Render permite volver a un momento de los últimos 3 días (7 con el plan Pro). Las exportaciones manuales se borran a los 7 días: descárgalas si quieres conservarlas.

## Desarrollo

- `npm test`: pruebas; vacían la base `inventario_test` (o la de `TEST_DATABASE_URL`)
- `npm run typecheck`, `npm run lint`, `npm run build`
- Tras cambiar `src/db/schema.ts`: `npm run db:generate` y `npm run db:migrate`
