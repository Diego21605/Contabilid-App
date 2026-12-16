# Contribuir

## Preparar el entorno

Usa Node.js 22, npm y las instrucciones de [inicio local en el README](README.md). Para pruebas con Firebase Emulator también necesitas Java 21.

El repositorio configura `legacy-peer-deps=true` en `.npmrc` debido a la combinación actual de dependencias Angular 20 y ng2-charts 10. Mantén ese ajuste al ejecutar `npm ci`; retirar las dependencias Angular es una decisión separada que se registra en TECH-002.

## Antes de abrir un pull request

Ejecuta:

```bash
npm ci
npm run lint
npm run build
npm test
npm run test:emulator
```

El emulador usa el proyecto de demostración `demo-contabilid-app` y no debe conectarse a un proyecto Firebase real. Las pruebas no deben modificar datos reales.

## Cambios financieros y de persistencia

- Mantén los cálculos de dominio fuera de los componentes cuando puedan expresarse en `src/domain/` o `src/utils/`.
- Usa servicios de `src/application/` para coordinar transacciones en Firestore.
- Agrega pruebas de regresión para cualquier cambio en saldos, pagos, transferencias, anulaciones, recurrencias o cifrado.
- Si cambias reglas de Firestore, prueba usuarios autorizados, suspendidos y no aprovisionados en Firebase Emulator.
- No agregues fallbacks que escriban datos financieros en texto plano cuando falle el cifrado.

## Credenciales y datos

- No guardes claves de Admin SDK, archivos de cuentas de servicio, tokens ni contraseñas en Git.
- La configuración cliente de Firebase se usa en el navegador y debe apuntar al proyecto/base de datos correctos. No la confundas con una identidad administrativa.
- No uses datos financieros reales en pruebas automatizadas.
- El aprovisionamiento de `access_control/{uid}` se realiza con una identidad administrativa confiable; consulta [docs/access-control.md](docs/access-control.md).

## Pull requests

Abre el PR contra `dev`, describe el problema, los cambios y las pruebas ejecutadas. GitHub Actions valida typecheck, build, pruebas unitarias e integración con Firebase Emulator. El workflow tiene permisos de lectura y no despliega.

Los checks se muestran en el PR; para hacerlos obligatorios al fusionar, el repositorio debe tener configurados los status checks requeridos en la protección de la rama.
