import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { GetUser } from '../auth/decorator/get-user.decorator';
import type { SessionUser } from '../auth/session';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostService } from './post.service';

@Controller('posts')
export class PostController {
  constructor(private readonly posts: PostService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 4_000_000, files: 1, fields: 1 },
    }),
  )
  create(
    @Body() input: CreatePostDto,
    @GetUser() user: SessionUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.posts.create(user.id, input.content, file);
  }

  @Get()
  list(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.posts.list(page, limit);
  }

  @Get('feed')
  @UseGuards(AuthGuard('jwt'))
  feed(
    @GetUser() user: SessionUser,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.posts.list(page, limit, user.id);
  }

  @Get(':id/image')
  @Header('Content-Type', 'image/webp')
  async image(@Param('id') id: string) {
    return new StreamableFile(await this.posts.image(id));
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.posts.detail(id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'))
  update(
    @Param('id') id: string,
    @GetUser() user: SessionUser,
    @Body() input: UpdatePostDto,
  ) {
    return this.posts.update(id, user.id, input.content);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard('jwt'))
  async remove(@Param('id') id: string, @GetUser() user: SessionUser) {
    await this.posts.remove(id, user.id);
  }
}
