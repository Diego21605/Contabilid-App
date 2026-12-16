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

## BUG-003 / BUG-004 / BUG-005

- Aperturas: los movimientos nuevos usan `tipo=apertura` y `type=opening`. Al iniciar sesión se reclasifican solo aperturas con ID y saldo inicial verificables desde su cuenta; movimientos históricos sin vínculo verificable no se reescriben y el recálculo sigue siendo informativo. Aperturas y transferencias no afectan los agregados globales; los flujos por cuenta conservan las patas de transferencias.
- Validación: el registro ordinario, el ajuste de deuda/tarjeta, la transferencia y la creación de tarjeta validan saldo frente al cupo antes de guardar. Los rechazos no deben crear movimientos ni modificar cuenta o deuda vinculada.
- Recálculo: las cuentas nuevas tienen apertura cifrada explícita, referencia de movimiento de apertura y conteo de movimientos. La reconstrucción valida importes, estados e impacto en centavos; se solicita confirmación y se comprueba que la cuenta, deuda y movimientos no cambiaron desde la vista previa. Los ajustes manuales invalidan el historial reconstruible. Para cuentas anteriores con apertura histórica de activo reconocible solo se calcula una vista informativa; si no existe apertura/impacto verificable, se bloquea. Límite de 400 movimientos por conciliación interactiva; historias mayores requieren un procedimiento de conciliación dedicado.
- Pago de deuda: exige una cuenta de activo, capital e intereses no negativos, fondos suficientes y no exceder saldo pendiente. El recibo cifrado evita repetir la misma operación. Las dos piernas del abono (o una para solo intereses), saldo de origen, deuda vinculada e intereses se escriben juntos; anulación/reactivación/eliminación revierten la operación completa. No cambia los agregados de ingresos/gastos (BUG-014).
- Débitos: cada débito/período tiene recibo persistente único y se lee la configuración/saldo en la transacción; insuficiencia no cambia datos. Se usa calendario UTC coherente con el marcador de mes anterior; normalización de fecha contable pendiente de BUG-018. Ejecución manual conserva la opción de anticipar el débito del mes, días 29–31 se ajustan al último día. No implementa scheduler de servidor; conserva mecanismo de disparo existente.
- Pruebas de integración: tests/integration/financialOperations.test.ts. Solo emuladores locales, proyecto demo-contabilid-app; provisiona acceso de pruebas compatible con BUG-010. Los tests antiguos del PR #6 continúan validando regresiones.
