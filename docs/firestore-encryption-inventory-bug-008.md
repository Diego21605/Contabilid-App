# Inventario Firestore para BUG-008

## Alcance y límites

Inventario estático del código de `dev` en el commit `fd0c16d5fa9cdfe0961d152e17232847535c0dff` (16/12/2026). No se inspeccionó la base real, sus documentos, cantidades ni respaldos. Los nombres siguientes son rutas encontradas en el código, no una afirmación de que todas existan para cada usuario.

## Bases Firestore identificadas

El cliente React obtiene Firestore con el ID de base de datos nombrada `ai-studio-contabilidapp-566c2b3c-b5ae-43d2-b1ef-9b6672b6a14f`. Angular llama a `getFirestore()` sin especificar un ID, por lo que usa la base predeterminada. Ambos clientes apuntan al mismo proyecto Firebase, pero a bases Firestore distintas. Por tanto, las rutas iguales no implican documentos compartidos ni mezclas entre estos dos clientes. Esta comprobación es estática y no confirma qué otras aplicaciones o versiones acceden a cada base.

## Rutas encontradas

| Ruta bajo `usuarios/{uid}` | Uso observado | Notas de cifrado desde el código |
|---|---|---|
| `cuentas` | Cuentas, saldos y cuentas vinculadas a deudas | React cifra sus documentos en la base nombrada. Angular `FinanceService` lee con `collectionData` y crea/actualiza documentos sin cifrar en la base predeterminada. |
| `categorias` | Categorías personalizadas | React cifra sus documentos en la base nombrada. Angular lee y crea documentos directamente en claro en la base predeterminada. |
| `movimientos` | Ingresos, gastos, transferencias, aperturas, pagos y débitos | React y `src/application/*` escriben con `encryptDoc` en la base nombrada; Angular `FinanceService` crea movimientos en claro y lee documentos sin descifrar en la base predeterminada. No se infiere mezcla entre ambas bases. |
| `presupuestos` | Presupuestos | Rutas CRUD en React pasan por wrappers cifrados; requiere confirmar con muestras reales. |
| `metas` | Metas de ahorro | Rutas CRUD en React pasan por wrappers cifrados; requiere confirmar con muestras reales. |
| `deudas` | Deudas y préstamos | React y operaciones financieras usan `encryptDoc`/`decryptDoc`; Angular actualiza saldos de cuentas directamente. |
| `suscripciones` | Suscripciones | Rutas CRUD en React pasan por wrappers cifrados; requiere confirmar con muestras reales. |
| `debitos_automaticos` | Configuración de débitos | React/operaciones financieras cifran lecturas y escrituras. |
| `pagos_deuda` | Marcadores/idempotencia de pagos | El código financiero los cifra y descifra. |
| `ejecuciones_debito` | Marcadores de ejecución/idempotencia | El código financiero los cifra y descifra. |
| `historial_movimientos` | Auditoría de mutaciones y transferencias | El código de ciclo de vida escribe el evento con `encryptDoc`. |
| `configuracion/preferencias` | Preferencias de usuario | La ruta React usa el wrapper de Firestore; confirmar forma real y campos públicos en datos. |
| `configuracion/acceso` | Compatibilidad/provisión antigua | Reglas actuales bloquean escritura cliente a este documento; revisar si existen documentos legacy. |
| `seguridad/keyEnvelopeV2` | Envoltura de clave v2 y estado de preparación | Documento de seguridad separado; contiene envolturas y metadatos, no un documento financiero. |

También existe `access_control/{uid}` en la raíz, administrado fuera del cliente y usado por las reglas. No debe mezclarse con el inventario de datos financieros cifrados.

## Formatos observados

1. **Documentos actuales cifrados:** `encryptDoc` conserva en claro una lista de metadatos (fechas, IDs de cuenta/deuda, UID/owner y `isEncrypted`) y cifra el resto como `encryptedData` + `iv` AES-GCM. No hay un `schemaVersion` por documento para distinguir formalmente variantes.
2. **Documentos en claro:** `decryptDoc` devuelve sin cambios cualquier documento sin `isEncrypted`. El servicio Angular consultado lee estos documentos como si fueran objetos financieros normales y también escribe en claro en las tres colecciones indicadas.
3. **Legacy Base64:** el lector mantiene compatibilidad con `iv === 'fallback_iv'`; decodifica Base64 y parsea JSON. Eso no es cifrado. Las escrituras actuales de `encryptData` requieren Web Crypto y la clave válida, por lo que este marcador solo aparece en la ruta de lectura legacy.
4. **Clave legacy:** el login React deriva la clave de forma determinista desde el UID de Google. No se puede concluir desde el código qué documentos concretos se escribieron con cada mecanismo.

La clasificación por campos es heurística, no evidencia de integridad ni de que el descifrado vaya a funcionar. La migración debe identificar el formato por documento, no asumirlo por colección.

## Riesgo de escrituras en claro

`src/app/services/finance.ts` (Angular) opera directamente sobre `cuentas`, `categorias` y `movimientos` en la base predeterminada: sus consultas no pasan por `decryptDoc`; crea cuentas/categorías con `addDoc`, movimientos con `transaction.set`, y actualiza saldos como campos normales. React y las operaciones en `src/application` usan las funciones de cifrado en la base nombrada. El código inspeccionado no muestra que ambos clientes compartan documentos. Sí existe el riesgo de nuevas escrituras en claro dentro de la base predeterminada por Angular, y debe atenderse antes de usar esa base para datos que se espera mantener cifrados.

## Respaldo cifrado: preparación necesaria

No se generó un respaldo porque este trabajo no tiene acceso Admin a la base real, ni proyecto/bucket/retención aprobados. Antes de modificar datos:

- Identificar proyecto Firebase y bases Firestore, propietarios, regiones, volumen y política de retención.
- Detener o coordinar todas las escrituras de React, Angular y clientes antiguos para obtener un punto consistente.
- Crear exportación completa con privilegios Admin a un destino restringido, con cifrado gestionado por KMS y acceso separado del cliente.
- Registrar fecha, alcance, conteos por colección y hashes del artefacto; guardar manifiesto sin secretos ni contenido sensible.
- Restaurar el artefacto en un proyecto aislado y comprobar conteos y legibilidad antes de autorizar una migración.
- Conservar intacto el respaldo y los datos legacy hasta verificar todos los documentos migrados y un procedimiento de retorno.

No exportar claves, frases, códigos de recuperación ni documentos descifrados a logs o artefactos de CI.

## Pendientes para cerrar el inventario

- Ejecutar una lectura de solo lectura con Admin SDK sobre la base real: listar colecciones, conteos y distribución por formato (`isEncrypted`, `iv=fallback_iv`, campos en claro); no volcar valores sensibles.
- Muestrear descifrado en un entorno aislado con la clave legacy autorizada y conciliar documentos ilegibles, incompletos o mixtos.
- Confirmar todos los escritores activos, incluidas versiones desplegadas de Angular y clientes abiertos.
- Acordar y probar el procedimiento de exportación/restauración antes de marcar preparado el respaldo cifrado.
