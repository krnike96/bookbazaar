// server/utils/security.ts
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const SALT_ROUNDS = 12; // Production-grade complexity configuration
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      'JWT_SECRET environment variable is not set. Refusing to start without a configured secret.'
    );
  }
  return secret;
}

const JWT_SECRET = getJwtSecret();

export interface TokenPayload {
  userId: string;
  role: string;
}

/**
 * Hash a plain-text string using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare a plain-text password against an existing secure hash.
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Issue a signed JWT token for a user session.
 */
export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: '7d', // Sessions expire cleanly after 7 days
  });
}

/**
 * Verify an active session JWT token and extract its payload contents.
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    // Return null natively if the signature is invalid or expired
    return null;
  }
}