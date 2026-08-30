// server/services/AuthService.ts
import { prisma } from '../../lib/prisma';
import { IAuthService } from '../context/types';
import { hashPassword, comparePassword, generateToken, verifyToken, TokenPayload } from '../utils/security';
import { Role } from '../../generated/prisma/enums';

export interface SignupInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
}

export class AuthService implements IAuthService {
  async signup(input: SignupInput): Promise<AuthResponse> {
    const { name, email, password } = input;

    if (!name || !email || !password) {
      throw new Error('Name, email, and password are strictly required.');
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error('A user account with this email address already exists.');
    }

    const encryptedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: encryptedPassword,
        role: Role.USER,
      },
    });

    const token = generateToken({ userId: user.id, role: user.role });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const { email, password } = input;

    if (!email || !password) {
      throw new Error('Email and password must be provided.');
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new Error('Invalid email or password combination.');
    }

    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password combination.');
    }

    const token = generateToken({ userId: user.id, role: user.role });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async validateToken(token: string): Promise<TokenPayload | null> {
    if (!token) return null;
    return verifyToken(token);
  }

  // ---- Admin methods ----

  async getAllUsers(): Promise<unknown[]> {
    return prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            orders: true,
            addresses: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Paginated admin users query with total count.
   */
  async getAllUsersAdmin(
    skip?: number,
    take?: number,
    sortField?: string,
    sortOrder?: 'asc' | 'desc' | 'ASC' | 'DESC'
  ): Promise<{ items: unknown[]; total: number }> {
    // Build orderBy – convert sortOrder to lowercase if uppercase
    let orderBy: any = { createdAt: 'desc' };
    if (sortField) {
      const allowedFields = ['name', 'email', 'role', 'createdAt'];
      if (allowedFields.includes(sortField)) {
        const orderDir = sortOrder ? sortOrder.toLowerCase() : 'desc';
        orderBy = { [sortField]: orderDir };
      }
    }

    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              orders: true,
              addresses: true,
            },
          },
        },
        orderBy,
        skip: skip || 0,
        take: Math.min(Math.max(take || 10, 1), 100),
      }),
      prisma.user.count(),
    ]);

    return { items, total };
  }

  async updateUserRole(id: string, role: string): Promise<unknown> {
    if (!id || !role) {
      throw new Error('User ID and role are required.');
    }

    if (!Object.values(Role).includes(role as Role)) {
      throw new Error('Invalid role. Allowed: USER, ADMIN.');
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new Error(`User with id '${id}' not found.`);
    }

    if (user.role === Role.ADMIN && role !== Role.ADMIN) {
      const adminCount = await prisma.user.count({
        where: {
          role: Role.ADMIN,
          id: { not: id },
        },
      });
      if (adminCount === 0) {
        throw new Error('Cannot demote the last remaining admin user.');
      }
    }

    return prisma.user.update({
      where: { id },
      data: { role: role as Role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async deleteUser(id: string): Promise<unknown> {
    if (!id) {
      throw new Error('User ID is required.');
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new Error(`User with id '${id}' not found.`);
    }

    if (user.role === Role.ADMIN) {
      const adminCount = await prisma.user.count({
        where: {
          role: Role.ADMIN,
          id: { not: id },
        },
      });
      if (adminCount === 0) {
        throw new Error('Cannot delete the last remaining admin user.');
      }
    }

    return prisma.$transaction(async (tx) => {
      await tx.order.deleteMany({
        where: { userId: id },
      });

      await tx.cart.deleteMany({
        where: { userId: id },
      });

      await tx.address.deleteMany({
        where: { userId: id },
      });

      return tx.user.delete({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      });
    });
  }
}