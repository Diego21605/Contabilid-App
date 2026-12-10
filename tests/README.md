# Pruebas financieras

Node 22, Java 21 y Firebase CLI son requisitos. Instalar dependencias con `npm ci` y Firebase CLI con `npm install -g firebase-tools@14.27.0`. No se requiere una cuenta Firebase real para estas pruebas.

- `npm test`: pruebas unitarias de dominio.
- `npm run test:emulator`: levanta Auth y Firestore locales bajo el proyecto ficticio demo-contabilid-app, ejecuta pruebas de integración y detiene emuladores.
- `npm run test:integration`: ejecutar solo con ambos emuladores levantados.
- `npm run lint` y `npm run build`: verificaciones adicionales.

Los casos incluyen persistencia cifrada, conservación de saldo, concurrencia, rechazo sin efectos parciales, idempotencia del identificador y deuda vinculada. Se requiere verificar aún fallo forzado durante commit, reintento manual desde interfaz y demás operaciones financieras. Nunca apuntar las pruebas a producción.

## BUG-002 / BUG-006 — ciclo de vida de movimientos

Las pruebas cubren eliminación de ingresos/egresos cifrados, anulación y reactivación idempotentes (también concurrentes), eliminación de anulados sin doble reversión, transferencias de dos movimientos como unidad, deuda vinculada, historial cifrado y rechazo sin cambios parciales. El registro ordinario persiste el impacto exacto en centavos; el historial se escribe en `usuarios/{uid}/historial_movimientos` dentro de la misma transacción.

Los movimientos históricos de deuda sin impacto verificable, transferencias sin pareja verificable, pagos sin cuenta y anulaciones antiguas cuya reversión no se puede demostrar requieren conciliación explícita. No se deben corregir mediante estimaciones ni contra datos reales. BUG-003/004/005 y la comprobación manual de la interfaz permanecen fuera del alcance de esta corrección.
