# Pruebas financieras

Node 22, Java 21 y Firebase CLI son requisitos. Instalar dependencias con `npm ci` y Firebase CLI con `npm install -g firebase-tools@14.27.0`. No se requiere una cuenta Firebase real para estas pruebas.

- `npm test`: pruebas unitarias de dominio.
- `npm run test:emulator`: levanta Auth y Firestore locales bajo el proyecto ficticio demo-contabilid-app, ejecuta pruebas de integración y detiene emuladores.
- `npm run test:integration`: ejecutar solo con ambos emuladores levantados.
- `npm run lint` y `npm run build`: verificaciones adicionales.

Los casos incluyen persistencia cifrada, conservación de saldo, concurrencia, rechazo sin efectos parciales, idempotencia del identificador y deuda vinculada. Se requiere verificar aún fallo forzado durante commit, reintento manual desde interfaz y demás operaciones financieras. Nunca apuntar las pruebas a producción.
