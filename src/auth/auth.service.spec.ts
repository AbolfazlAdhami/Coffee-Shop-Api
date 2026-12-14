import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role, User } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { SafeUser, UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let users: jest.Mocked<
    Pick<UsersService, 'create' | 'findByEmail' | 'findById' | 'toSafeUser'>
  >;
  let jwt: jest.Mocked<Pick<JwtService, 'signAsync'>>;
  const user = {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    email: 'person@example.com',
    passwordHash: 'stored-hash',
    firstName: 'Test',
    lastName: 'User',
    role: Role.CUSTOMER,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } satisfies User;

  beforeEach(() => {
    jest.clearAllMocks();
    users = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      findById: jest.fn(),
      toSafeUser: jest.fn((record: User): SafeUser => ({
        id: record.id,
        email: record.email,
        firstName: record.firstName,
        lastName: record.lastName,
        role: record.role,
        isActive: record.isActive,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      })),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed-token') };
    service = new AuthService(
      users as unknown as UsersService,
      jwt as unknown as JwtService,
    );
  });

  it('registers new accounts with a hash and customer role', async () => {
    (hash as jest.Mock).mockResolvedValue('new-hash');
    users.create.mockResolvedValue(user);

    const result = await service.register({
      email: ' Person@Example.com ',
      password: 'a-long-password',
      firstName: ' Test ',
      lastName: ' User ',
    });

    expect(users.create).toHaveBeenCalledWith({
      email: 'person@example.com',
      passwordHash: 'new-hash',
      firstName: 'Test',
      lastName: 'User',
      role: Role.CUSTOMER,
    });
    expect(hash).toHaveBeenCalledWith('a-long-password', 12);
    expect(result.accessToken).toBe('signed-token');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate email without exposing persistence details', async () => {
    (hash as jest.Mock).mockResolvedValue('new-hash');
    users.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.register({
        email: 'person@example.com',
        password: 'a-long-password',
        firstName: 'Test',
        lastName: 'User',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects invalid credentials and inactive accounts', async () => {
    users.findByEmail.mockResolvedValue(user);
    (compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.login({ email: user.email, password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    users.findByEmail.mockResolvedValue({ ...user, isActive: false });
    await expect(
      service.login({ email: user.email, password: 'password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('creates a conflict response when email is already in use', async () => {
    users.create.mockRejectedValue({ code: 'P2002' });
    (hash as jest.Mock).mockResolvedValue('new-hash');

    await expect(
      service.register({
        email: 'person@example.com',
        password: 'a-long-password',
        firstName: 'Test',
        lastName: 'User',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('validates access tokens against current active user state', async () => {
    users.findById.mockResolvedValue(user);
    await expect(service.validateAccessToken(user.id)).resolves.toEqual(user);

    users.findById.mockResolvedValue({ ...user, isActive: false });
    await expect(service.validateAccessToken(user.id)).resolves.toBeNull();
  });

  it('rejects login for unknown accounts', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
