import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module';
import { BoardMembersController } from './board-members.controller';
import { BoardMembersService } from './board-members.service';

@Module({
  imports: [BoardsModule],
  controllers: [BoardMembersController],
  providers: [BoardMembersService],
})
export class BoardMembersModule {}
