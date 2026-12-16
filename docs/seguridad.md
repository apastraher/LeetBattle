# Seguridad y cuentas

[Índice de documentación](README.md)

## Registro y sesiones

El alias admite entre 3 y 24 letras, números o guiones bajos; la contraseña, entre 8 y 128 caracteres. Alias y correo son únicos sin distinguir mayúsculas. No hay cuentas de demostración precargadas.

El registro guarda un hash scrypt con salt aleatoria, nunca la contraseña original. El acceso admite alias o correo y crea una sesión de servidor en `sesiones`, con cookie `HttpOnly` y `SameSite=Lax`. Por defecto, tanto el registro como el acceso usan una cookie de sesión del navegador, sin fecha de caducidad persistente. Al marcar «Mantener la sesión iniciada» en el acceso, la cookie dura siete días. La elección se conserva al completar dos pasos y al regenerar la sesión tras cambios de seguridad. Algunos navegadores pueden restaurar las cookies de sesión al recuperar ventanas: en equipos compartidos conviene cerrar sesión explícitamente. Cerrar sesión invalida el registro y borra la cookie. No se guardan credenciales de acceso en `localStorage`.

La API valida datos, origen y permisos. En desarrollo admite `localhost` y `127.0.0.1` en el puerto y protocolo de `APP_ORIGIN`; en producción exige el origen exacto. Las cookies de producción requieren HTTPS. Consulta [Instalación](instalacion.md).

Cambiar contraseña, cerrar otras sesiones y activar o desactivar dos pasos exige la contraseña actual y, cuando corresponde, un código de verificación o recuperación. Cada cambio de seguridad incrementa una versión que se comprueba en las rutas privadas y el socket: las otras sesiones dejan de funcionar y la sesión actual se regenera.

## Secreto persistente

Configura un `SESSION_SECRET` aleatorio y estable de al menos 32 caracteres **antes de activar dos pasos**. Se usa para las sesiones y para derivar la clave AES-256-GCM que cifra los secretos TOTP.

Consérvalo en los respaldos privados y no lo sustituyas con autenticadores activos: perderlo impide descifrar sus claves. Sin un secreto configurado se genera uno temporal en desarrollo y no se permite activar dos pasos. El paso inicial de una clave temporal a una persistente cierra las sesiones anteriores.

## Verificación en dos pasos

La autenticación usa códigos TOTP de seis dígitos, algoritmo SHA1 y periodos de 30 segundos, con un periodo de margen a cada lado. Los códigos consumidos no se pueden repetir.

Desde Perfil → Seguridad → Configurar dos pasos:

1. Verifica la contraseña actual.
2. Escanea el QR con la aplicación de autenticación o introduce la clave manual.
3. Introduce el código de seis dígitos para confirmar la activación.
4. Guarda los ocho códigos de recuperación que se muestran una sola vez.

El backend genera el QR localmente con `qrcode`, en PNG con margen blanco, a partir de una URI `otpauth://totp/`, con emisor LeetBattle y cuenta asociada al correo. No envía la clave ni el QR a servicios externos.

La configuración temporal caduca en diez minutos. Escanear no activa los dos pasos hasta confirmar el código. Cancelar invalida la configuración; solicitar otra genera una clave y un QR nuevos. La alternativa manual usa la misma clave del QR.

Cada código de recuperación se guarda como hash SHA-256 y solo puede consumirse una vez. Si se agotan o se pierden, se puede desactivar y volver a activar la verificación usando el autenticador para generar otros.

Durante el acceso, la contraseña solo crea un desafío de cinco minutos. No hay acceso privado hasta completar `/api/auth/login/verify`. La recuperación de contraseña por correo todavía está pendiente.

## Fotos de perfil

La foto se cambia con vista previa y confirmación de Guardar foto; Cancelar descarta la selección. Eliminar foto recupera el avatar inicial.

- Se admiten JPG, PNG y WebP de hasta 2 MiB y 16 megapíxeles, sin animación.
- El backend comprueba la firma y decodifica con Sharp, corrige la orientación y genera un WebP de 256 × 256 con recorte central, sin metadatos.
- Se guarda en PostgreSQL con una versión que cambia en cada sustitución. La cabecera y el perfil se actualizan al guardar o recuperar la sesión.
- La ruta del perfil requiere sesión. La clasificación sirve una foto pública por ID y versión; una URL sustituida o eliminada deja de servir la imagen.
- No se admiten URLs externas ni SVG. La subida tiene un límite de diez cambios por minuto y dirección IP.

## Datos públicos y privados

La clasificación publica ID, alias, puntos, rango, puesto global, contadores y URL de foto. No publica correo, biografía ni datos de seguridad. El nombre y la biografía solo aparecen en la cuenta propia.

Los envíos y sus diagnósticos se consultan con sesión y permiso de su autor. En duelos se comparte el autor, la fecha y el veredicto necesarios para seguir la partida, pero no la solución del rival. Los casos privados nunca se entregan al navegador.

Las solicitudes y amistades solo son visibles para sus participantes. Únicamente el destinatario acepta una solicitud. El chat requiere amistad aceptada en cada petición; terceros no pueden consultar, enviar ni marcar mensajes. Los mensajes se representan como texto, sin interpretar HTML. Las lecturas no pueden apuntar a mensajes de otra conversación ni retroceder. Eliminar una amistad revoca el acceso y borra sus mensajes para ambos participantes. Las escrituras se limitan por cuenta y están protegidas por las mismas comprobaciones de origen y sesión que el resto de la API.

El [juez](juez-ejercicios.md) ejecuta el código del jugador en contenedores temporales con límites, sin red ni acceso a secretos, PostgreSQL o Docker. Las credenciales de la aplicación permanecen fuera del frontend y `.env` está ignorado por Git.

Los reportes de chat requieren pertenencia y amistad aceptada. Cada participante puede guardar uno por conversación. El servidor obtiene sus últimos cincuenta mensajes, los alias y el destinatario desde PostgreSQL; el navegador solo aporta motivo y detalles. La API no expone los reportes ni avisa al otro participante. Eliminar la amistad conserva esa evidencia; eliminar la cuenta denunciante elimina sus reportes. La consulta administrativa se realiza directamente en la base de datos.
