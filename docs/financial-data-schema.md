# Financial data schema

The persisted finance model now uses one canonical property for fields that were duplicated only for language compatibility. Documents without `schemaVersion` remain readable as legacy data.

## Movements

| Canonical field | Meaning |
| --- | --- |
| `monto` | Positive amount in the account currency |
| `tipo` | `ingreso`, `egreso`, or `apertura` |
| `categoria` | Category label |
| `descripcion` | User facing description |
| `accountId` | Related account document ID |
| `reconciliationStatus` | `pendiente`, `conciliado`, or `anulado` |
| `fecha` | Financial/business date, when provided |
| `date` | Event timestamp when supplied by the flow; this is not an alias of `fecha` |
| `fechaCreacion` | Record creation timestamp used for ordering |
| `schemaVersion` | `2` for newly serialized documents |

New movement writes remove the compatibility aliases `amount`, `type`, `category`, `description`, `cuentaId`, and `estadoConciliacion`. Existing documents may retain these fields until updated. The UI adapter and domain readers continue to accept both forms and reject conflicting values for validated pairs.

Ordinary and recurring movements, transfers, debt payments, automatic debits, savings-goal contributions, account openings, and movement status transitions use the canonical serializer.

## Account and debt principal

`originalDebt` is the canonical principal field. The legacy alias `originalDebtAmount` is accepted on reads and removed on new account/debt writes. If both fields are present with different values, the serializer fails closed instead of choosing one.

`initialPaid` and `paidAmount` have different meanings: the initial value is a historical starting point, while the current paid amount changes as the loan is serviced. Both remain separate.

## Compatibility and migration

No bulk rewrite is performed. Existing encrypted documents and backups remain unchanged; legacy readers continue to support them. New writes use schema version 2. This avoids a destructive migration and allows an application rollback because the existing readers already accept the canonical fields.
