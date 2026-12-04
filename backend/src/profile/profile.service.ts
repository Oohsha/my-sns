import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async detail(nickname: string, viewerId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { nickname },
      select: {
        id: true,
        nickname: true,
        bio: true,
        profileImageUrl: true,
        _count: { select: { followers: true, following: true } },
        posts: {
          select: { id: true, content: true, imageUrl: true },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        },
      },
    });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');
    const relation =
      viewerId && viewerId !== user.id
        ? await this.prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: viewerId,
                followingId: user.id,
              },
            },
          })
        : null;
    return { ...user, isFollowing: Boolean(relation) };
  }

  async setFollowing(followerId: string, nickname: string, following: boolean) {
    const user = await this.prisma.user.findUnique({
      where: { nickname },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');
    if (followerId === user.id)
      throw new BadRequestException('자기 자신을 팔로우할 수 없습니다.');

    const relation = { followerId, followingId: user.id };
    if (following) {
      await this.prisma.follow.createMany({
        data: relation,
        skipDuplicates: true,
      });
    } else {
      await this.prisma.follow.deleteMany({ where: relation });
    }
  }
}
