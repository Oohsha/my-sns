import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GetUser } from '../auth/decorator/get-user.decorator';
import type { SessionUser } from '../auth/session';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly users: UserService) {}

  @Get()
  list() {
    return this.users.findAllUsers();
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  me(@GetUser() user: SessionUser) {
    return this.users.getUserById(user.id);
  }
}
