import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { createAuth } from './auth/auth';
import { SignInMethodsController } from './auth/sign-in-methods.controller';
import { BoardMembersModule } from './board-members/board-members.module';
import { BoardsModule } from './boards/boards.module';
import { CardsModule } from './cards/cards.module';
import { ColumnsModule } from './columns/columns.module';
import { type Env, validateEnv } from './env';
import { LabelsModule } from './labels/labels.module';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { UsersController } from './users/users.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    // Registers a global guard: every route needs a session unless marked @AllowAnonymous().
    AuthModule.forRootAsync({
      inject: [PrismaService, ConfigService],
      useFactory: (
        prisma: PrismaService,
        config: ConfigService<Env, true>,
      ) => ({
        auth: createAuth(prisma, config),
      }),
    }),
    BoardsModule,
    BoardMembersModule,
    ColumnsModule,
    CardsModule,
    LabelsModule,
  ],
  controllers: [HealthController, SignInMethodsController, UsersController],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
  ],
})
export class AppModule {}
