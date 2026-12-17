# Modelo financiero y reglas de consistencia

## Entidades principales

| Colección | Uso |
|---|---|
| `cuentas` | Saldos de cuentas disponibles y de tarjetas/préstamos representados en la aplicación. |
| `deudas` | Saldo y datos de la deuda vinculada a una cuenta cuando corresponde. |
| `movimientos` | Ingresos, egresos y otros registros que explican cambios de saldo. |
| `pagos_deuda` | Metadatos que enlazan los movimientos de un pago de deuda. |
| `historial_movimientos` | Auditoría de anulaciones y eliminaciones de movimientos. |
| `metas` | Objetivo de ahorro, acumulado y registro de aportes. |

Los documentos financieros se guardan bajo `usuarios/{uid}/...` y se cifran en el cliente. La autorización depende además del documento administrativo `access_control/{uid}`; véase [control de acceso](access-control.md).

## Saldos, pasivos y patrimonio

El resumen patrimonial separa activos y pasivos:

- El saldo positivo de una cuenta normal se cuenta como activo.
- El saldo negativo de una cuenta normal representa un sobregiro y se cuenta como pasivo.
- El saldo de tarjetas y préstamos conserva su clasificación propia como deuda.
- Cuando una cuenta y una entrada de la colección `deudas` representan la misma obligación, se cuenta una sola vez.

El resumen usa `AccountData` y `DebtData` para tipar los campos de cuenta y deuda. Los alias históricos de saldo de deuda siguen disponibles. Las validaciones de creación rechazan valores no finitos y la escritura de nuevas cuentas comprueba los campos financieros numéricos antes de persistir.

La regresión BUG-017 valida, por ejemplo, que una cuenta con saldo -200.000 reste 200.000 al patrimonio neto.

## Archivado de cuentas y deudas

Las cuentas se archivan con saldo cero. Las deudas vinculadas se archivan y restauran en la misma transacción. El historial y sus identificadores se conservan para consultas y reportes.

Antes de archivar, pausa los débitos automáticos activos asociados. Las operaciones financieras comprueban el estado de la cuenta al escribir; para operar sobre una cuenta archivada se debe restaurar primero. Las vinculaciones inconsistentes requieren conciliación manual.

## Movimientos y operaciones vinculadas

Los servicios de aplicación coordinan la escritura de movimientos con el cambio de saldo de la cuenta. Las operaciones con varias entidades deben ser atómicas:

- Las transferencias vinculan sus movimientos de salida y entrada mediante un identificador común.
- Los pagos vinculan el egreso de la cuenta de origen con el abono a la deuda.
- La anulación o eliminación debe revertir el impacto registrado y guardar historial en la misma operación.
- Las aperturas de cuentas no se tratan como movimientos ordinarios anulables.

No actualices un saldo directamente desde un componente de interfaz. Usa los servicios de aplicación para conservar las transacciones y el historial.

## Limitaciones conocidas

Estas limitaciones siguen abiertas en las tarjetas del proyecto y no deben confundirse con comportamiento implementado:

- **BUG-015:** los aportes actualizan el acumulado e historial de una meta, pero aún no reservan ni transfieren fondos de una cuenta. Está pendiente decidir el modelo.
- **BUG-016:** la generación de movimientos recurrentes necesita frecuencias semanales/quincenales correctas e idempotencia por instancia.
- **TECH-002:** React/Vite es el punto de entrada actual, pero queda decidir si se eliminan las dependencias Angular.
- **TECH-003:** el motor financiero está centralizado; queda una revisión manual de las rutas de interfaz.

Revisa las tarjetas de Trello antes de diseñar cambios sobre estos comportamientos.
