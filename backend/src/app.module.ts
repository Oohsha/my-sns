import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { CommentModule } from './comment/comment.module';
import { PostModule } from './post/post.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfileModule } from './profile/profile.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate(env: Record<string, unknown>) {
        if (
          typeof env.DATABASE_URL !== 'string' ||
          !/^postgres(ql)?:\/\//.test(env.DATABASE_URL)
        ) {
          throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
        }
        if (
          typeof env.JWT_SECRET_KEY !== 'string' ||
          Buffer.byteLength(env.JWT_SECRET_KEY) < 32
        ) {
          throw new Error('JWT_SECRET_KEY must be at least 32 bytes.');
        }
        return env;
      },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 12 }]),
    PrismaModule,
    AuthModule,
    UserModule,
    PostModule,
    ProfileModule,
    CommentModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
