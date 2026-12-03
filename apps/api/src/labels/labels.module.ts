import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module';
import { CardsModule } from '../cards/cards.module';
import { LabelsController } from './labels.controller';
import { LabelsService } from './labels.service';

@Module({
  imports: [BoardsModule, CardsModule],
  controllers: [LabelsController],
  providers: [LabelsService],
})
export class LabelsModule {}
