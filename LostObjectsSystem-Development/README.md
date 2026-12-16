# LostObjectsSystem

## Laboratorio 04: identidad y acceso

El backend incorpora registro transaccional, verificación OTP por correo de
prueba, autenticación JWT y autorización por roles. Para ejecutar la práctica
localmente:

1. Configure `POSTGRES_PASSWORD`, `JWT_SECRET` y `OTP_PEPPER` en el archivo
   `.env` de `LostObjectsSystem-Development`. Para el envío local, puede usar
   `SMTP_HOST=127.0.0.1` y `SMTP_PORT=1025`.
2. Desde esta carpeta, inicie PostgreSQL y Mailpit con
   `docker compose -f docker-compose.yml -f docker-compose.lab04.yml up -d`.
3. Aplique `database/02_auth.sql` sobre `objetos_perdidos_db` usando el usuario
   definido en `docker-compose.yml`.
4. Configure la conexión del backend mediante `DB_HOST`, `DB_PORT`, `DB_USER`,
   `DB_PASSWORD` y `DB_NAME`. Cree `objetos_perdidos_test` y aplique allí
   `database/01_schema.sql` y `database/02_auth.sql` antes de las pruebas HTTP.
   En PowerShell, puede pasar los valores de prueba con variables `$env:`.
5. Ejecute `npm test -- codigo.service.spec.ts --runInBand`, después
   `npm run test:e2e:lab04` con `DB_NAME` establecido a
   `objetos_perdidos_test` y finalmente `npm run build`.

La interfaz de Mailpit se encuentra en `http://localhost:8025`. Las rutas de
Persona y Rol requieren JWT y el rol `ADMINISTRADOR`; las cuentas registradas
inician con el rol `LECTOR`.