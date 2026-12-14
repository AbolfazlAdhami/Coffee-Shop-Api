import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role, type User } from '@prisma/client';
import { hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserInput } from './dto/create-user.input/create-user.input';
import { UpdateUserInput } from './dto/update-user.input/update-user.input';

export type SafeUser = Omit<User, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    role?: Role;
  }): Promise<User> {
    return this.prisma.user.create({ data });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async listUsers(): Promise<User[]> {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async updateProfile(id: string, input: UpdateUserInput): Promise<User> {
    const data = {
      ...(input.email === undefined
        ? {}
        : { email: input.email.trim().toLowerCase() }),
      ...(input.firstName === undefined
        ? {}
        : { firstName: input.firstName.trim() }),
      ...(input.lastName === undefined
        ? {}
        : { lastName: input.lastName.trim() }),
    };

    try {
      return await this.prisma.user.update({ where: { id }, data });
    } catch (error) {
      this.throwForUserMutation(error);
    }
  }

  async createManagedUser(input: CreateUserInput): Promise<User> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hash(input.password, 12);
    try {
      return await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          role: input.role,
        },
      });
    } catch (error) {
      this.throwForUserMutation(error);
    }
  }

  async setActive(
    id: string,
    isActive: boolean,
    actorId: string,
  ): Promise<User> {
    if (id === actorId && !isActive) {
      throw new ForbiddenException('You cannot deactivate your own account');
    }
    try {
      return await this.prisma.user.update({
        where: { id },
        data: { isActive },
      });
    } catch (error) {
      this.throwForUserMutation(error);
    }
  }

  async assignRole(id: string, role: Role, actor: User): Promise<User> {
    if (id === actor.id && role !== actor.role) {
      throw new ForbiddenException('You cannot change your own role');
    }
    if (
      actor.role === Role.MANAGER &&
      (role === Role.ADMIN || role === Role.MANAGER)
    ) {
      throw new ForbiddenException(
        'Managers cannot assign manager or admin roles',
      );
    }
    try {
      return await this.prisma.user.update({ where: { id }, data: { role } });
    } catch (error) {
      this.throwForUserMutation(error);
    }
  }

  private throwForUserMutation(error: unknown): never {
    const code = this.getPrismaCode(error);
    if (code === 'P2025') throw new NotFoundException('User not found');
    if (code === 'P2002')
      throw new ConflictException('Email is already in use');
    throw error;
  }

  private getPrismaCode(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null) return undefined;
    const code: unknown = Reflect.get(error, 'code');
    return typeof code === 'string' ? code : undefined;
  }

  toSafeUser(user: User): SafeUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
