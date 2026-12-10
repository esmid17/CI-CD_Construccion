import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DataSource } from 'typeorm';

interface TokenPayload {
  sub: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly db: DataSource,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: TokenPayload) {
    const usuarios: Array<{
      id_usuario: string;
      username: string;
      roles: string[] | null;
    }> = await this.db.query(
      `SELECT u.id_usuario, u.username, array_agg(DISTINCT r.nombre) AS roles
       FROM usuario u
       LEFT JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario AND ur.estado = TRUE
       LEFT JOIN rol r ON r.id_rol = ur.id_rol AND r.estado = TRUE
       WHERE u.id_usuario = $1 AND u.estado = TRUE AND u.correo_verificado = TRUE
       GROUP BY u.id_usuario, u.username`,
      [payload.sub],
    );
    const usuario = usuarios[0];
    if (!usuario)
      throw new UnauthorizedException('Cuenta inactiva o no verificada');

    return {
      sub: usuario.id_usuario,
      username: usuario.username,
      roles: (usuario.roles ?? []).filter(Boolean),
    };
  }
}
