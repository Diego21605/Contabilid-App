# ADR propuesto — Gestión de claves v2 (BUG-008)

Estado: fundamento implementado; decisión de experiencia de usuario y migración pendientes. No activar en producción.

## Diseño
Google autentica la identidad, no proporciona un secreto reutilizable de cifrado. El dispositivo genera una clave AES-256-GCM aleatoria y la protege con una clave de envoltura derivada de una frase de cifrado independiente mediante PBKDF2-SHA256 (600.000 iteraciones, sal aleatoria de 16 bytes). AES-GCM usa IV aleatorio y datos asociados con versión y UID. El sobre contiene parámetros públicos y clave envuelta; nunca se guarda la frase o clave sin envolver. La clave de datos activa no es exportable. El cambio de frase vuelve a envolver la misma clave; no equivale a rotar la clave de datos.

## Pendientes antes de activar
- Aprobar una experiencia Google + frase de cifrado, explicar que sin frase o recuperación independiente se puede perder acceso. No prometer recuperación automática; diseñar y probar una estrategia de recuperación segura antes de activar. No almacenar frases ni claves exportadas en localStorage/sessionStorage.
- Inventariar todas las colecciones y versiones de cifrado; conciliar documentos legacy mixtos y respaldar de forma protegida.
- Crear protocolo de migración con estado persistido (preparación, migración, verificación, finalización), identificador de clave por documento, lectores compatibles v1/v2, escrituras controladas y exclusión de clientes anteriores durante la migración. Guardar el sobre antes de modificar registros. Usar lotes transaccionales reanudables; comprobar el contenido descifrado antes y después. No destruir el acceso legacy hasta verificar el inventario completo.
- Proteger el sobre contra sustitución accidental, controlar cambios de frase mediante compare-and-set y diseñar rotación real de la clave de datos. Un sobre antiguo retenido junto con la frase antigua puede seguir permitiendo acceso a la misma clave; reenvolver no revoca copias antiguas.
- Probar nuevas sesiones/dispositivos, contraseña incorrecta, pérdida de sesión, migración interrumpida, concurrencia, restauración y regresión financiera. Evaluar costes de KDF en dispositivos móviles y revisión criptográfica.
- Solo después, reemplazar deriveKeyFromGoogleUid en el flujo activo. La implementación legacy permanece sin cambios en este incremento; la vulnerabilidad no se considera cerrada.

El módulo nuevo no escribe en Firestore ni cambia el inicio de sesión. No se modifica ninguna cuenta ni dato real.
