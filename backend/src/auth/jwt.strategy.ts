import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { SESSION_COOKIE } from './session';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => {
          const cookie: unknown = req.cookies?.[SESSION_COOKIE];
          return typeof cookie === 'string' ? cookie : null;
        },
      ]),
      secretOrKey: config.getOrThrow<string>('JWT_SECRET_KEY'),
      algorithms: ['HS256'],
    });
  }

  async validate({ sub }: { sub: string }) {
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      select: { id: true, nickname: true },
    });
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
