import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { PrismaService } from '../prisma/prisma.service';

const author = { select: { id: true, nickname: true } } as const;

@Injectable()
export class PostService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authorId: string, content: string, file?: Express.Multer.File) {
    if (!content && !file)
      throw new BadRequestException('내용이나 이미지를 추가해주세요.');
    const id = randomUUID();
    const image = file ? await this.convertImage(file.buffer) : undefined;
    return this.prisma.post.create({
      data: {
        id,
        authorId,
        content,
        ...(image
          ? {
              imageUrl: '/api/posts/' + id + '/image',
              image: { create: { bytes: image } },
            }
          : {}),
      },
      include: { author },
    });
  }

  list(page: number, limit: number, userId?: string) {
    if (page < 1 || page > 10_000 || limit < 1 || limit > 50) {
      throw new BadRequestException('페이지 범위를 확인해주세요.');
    }
    const where: Prisma.PostWhereInput = userId
      ? {
          OR: [
            { authorId: userId },
            { author: { followers: { some: { followerId: userId } } } },
          ],
        }
      : {};
    return this.prisma.post.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { author },
    });
  }

  async detail(id: string) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: { author },
    });
    if (!post) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    return post;
  }

  async image(postId: string) {
    const image = await this.prisma.postImage.findUnique({ where: { postId } });
    if (!image) throw new NotFoundException('이미지를 찾을 수 없습니다.');
    return image.bytes;
  }

  async update(id: string, authorId: string, content: string) {
    const post = await this.detail(id);
    if (post.authorId !== authorId)
      throw new ForbiddenException('작성자만 수정할 수 있습니다.');
    if (!content && !post.imageUrl)
      throw new BadRequestException('게시글 내용을 입력해주세요.');
    try {
      return await this.prisma.post.update({
        where: { id, authorId },
        data: { content },
        include: { author },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('게시글을 찾을 수 없습니다.');
      }
      throw error;
    }
  }

  async remove(id: string, authorId: string) {
    const post = await this.detail(id);
    if (post.authorId !== authorId)
      throw new ForbiddenException('작성자만 삭제할 수 있습니다.');
    await this.prisma.post.deleteMany({ where: { id, authorId } });
  }

  private async convertImage(bytes: Buffer) {
    try {
      const image = sharp(bytes, {
        limitInputPixels: 20_000_000,
        failOn: 'warning',
      });
      const { format } = await image.metadata();
      if (!format || !['jpeg', 'png', 'webp'].includes(format))
        throw new Error('invalid image format');
      return await image
        .rotate()
        .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        '4MB 이하의 JPG, PNG, WebP 이미지를 선택해주세요.',
      );
    }
  }
}
