# Migración de registros legacy

`src/application/legacyDataMigration.ts` ofrece dos operaciones por usuario:

- `scanLegacyDocuments(db, uid)` inventaría las colecciones conocidas y devuelve solo conteos por formato. No retorna IDs, campos ni valores.
- `migrateLegacyDocuments(db, uid, key, { maxDocuments })` convierte documentos fallback Base64 y texto plano a AES-GCM, verificando el descifrado antes de guardar.

La migración procesa cada documento en una transacción independiente. Los registros AES-GCM se omiten; los formatos mixtos o inválidos se dejan intactos y se contabilizan. Si se interrumpe, se puede volver a ejecutar: los ya migrados se detectan como AES-GCM y se omiten. `maxDocuments` permite limitar un lote.

Las colecciones cubiertas son movimientos, categorías, presupuestos, metas, deudas, cuentas, suscripciones, débitos automáticos, configuración y el historial de movimientos. Los valores sensibles permanecen en memoria durante la migración; no se registran en consola ni se exportan.

Para validar solo con Firebase Emulator y datos sintéticos:

```sh
firebase emulators:exec --only auth,firestore --project demo-contabilid-app "node --import tsx --test tests/integration/legacyDataMigration.test.ts"
```

La prueba cubre el inventario sin contenido sensible, conversión Base64 y plaintext, reanudación por lotes y conservación de un documento inválido. La migración debe iniciarse desde una sesión autenticada con la clave de cifrado válida del usuario; no debe ejecutarse contra un proyecto real como parte de las pruebas.
