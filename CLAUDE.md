# Inventario

- Lee `README.md` para los comandos y los roles.
- En una sesión nueva, ejecuta `npm run db:local` antes de probar o arrancar la aplicación: PostgreSQL no arranca solo.
- Las existencias solo se cambian con `registerMovement` (`src/lib/inventory.ts`), para que cada cambio deje un movimiento.
- Toda acción de `src/app/actions.ts` debe comprobar permisos con `requirePermission`.
- Textos de la interfaz en español.
