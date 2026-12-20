import { SignJWT, jwtVerify } from 'jose';
import type { PublicUser, UserRole } from '../types.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

export class JwtService {
  private readonly secretKey: Uint8Array;
  private readonly expiresIn: string;

  constructor(secret: string, expiresIn: string) {
    this.secretKey = new TextEncoder().encode(secret);
    this.expiresIn = expiresIn;
  }

  async signUserToken(user: PublicUser): Promise<string> {
    return new SignJWT({
      email: user.email,
      name: user.name,
      role: user.role,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(this.secretKey);
  }

  async verifyToken(token: string): Promise<AuthTokenPayload> {
    const { payload } = await jwtVerify(token, this.secretKey, {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string' ||
      (payload.role !== 'admin' && payload.role !== 'operator')
    ) {
      throw new Error('Malformed token claims');
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  }
}

export function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}
