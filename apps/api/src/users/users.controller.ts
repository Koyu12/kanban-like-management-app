import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { UserSchema } from '@kanban/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

class UserDto extends createZodDto(UserSchema) {}

@ApiTags('users')
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  @Get('me')
  @ZodResponse({ type: UserDto })
  me(@Session() session: UserSession) {
    return session.user;
  }
}
