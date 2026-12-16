# ADR — Gestión de claves v2 (BUG-008)

Estado: sobre v2 y recuperación independiente implementados; la configuración inicial de frase y confirmación del código está disponible en Seguridad. El desbloqueo v2, la migración de datos y la activación siguen pendientes. No activar en producción.

## Diseño

Google autentica la identidad, no proporciona un secreto reutilizable de cifrado. El dispositivo genera una clave AES-256-GCM aleatoria no exportable. Se guarda un sobre de la clave envuelto con una frase de cifrado independiente mediante PBKDF2-SHA256 (600.000 iteraciones, sal aleatoria de 16 bytes). AES-GCM usa IV aleatorio y AAD ligado a versión, propósito y UID.

El sobre incluye una segunda envoltura para recuperación. El código contiene 256 bits aleatorios, se representa como 43 caracteres base64url y envuelve la misma clave mediante HKDF-SHA256 con sal aleatoria y AAD ligado al UID. Firestore conserva solo los parámetros públicos del sobre, la clave envuelta y el estado de preparación; nunca el código, la frase ni la clave sin envolver.

Si se pierde la frase, el código permitirá recuperar la misma clave y establecer una frase nueva cuando el flujo de desbloqueo esté integrado. Si se pierden ambos, la clave no se podrá recuperar. Cambiar la frase conserva la envoltura de recuperación; generar un código nuevo requiere la frase actual. Reenvolver no equivale a rotar la clave de datos ni revoca sobres antiguos.

## Preparación desde Seguridad

La pantalla de Seguridad permite crear la frase, generar un sobre v2 y mostrar el código una sola vez. El usuario confirma que lo guardó antes de finalizar la preparación; la casilla registra su confirmación, no comprueba que haya creado una copia externa. El código solo permanece en memoria de la interfaz y no se escribe en Firestore, logs, localStorage ni sessionStorage.

La interfaz guarda el sobre en `usuarios/{uid}/seguridad/keyEnvelopeV2` con estado `pending_confirmation`; tras la confirmación, el estado cambia a `ready`. Un identificador aleatorio y transacciones de Firestore evitan confirmar un sobre reemplazado por otra sesión. Si la ventana se cierra antes de confirmar, se puede reiniciar la preparación y generar un código nuevo.

La pantalla también permite comprobar el desbloqueo con la frase o el código contra el sobre confirmado. La clave recuperada se descarta al terminar; la verificación no la instala en el estado activo ni cifra o descifra registros financieros.

Este paso prepara una clave para la futura migración, pero no la activa. El login sigue usando el mecanismo actual; los documentos y datos financieros existentes no se reescriben ni cambian de clave.

## Pendientes antes de activar

- Integrar el desbloqueo con frase y recuperación por código en el flujo de Google, además del cambio de frase y rotación del código.
- Inventariar todas las colecciones y versiones de cifrado; conciliar documentos legacy mixtos y preparar un respaldo cifrado.
- Crear protocolo de migración con estado persistido (preparación, migración, verificación, finalización), identificador de clave por documento, lectores compatibles v1/v2, escrituras controladas y exclusión de clientes anteriores durante la migración. Usar lotes transaccionales reanudables y comprobar el contenido descifrado antes y después. No destruir el acceso legacy hasta verificar el inventario completo.
- Proteger los cambios del sobre con compare-and-set y diseñar rotación real de la clave de datos.
- Probar nuevos dispositivos, frase/código incorrectos, pérdida de sesión, migración interrumpida, concurrencia, restauración y regresión financiera. Evaluar coste de KDF en móviles y obtener revisión criptográfica.
- Reemplazar deriveKeyFromGoogleUid en el flujo activo solo después de verificar la migración completa y el flujo de recuperación.

La preparación escribe solamente el sobre envuelto y metadatos de estado. No cambia la clave activa, el login ni los registros financieros.
