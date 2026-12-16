import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  PaymentMethod,
  PaymentStatus,
  Prisma,
  type User,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsService } from './payments.service';

const manager = { id: 'manager', role: 'MANAGER' } as User;
const customer = { id: 'customer', role: 'CUSTOMER' } as User;

describe('PaymentsService', () => {
  it('prevents a customer from recording a payment for another customer order', async () => {
    const tx = {
      order: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ userId: 'other', total: new Prisma.Decimal(5) }),
      },
      payment: { findFirst: jest.fn(), create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    const service = new PaymentsService(prisma);
    await expect(
      service.recordPayment(customer, 'order', PaymentMethod.CASH),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('requires a completed payment and caps cumulative refunds at the captured amount', async () => {
    const tx = {
      payment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'payment',
          status: PaymentStatus.COMPLETED,
          amount: new Prisma.Decimal('10.00'),
          refunds: [],
        }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          amount: new Prisma.Decimal('10.00'),
          refunds: [{ amount: new Prisma.Decimal('8.00') }],
        }),
      },
      refund: { create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'payment' }]),
      paymentUpdate: jest.fn(),
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    const service = new PaymentsService(prisma);
    await expect(
      service.refund(manager, 'payment', '3.00', 'duplicate'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.refund.create).not.toHaveBeenCalled();
  });

  it('only allows manager/admin roles to issue refunds', async () => {
    const service = new PaymentsService({} as PrismaService);
    await expect(
      service.refund(customer, 'payment', '1.00', 'reason'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
