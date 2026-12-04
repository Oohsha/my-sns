import {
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
import { OptionalAuthGuard } from '../auth/optional-auth.guard';
import type { SessionUser } from '../auth/session';
import { ProfileService } from './profile.service';

@Controller('profiles')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get(':nickname')
  @UseGuards(OptionalAuthGuard)
  detail(@Param('nickname') nickname: string, @GetUser() user?: SessionUser) {
    return this.profiles.detail(nickname, user?.id);
  }

  @Post(':nickname/follow')
  @HttpCode(204)
  @UseGuards(AuthGuard('jwt'))
  async follow(
    @GetUser() user: SessionUser,
    @Param('nickname') nickname: string,
  ) {
    await this.profiles.setFollowing(user.id, nickname, true);
  }

  @Delete(':nickname/follow')
  @HttpCode(204)
  @UseGuards(AuthGuard('jwt'))
  async unfollow(
    @GetUser() user: SessionUser,
    @Param('nickname') nickname: string,
  ) {
    await this.profiles.setFollowing(user.id, nickname, false);
  }
}
