# Continuación después del cierre académico

Trabaja en feature/finalizacion-yulisaspa. Verifica primero git status, sincroniza la referencia remota y conserva cualquier cambio ajeno. La base funcional db75434 y el bloque de evidencias c5a556d quedaron comprobados. Usa git log -1 para identificar la publicación final de documentación.

El cierre técnico local está documentado en docs/qa/cierre-definitivo.md. La matriz de los 18 requisitos y las 41 capturas definitivas están consolidadas. La guía docs/GUIA_DEMOSTRACION.md permite reproducir la sustentación. El README instala el entorno nuevo y conserva las configuraciones privadas de cada equipo.

Los siguientes trabajos corresponden a las limitaciones declaradas y requieren su propia verificación.

- Diseñar la relación de especialidades por servicio y la agenda por colaboradora conservando concurrencia y pagos. Toda migración adicional requiere autorización previa.
- Acotar y rotar las credenciales internas y estudiar TLS entre servicios.
- Evaluar TDE con custodia de certificados, respaldo protegido y ensayo de restauración en otra instancia aislada antes de aplicarlo.
- Medir disponibilidad durante un periodo representativo y rendimiento bajo concurrencia.
- Evaluar LÍA con conversaciones reales anonimizadas, conservando los conjuntos sintéticos y las métricas históricas.

Conserva el modelo V3 al cambiar la arquitectura. Los precios, stock y agenda se consultan en las API de negocio. Las escrituras de reserva y citas propias se confirman en las interfaces autorizadas. Usa exclusivamente datos ficticios para reproducir las pruebas.
