import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentMethod,
  PaymentStatus,
  Prisma,
  type User,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  list(user: User) {
    const staff = ['EMPLOYEE', 'MANAGER', 'ADMIN'].includes(user.role);
    return this.prisma.payment.findMany({
      where: staff ? {} : { order: { userId: user.id } },
      include: { refunds: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async recordPayment(user: User, orderId: string, method: PaymentMethod) {
    if (!Object.values(PaymentMethod).includes(method))
      throw new BadRequestException('Unsupported payment method');
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundException('Order not found');
      if (user.role === 'CUSTOMER' && order.userId !== user.id)
        throw new ForbiddenException('You may only pay for your own orders');
      if (!['CUSTOMER', 'EMPLOYEE', 'MANAGER', 'ADMIN'].includes(user.role))
        throw new ForbiddenException('This account cannot record payments');
      if (order.status === 'CANCELLED')
        throw new BadRequestException('Cancelled orders cannot be paid');
      const existing = await tx.payment.findFirst({
        where: {
          orderId,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.COMPLETED] },
        },
      });
      if (existing)
        throw new BadRequestException('An active payment already exists');
      return tx.payment.create({
        data: {
          orderId,
          method,
          amount: order.total,
          status: PaymentStatus.PENDING,
        },
        include: { refunds: true },
      });
    });
  }

  async updateStatus(actor: User, paymentId: string, status: PaymentStatus) {
    if (!['EMPLOYEE', 'MANAGER', 'ADMIN'].includes(actor.role))
      throw new ForbiddenException('Only staff may update payment status');
    if (status !== PaymentStatus.COMPLETED && status !== PaymentStatus.FAILED)
      throw new BadRequestException(
        'Only pending payments may be completed or failed',
      );
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== PaymentStatus.PENDING)
      throw new BadRequestException('Only pending payments can be updated');
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: { status },
      include: { refunds: true },
    });
  }

  async refund(actor: User, paymentId: string, amount: string, reason: string) {
    if (!['MANAGER', 'ADMIN'].includes(actor.role))
      throw new ForbiddenException('Only managers may issue refunds');
    const refundAmount = new Prisma.Decimal(amount);
    if (!refundAmount.isFinite() || refundAmount.lte(0))
      throw new BadRequestException('Refund amount must be positive');
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: { refunds: true },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (
        payment.status !== PaymentStatus.COMPLETED &&
        payment.status !== PaymentStatus.PARTIALLY_REFUNDED
      )
        throw new BadRequestException(
          'Only completed payments can be refunded',
        );
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE
      `;
      if (!rows.length) throw new NotFoundException('Payment not found');
      const freshPayment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: { refunds: true },
      });
      const currentRefunded = freshPayment.refunds.reduce(
        (sum, existing) => sum.add(existing.amount),
        new Prisma.Decimal(0),
      );
      if (currentRefunded.add(refundAmount).gt(freshPayment.amount))
        throw new BadRequestException(
          'Refund exceeds the remaining payment amount',
        );
      const refund = await tx.refund.create({
        data: { paymentId, amount: refundAmount, reason: reason.trim() },
      });
      const fullyRefunded = currentRefunded
        .add(refundAmount)
        .eq(freshPayment.amount);
      const updated = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: fullyRefunded
            ? PaymentStatus.REFUNDED
            : PaymentStatus.PARTIALLY_REFUNDED,
        },
      });
      return { payment: updated, refund };
    });
  }
}
