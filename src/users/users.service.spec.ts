import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findMany: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
  };
  const user = {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    email: 'manager@example.com',
    passwordHash: 'secret-hash',
    firstName: 'Manager',
    lastName: 'One',
    role: Role.ADMIN,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } satisfies User;

  beforeEach(() => {
    prisma = {
      user: {
        findMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
    };
    service = new UsersService(prisma as unknown as PrismaService);
  });

  it('updates only supplied profile fields and normalizes email', async () => {
    prisma.user.update.mockResolvedValue(user);
    await service.updateProfile(user.id, { email: ' NEW@example.com ' });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { email: 'new@example.com' },
    });
  });

  it('prevents a user from deactivating their own account', async () => {
    await expect(
      service.setActive(user.id, false, user.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('prevents managers from granting admin or manager roles', async () => {
    await expect(
      service.assignRole(user.id, Role.ADMIN, { ...user, role: Role.MANAGER }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('converts Prisma missing-user errors to not found', async () => {
    prisma.user.update.mockRejectedValue({ code: 'P2025' });
    await expect(
      service.setActive('missing', false, user.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
