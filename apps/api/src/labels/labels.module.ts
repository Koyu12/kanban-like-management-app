import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module';
import { LabelsController } from './labels.controller';
import { LabelsService } from './labels.service';

@Module({
  imports: [BoardsModule],
  controllers: [LabelsController],
  providers: [LabelsService],
})
export class LabelsModule {}
