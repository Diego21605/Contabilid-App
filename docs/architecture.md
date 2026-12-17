# Arquitectura actual

## Vista general

El flujo activo de la aplicación es una SPA de React 19 con TypeScript y Vite. La vista principal aún está concentrada en `src/App.tsx`; la modularización está en curso y se sigue en TECH-001.

```text
Interfaz React
  -> servicios de aplicación
  -> reglas de dominio y validaciones
  -> Firebase Authentication / Cloud Firestore
```

No se deben agregar reglas financieras directamente en componentes cuando ya existe un servicio de aplicación o una regla de dominio que pueda reutilizarse.

## Módulos del código

- `src/application/`: operaciones que coordinan la persistencia, las transacciones y las entidades relacionadas. Por ejemplo, `movementLifecycle.ts` conserva el impacto del movimiento junto con la cuenta y la deuda vinculada.
- `src/domain/`: reglas deterministas y funciones que pueden probarse sin Firebase ni la interfaz. Ejemplos: ciclo de vida de movimientos y clasificación de actividad financiera.
- `src/utils/financialDomain.ts`: métricas de tarjetas y préstamos, validaciones y resumen patrimonial.
- `src/security.ts`: cifrado/descifrado de documentos en el cliente.
- `src/firebase.ts`: inicialización de Firebase Authentication y Firestore.
- `firestore.rules`: control de acceso a las rutas de Firestore.
- `tests/`: pruebas unitarias y pruebas de integración con emuladores.

React 19, TypeScript y Vite conforman el único frontend. `index.html` carga `src/main.tsx`, y `vite.config.ts` registra el plugin de React. El scaffold Angular no tenía punto de entrada ni referencias desde la aplicación activa; TECH-002 lo retiró junto con sus dependencias y el código de ejemplo que no se usaba.

## Firebase y acceso

La configuración cliente se importa desde `firebase-applet-config.json`. `src/firebase.ts` usa su `firestoreDatabaseId`, por lo que el nombre de la base debe coincidir con el entorno.

Los datos financieros de cada usuario se organizan bajo rutas como `usuarios/{uid}/{colección}/{documento}`. Las reglas también permiten algunas rutas legacy bajo `users`. Para leer o escribir datos financieros, el usuario autenticado debe tener `access_control/{uid}` con `active: true` y `authorized: true`. El cliente no puede crear ni cambiar esos flags; el aprovisionamiento requiere una identidad administrativa confiable.

La guía operativa está en [docs/access-control.md](access-control.md). No almacenes claves de Admin SDK ni credenciales de cuentas de servicio en el cliente, en Firebase client config, ni en Git.

## Cifrado y persistencia

El cliente cifra documentos financieros antes de guardarlos en Firestore. Las operaciones que afectan varias entidades deben validar y preparar los cambios antes de escribirlos, y usar transacciones cuando la consistencia entre movimientos, cuentas y deudas lo requiera. Los servicios de aplicación son el lugar para coordinar esos cambios; la UI no debe actualizar saldos por su cuenta.

## Construcción y CI

GitHub Actions ejecuta en pull requests y pushes a `dev`:

1. `npm ci`
2. Typecheck con `npm run lint`
3. Build con `npm run build`
4. Pruebas unitarias con `npm test`
5. Integración Auth/Firestore con Firebase Emulator

El workflow tiene permiso de lectura del repositorio y no realiza despliegues. `package-lock.json` es el lockfile del gestor usado por el proyecto; no se mantiene un segundo lockfile. La existencia de checks no garantiza que GitHub los exija antes de fusionar; eso depende de la configuración de protección de la rama.
