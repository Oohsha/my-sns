import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '../generated/prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { SignUpDto } from './dto/signup.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async signUp({ email, nickname, password }: SignUpDto) {
    if (Buffer.byteLength(password) > 72) {
      throw new BadRequestException(
        '비밀번호는 UTF-8 기준 72바이트 이하여야 합니다.',
      );
    }
    const hash = await bcrypt.hash(password, 12);
    try {
      return await this.prisma.user.create({
        data: { email, nickname, password: hash },
        select: { id: true, nickname: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('이미 사용 중인 이메일 또는 닉네임입니다.');
      }
      throw error;
    }
  }

  async login({ email, password }: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('이메일 또는 비밀번호를 확인해주세요.');
    }
    return {
      token: await this.jwt.signAsync({ sub: user.id }),
      user: { id: user.id, nickname: user.nickname },
    };
  }
}
