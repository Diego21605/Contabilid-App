# Autorización de usuarios (BUG-010)

La colección `access_control/{uid}` es el registro administrativo independiente. El cliente solo puede consultar su propio documento. Los permisos financieros requieren `active: true` y `authorized: true`; si falta el documento o un campo es inválido, se deniega el acceso.

## Bloqueo de despliegue: aprovisionar antes de publicar

1. Confirmar el proyecto y **el ID de la base de datos** utilizado por src/firebase.ts (la aplicación puede usar una base nombrada, no la default).
2. Inventariar cuentas de Firebase Auth y revisar manualmente las autorizaciones/suspensiones existentes. No copiar sin verificar los roles o flags de `usuarios/{uid}/configuracion/acceso`: eran modificables por el cliente.
3. Con una identidad IAM administrativa de confianza, crear en esa misma base `access_control/{uid}` con campos booleanos active y authorized para cada usuario aprobado. No almacenar secretos. El rol es informativo: no concede privilegios en estas reglas.
4. Probar usuarios aprobados, suspendidos y no aprovisionados en un entorno de desarrollo; ejecutar `npm run test:emulator`.
5. Coordinar despliegue del frontend y reglas en la base correcta, después de comprobar todos los usuarios autorizados. No publicar antes del aprovisionamiento. El emulador usa la base default; no usarlo como evidencia de despliegue de la base nombrada.
6. Para altas/suspensiones posteriores, modificar el registro mediante Firebase Console/IAM o Admin SDK en un entorno de servidor. No permitir autoaprovisionamiento desde el frontend.

El flujo anterior de acceso por dominio de correo se sustituye por aprobación explícita. Requiere confirmar la política de altas antes de lanzamiento comercial. La suspensión impide nuevas operaciones en el servidor; no borra datos que el dispositivo hubiera descargado con anterioridad. No desplegar ni migrar usuarios desde este PR. Los datos financieros existentes no cambian.
