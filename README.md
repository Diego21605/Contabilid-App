# Contabilid-App

Aplicación de finanzas personales para registrar movimientos y administrar cuentas, deudas, presupuestos, metas y débitos automáticos. El frontend activo está construido con React, TypeScript y Vite; usa Firebase Authentication y Cloud Firestore.

## Requisitos

- Node.js 22
- npm
- Java 21 para ejecutar Firebase Emulator

## Inicio local

1. Clona el repositorio y entra a la carpeta del proyecto.
2. Instala las dependencias bloqueadas:

   ```bash
   npm ci
   ```

3. Confirma que `firebase-applet-config.json` esté presente y apunte al proyecto y a la base de datos correctos. La aplicación usa `firestoreDatabaseId` al inicializar Firestore. El archivo contiene configuración de cliente; nunca guardes aquí claves de Admin SDK, cuentas de servicio ni otros secretos.
4. Inicia Vite:

   ```bash
   npm run dev
   ```

   Vite escucha en el puerto 3000.

La aplicación requiere autenticación y un registro administrativo válido en `access_control/{uid}`. Consulta [la guía de control de acceso](docs/access-control.md) antes de configurar un entorno compartido. No uses datos reales en pruebas locales.

## Validaciones

```bash
npm run lint
npm run build
npm test
npm run test:emulator
```

- `lint` ejecuta TypeScript sin emitir archivos.
- `build` genera la aplicación de producción en `dist/`.
- `test` ejecuta las pruebas unitarias de `tests/*.test.ts`.
- `test:emulator` ejecuta las pruebas de integración con Auth y Firestore Emulator. No conecta con Firebase real; necesita Java 21 y descarga Firebase CLI 14.27.0 con `npx`.

El workflow de GitHub Actions repite typecheck, build y pruebas unitarias en cada pull request y en pushes a `dev`, además de ejecutar las pruebas de emulador. No despliega la aplicación.

## Estructura principal

- `src/App.tsx`: interfaz principal activa.
- `src/application/`: operaciones transaccionales y servicios de aplicación.
- `src/domain/`: reglas de dominio sin interfaz.
- `src/utils/financialDomain.ts`: cálculos de cuentas, tarjetas, deudas y patrimonio.
- `src/security.ts`: cifrado y descifrado de datos del cliente.
- `firestore.rules`: autorización de acceso a datos.
- `tests/`: pruebas unitarias e integración con Firebase Emulator.

React 19, TypeScript y Vite son la única arquitectura de frontend. `index.html` inicia `src/main.tsx`; el scaffold y las dependencias sin uso de Angular se retiraron en TECH-002. npm y `package-lock.json` son la única fuente de instalación usada por el proyecto y su CI.

## Documentación

- [Arquitectura actual](docs/architecture.md)
- [Modelo financiero y reglas](docs/financial-model.md)
- [Contribución](CONTRIBUTING.md)
- [Control de acceso y aprovisionamiento](docs/access-control.md)
- [Seguimiento de actividades](https://trello.com/c/GpjUmfXU)

Las decisiones pendientes y limitaciones conocidas se documentan en los archivos anteriores y en las tarjetas vinculadas de Trello.
