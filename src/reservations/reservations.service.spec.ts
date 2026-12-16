import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ReservationStatus, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReservationsService } from './reservations.service';

const customer = { id: 'customer-1', role: 'CUSTOMER' } as User;

describe('ReservationsService', () => {
  it('rejects overlapping reservations transactionally', async () => {
    const tx = {
      cafeTable: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'table', capacity: 4, isActive: true }),
      },
      reservation: {
        findFirst: jest.fn().mockResolvedValue({ id: 'existing' }),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    const service = new ReservationsService(prisma);
    const starts = new Date(Date.now() + 60 * 60 * 1000);
    await expect(
      service.createReservation(
        customer,
        'table',
        starts,
        new Date(starts.getTime() + 3600000),
        2,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.reservation.create).not.toHaveBeenCalled();
  });

  it('prevents customers from changing another customer reservation', async () => {
    const service = new ReservationsService({
      reservation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'reservation',
          userId: 'other',
          status: ReservationStatus.PENDING,
        }),
      },
    } as unknown as PrismaService);
    await expect(
      service.updateStatus(
        customer,
        'reservation',
        ReservationStatus.CANCELLED,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
