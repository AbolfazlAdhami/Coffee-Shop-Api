import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ReservationStatus, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const staffRoles = ['EMPLOYEE', 'MANAGER', 'ADMIN'];
const reservationInclude = { table: true } as const;

@Injectable()
export class ReservationsService {
  constructor(private readonly prisma: PrismaService) {}

  listTables() {
    return this.prisma.cafeTable.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  listReservations(actor: User) {
    return this.prisma.reservation.findMany({
      where: staffRoles.includes(actor.role) ? {} : { userId: actor.id },
      include: reservationInclude,
      orderBy: { startsAt: 'asc' },
      take: 100,
    });
  }

  async createTable(name: string, capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50)
      throw new BadRequestException('Table capacity must be between 1 and 50');
    return this.prisma.cafeTable.create({
      data: { name: name.trim(), capacity },
    });
  }

  async createReservation(
    actor: User,
    tableId: string,
    startsAt: Date,
    endsAt: Date,
    guests: number,
  ) {
    if (actor.role !== 'CUSTOMER')
      throw new ForbiddenException('Only customers can create reservations');
    if (
      !Number.isFinite(startsAt.getTime()) ||
      !Number.isFinite(endsAt.getTime()) ||
      startsAt <= new Date() ||
      endsAt <= startsAt
    )
      throw new BadRequestException('Reservation time range is invalid');
    if (!Number.isInteger(guests) || guests < 1)
      throw new BadRequestException('Guest count must be a positive integer');

    return this.prisma.$transaction(async (tx) => {
      const table = await tx.cafeTable.findUnique({ where: { id: tableId } });
      if (!table?.isActive) throw new NotFoundException('Table not found');
      if (guests > table.capacity)
        throw new BadRequestException('Guest count exceeds table capacity');
      const collision = await tx.reservation.findFirst({
        where: {
          tableId,
          status: {
            in: [
              ReservationStatus.PENDING,
              ReservationStatus.CONFIRMED,
              ReservationStatus.SEATED,
            ],
          },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
      });
      if (collision)
        throw new BadRequestException('Table is not available for that time');
      return tx.reservation.create({
        data: { userId: actor.id, tableId, startsAt, endsAt, guests },
        include: reservationInclude,
      });
    });
  }

  async updateStatus(
    actor: User,
    reservationId: string,
    status: ReservationStatus,
  ) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');
    if (actor.role === 'CUSTOMER') {
      if (reservation.userId !== actor.id)
        throw new ForbiddenException(
          'You may only change your own reservations',
        );
      if (status !== ReservationStatus.CANCELLED)
        throw new ForbiddenException('Customers may only cancel reservations');
      if (
        reservation.status !== ReservationStatus.PENDING &&
        reservation.status !== ReservationStatus.CONFIRMED
      )
        throw new BadRequestException(
          'This reservation can no longer be cancelled',
        );
    } else if (!staffRoles.includes(actor.role)) {
      throw new ForbiddenException('This account cannot manage reservations');
    }
    if (
      reservation.status === ReservationStatus.CANCELLED ||
      reservation.status === ReservationStatus.COMPLETED
    )
      throw new BadRequestException('This reservation is already closed');
    return this.prisma.reservation.update({
      where: { id: reservationId },
      data: { status },
      include: reservationInclude,
    });
  }
}
