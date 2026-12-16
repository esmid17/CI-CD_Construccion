import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { MailService } from '../src/auth/mail.service';

describe('Laboratorio 04: registro, correo, JWT y roles', () => {
  let app: INestApplication;
  let db: DataSource;
  let codigoRecibido = '';
  const sufijo = randomUUID().slice(0, 8);
  const username = `lab_${sufijo}`;
  const identificacion = `L04-${sufijo}`;
  const password = 'ClaveSegura2026!';
  const datos = {
    nombres: 'Ana',
    apellidos: 'Prueba',
    identificacion,
    correo: `ana-${sufijo}@example.test`,
    username,
    password,
  };
  let accessToken = '';

  beforeAll(async () => {
    if (process.env.DB_NAME !== 'objetos_perdidos_test') {
      throw new Error(
        'Protección: ejecutar exclusivamente con DB_NAME=objetos_perdidos_test',
      );
    }

    const { AppModule } = await import('../src/app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        enviarCodigo: async (_correo: string, codigo: string) => {
          codigoRecibido = codigo;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    db = app.get(DataSource);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('registra en una transacción Persona, Usuario, rol lector y código OTP', async () => {
    await request(app.getHttpServer())
      .post('/auth/registro')
      .send(datos)
      .expect(201);
    expect(codigoRecibido).toMatch(/^\d{6}$/);

    const filas: Array<{
      id_persona: string;
      id_usuario: string;
      id_rol: string;
    }> = await db.query(
      `SELECT p.id_persona, u.id_usuario, ur.id_rol
       FROM persona p
       JOIN usuario u ON u.id_persona = p.id_persona
       JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
       WHERE p.identificacion = $1`,
      [identificacion],
    );
    expect(filas).toHaveLength(1);
  });

  it('rechaza duplicados y revierte todos los registros si falla UsuarioRol', async () => {
    await request(app.getHttpServer())
      .post('/auth/registro')
      .send(datos)
      .expect(409);

    await db.query('DROP TRIGGER IF EXISTS lab04_forzar_error ON usuario_rol');
    await db.query('DROP FUNCTION IF EXISTS lab04_fallar_rol()');
    await db.query(`CREATE FUNCTION lab04_fallar_rol() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'fallo controlado para rollback'; END; $$ LANGUAGE plpgsql`);
    await db.query(`CREATE TRIGGER lab04_forzar_error BEFORE INSERT ON usuario_rol
      FOR EACH ROW EXECUTE FUNCTION lab04_fallar_rol()`);

    const otraId = `ERR-${randomUUID().slice(0, 8)}`;
    try {
      await request(app.getHttpServer())
        .post('/auth/registro')
        .send({
          ...datos,
          identificacion: otraId,
          correo: `rollback-${sufijo}@example.test`,
          username: `err_${sufijo}`,
        })
        .expect(500);
      const filas: Array<{ total: string }> = await db.query(
        'SELECT COUNT(*) AS total FROM persona WHERE identificacion = $1',
        [otraId],
      );
      expect(Number(filas[0].total)).toBe(0);
    } finally {
      await db.query(
        'DROP TRIGGER IF EXISTS lab04_forzar_error ON usuario_rol',
      );
      await db.query('DROP FUNCTION IF EXISTS lab04_fallar_rol()');
    }
  });

  it('verifica el correo y emite JWT solo con credenciales correctas', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username, password })
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username, codigo: '999999' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username, codigo: codigoRecibido })
      .expect(201);
    await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username, codigo: codigoRecibido })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username, password: 'Incorrecta2026' })
      .expect(401);
    const respuesta = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username, password })
      .expect(201);
    accessToken = respuesta.body.access_token;
    expect(respuesta.body.expires_in).toBe(1800);
    expect(accessToken.split('.')).toHaveLength(3);

    await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', 'Bearer token.invalido.falso')
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/admin/usuarios')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('bloquea Persona y Rol sin rol admin y permite el acceso al administrador', async () => {
    await request(app.getHttpServer()).get('/auth/perfil').expect(401);
    await request(app.getHttpServer()).get('/persona').expect(401);
    await request(app.getHttpServer())
      .get('/persona')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/rol')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    await db.query(
      `INSERT INTO usuario_rol (id_usuario, id_rol)
       SELECT u.id_usuario, r.id_rol FROM usuario u CROSS JOIN rol r
       WHERE u.username = $1 AND r.nombre = 'ADMINISTRADOR'
       ON CONFLICT (id_usuario, id_rol) DO NOTHING`,
      [username],
    );
    await request(app.getHttpServer())
      .get('/auth/admin/usuarios')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/persona')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/rol')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });
});
