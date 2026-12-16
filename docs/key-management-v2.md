# ADR — Gestión de claves v2 (BUG-008)

Estado: fundamento del sobre y recuperación independiente implementados; recuperación aprobada con frase de cifrado más código independiente. La experiencia de usuario, la migración y la activación siguen pendientes. No activar en producción.

## Diseño

Google autentica la identidad, no proporciona un secreto reutilizable de cifrado. El dispositivo genera una clave AES-256-GCM aleatoria no exportable. Se guarda un sobre de la clave envuelto con una frase de cifrado independiente mediante PBKDF2-SHA256 (600.000 iteraciones, sal aleatoria de 16 bytes). AES-GCM usa IV aleatorio y AAD ligado a versión, propósito y UID.

El sobre puede incluir una segunda envoltura para recuperación. El código de recuperación contiene 256 bits aleatorios, se representa como 43 caracteres base64url y envuelve la misma clave mediante HKDF-SHA256 con sal aleatoria y AAD ligado al UID. Firestore conserva solo la envoltura, nunca el código, la frase ni la clave sin envolver.

El código se entrega una sola vez al cliente para que la persona lo guarde fuera de la aplicación. Si se pierde la frase, el código permite recuperar la misma clave y establecer una frase nueva. Si se pierden ambos, los datos no se pueden recuperar. Cambiar la frase conserva la envoltura de recuperación; generar un código nuevo requiere la frase actual. Reenvolver no equivale a rotar la clave de datos ni revoca sobres antiguos.

El helper de recuperación aún no está conectado al login ni a una interfaz. El cliente debe mostrar el código una sola vez, pedir confirmación de que fue guardado y evitar persistirlo en Firestore, logs, localStorage o sessionStorage.

## Pendientes antes de activar

- Diseñar e implementar el flujo Google + frase: creación, desbloqueo, confirmación del código, cambio de frase y recuperación.
- Inventariar todas las colecciones y versiones de cifrado; conciliar documentos legacy mixtos y preparar un respaldo cifrado.
- Crear protocolo de migración con estado persistido (preparación, migración, verificación, finalización), identificador de clave por documento, lectores compatibles v1/v2, escrituras controladas y exclusión de clientes anteriores durante la migración. Guardar el sobre antes de modificar registros. Usar lotes transaccionales reanudables; comprobar el contenido descifrado antes y después. No destruir el acceso legacy hasta verificar el inventario completo.
- Proteger el sobre contra sustitución accidental, controlar cambios mediante compare-and-set y diseñar rotación real de la clave de datos.
- Probar nuevos dispositivos, frase/código incorrectos, pérdida de sesión, migración interrumpida, concurrencia, restauración y regresión financiera. Evaluar coste de KDF en móviles y obtener revisión criptográfica.
- Reemplazar deriveKeyFromGoogleUid en el flujo activo solo después de verificar la migración completa y el flujo de recuperación.

El módulo de recuperación no escribe en Firestore ni cambia el inicio de sesión. No se modifican cuentas ni datos reales.
