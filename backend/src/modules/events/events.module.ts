import { Module } from '@nestjs/common';
import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentRider } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { ConsentModule } from '../consent/consent.module';
import { EventsService } from './events.service';
import { EventsBatchDto } from './dto';

@UseGuards(RiderJwtGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post('batch')
  batch(@CurrentRider() rider: RiderPrincipal, @Body() dto: EventsBatchDto) {
    return this.events.ingestBatch(rider.riderId, dto);
  }
}

@Module({
  imports: [ConsentModule],
  providers: [EventsService],
  controllers: [EventsController],
  exports: [EventsService],
})
export class EventsModule {}
