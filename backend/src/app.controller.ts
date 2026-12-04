import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  info() {
    return { service: 'my-sns-api' };
  }

  @Get('health')
  async health() {
    try {
      await this.prisma.postImage.findFirst({ select: { postId: true } });
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException('Database or schema unavailable.');
    }
  }
}
