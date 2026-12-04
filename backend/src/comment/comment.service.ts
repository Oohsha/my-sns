import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const author = { select: { id: true, nickname: true } } as const;

@Injectable()
export class CommentService {
  constructor(private readonly prisma: PrismaService) {}

  async findCommentsByPostId(postId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!post) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    return this.prisma.comment.findMany({
      where: { postId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: { author },
    });
  }

  async createComment(postId: string, authorId: string, content: string) {
    try {
      return await this.prisma.comment.create({
        data: { postId, authorId, content },
        include: { author },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new NotFoundException('게시글을 찾을 수 없습니다.');
      }
      throw error;
    }
  }

  async deleteComment(id: string, authorId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      select: { authorId: true },
    });
    if (!comment) throw new NotFoundException('댓글을 찾을 수 없습니다.');
    if (comment.authorId !== authorId)
      throw new ForbiddenException('작성자만 삭제할 수 있습니다.');
    await this.prisma.comment.deleteMany({ where: { id, authorId } });
  }
}
