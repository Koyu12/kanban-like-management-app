import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { SignInMethodsSchema } from '@kanban/shared';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import type { Env } from '../env';

class SignInMethodsDto extends createZodDto(SignInMethodsSchema) {}

// Outside /api/auth, which Better Auth owns.
@ApiTags('auth')
@AllowAnonymous()
@Controller('sign-in-methods')
export class SignInMethodsController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Get()
  @ZodResponse({ type: SignInMethodsDto })
  get() {
    return {
      github: Boolean(this.config.get('GITHUB_CLIENT_ID', { infer: true })),
    };
  }
}
