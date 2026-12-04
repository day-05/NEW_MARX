# Seguridad de la demostración local

El portal y las API públicas se publican en loopback. El contacto se verifica con un código entregado por el operador, que debe comprobar presencialmente identidad y contacto. La prueba usa identidades ficticias. El código expira en diez minutos, tiene cinco intentos y se guarda como SHA-256 de 128 bits aleatorios. El JWT del portal, con audiencia separada, expira en 15 minutos. El de equipo expira en 30 minutos. El puente Express → LÍA emite JWT HS256 de 30 segundos con emisor, audiencia y alcance por método/ruta. LÍA separa chat y laboratorio. Express limita y valida el mensaje antes del PLN.

El gateway aún propaga credenciales internas compartidas hacia los servicios Express. No hay rotación automática de claves ni revocación del JWT de portal antes de su caducidad. Cerrar acceso elimina la credencial de la pestaña.

## HTTPS

Después de arrancar Compose, ejecuta `& .\scripts\tls-demo.ps1`. Habilita `https://127.0.0.1:3443/index.html` en loopback. El certificado incluye `127.0.0.1` y `localhost`. La prueba acepta la CA del proyecto explícitamente y rechaza la conexión con el almacén predeterminado. Negoció TLS 1.3 con portal y API. La CA y la clave son locales, ignoradas por Git. Solo la clave de servidor y su certificado se montan en Nginx. Para Chrome el certificado requiere confianza en la CA local de manera explícita. El acceso HTTP en loopback continúa disponible para la demostración.

La prueba de TLS cubre cliente → Nginx. Gateway, servicios, FastAPI y SQL conservan sus canales internos de desarrollo. El Compose de demostración y su CA no se configuran para exposición pública. [Evidencia](evidencias-ia/seguridad-local.json)

## Cifrado en reposo y recuperación

SQL Server devolvió `is_encrypted = 0` en `YulisaSpaDB`. La protección del volumen Windows no se pudo comprobar en esta sesión. Los respaldos de las migraciones se hicieron con `COPY_ONLY` y checksum y pasaron `RESTORE VERIFYONLY`. Son locales a `.qa-local/respaldos`. Su checksum verifica integridad. El cifrado en reposo queda pendiente.

La activación de TDE requeriría proteger y exportar el certificado y su clave, conservar una copia fuera del volumen y verificar una restauración en otra instancia aislada con ese material. Este bloque evita cambiar el formato de los respaldos y las dependencias de restauración. [Procedimiento de migración demo](../scripts/migrar-cierre-demo.ps1)
