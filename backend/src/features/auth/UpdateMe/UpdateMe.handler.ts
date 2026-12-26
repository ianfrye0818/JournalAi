import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { setMemoryEnabled } from '@src/features/memories/shared/memory-switch';
import { PrismaService } from '@src/services/prisma.service';
import { UserResponse } from '../shared/user.response';
import { UpdateMeCommand } from './UpdateMe.command';
@CommandHandler(UpdateMeCommand)
export class UpdateMeHandler implements ICommandHandler<UpdateMeCommand> {
  constructor(private readonly prisma: PrismaService) {}
  async execute({ userId, request }: UpdateMeCommand) {
    if (request.memoryEnabled != null) {
      await setMemoryEnabled(this.prisma, userId, request.memoryEnabled);
    }
    return UserResponse.from(
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(request.dayRolloverHour != null
            ? { dayRolloverHour: request.dayRolloverHour }
            : {}),
          ...(request.timezone != null ? { timezone: request.timezone } : {}),
          ...(request.monthlyRecap != null
            ? { monthlyRecap: request.monthlyRecap }
            : {}),
          // Null is a real value here: it turns the reminder off.
          ...(request.reminderTime !== undefined
            ? { reminderTime: request.reminderTime, lastReminderOn: null }
            : {}),
          ...(request.inspirationMode != null
            ? { inspirationMode: request.inspirationMode }
            : {}),
          // Null turns the weather off.
          ...(request.weatherLocation !== undefined
            ? {
                weatherPlace: request.weatherLocation?.name ?? null,
                weatherLatitude: request.weatherLocation?.latitude ?? null,
                weatherLongitude: request.weatherLocation?.longitude ?? null,
              }
            : {}),
          ...(request.temperatureUnit != null
            ? { temperatureUnit: request.temperatureUnit }
            : {}),
        },
      }),
    );
  }
}
