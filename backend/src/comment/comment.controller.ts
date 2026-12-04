import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GetUser } from '../auth/decorator/get-user.decorator';
import type { SessionUser } from '../auth/session';
import { CommentService } from './comment.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Controller()
export class CommentController {
  constructor(private readonly comments: CommentService) {}

  @Get('posts/:postId/comments')
  list(@Param('postId') postId: string) {
    return this.comments.findCommentsByPostId(postId);
  }

  @Post('posts/:postId/comments')
  @UseGuards(AuthGuard('jwt'))
  create(
    @Param('postId') postId: string,
    @GetUser() user: SessionUser,
    @Body() input: CreateCommentDto,
  ) {
    return this.comments.createComment(postId, user.id, input.content);
  }

  @Delete('comments/:id')
  @HttpCode(204)
  @UseGuards(AuthGuard('jwt'))
  async remove(@Param('id') id: string, @GetUser() user: SessionUser) {
    await this.comments.deleteComment(id, user.id);
  }
}
