// server/services/AuthService.ts
import { prisma } from '../../lib/prisma';
import { IAuthService } from '../context/types';
import { hashPassword, comparePassword, generateToken, verifyToken, TokenPayload } from '../utils/security';
import { Role } from '../../generated/prisma/enums';

// Strict internal domain types to eliminate the use of 'unknown' inside the implementation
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
  /**
   * Registers a brand new user into the database securely.
   */
  async signup(input: SignupInput): Promise<AuthResponse> {
    const { name, email, password } = input;

    // 1. Enforce business validation rules
    if (!name || !email || !password) {
      throw new Error('Name, email, and password are strictly required.');
    }

    // 2. Prevent duplicate registrations
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error('A user account with this email address already exists.');
    }

    // 3. Encrypt password before storing
    const encryptedPassword = await hashPassword(password);

    // 4. Persistence transactional execution
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: encryptedPassword,
        role: Role.USER, // New registrations default to the standard USER role
      },
    });

    // 5. Build token session context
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

  /**
   * Verifies an identity login attempt and returns an active token.
   */
  async login(input: LoginInput): Promise<AuthResponse> {
    const { email, password } = input;

    if (!email || !password) {
      throw new Error('Email and password must be provided.');
    }

    // 1. Locate the identity profile
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new Error('Invalid email or password combination.');
    }

    // 2. Validate cryptographic password matching
    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password combination.');
    }

    // 3. Issue new cryptographic token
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

  /**
   * Validates an active JWT signature string and extracts verified details.
   */
  async validateToken(token: string): Promise<TokenPayload | null> {
    if (!token) return null;
    return verifyToken(token);
  }
}