import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { extractBearerToken, type AuthTokenPayload, type JwtService } from '../auth/jwt.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import type { DbAdapter } from '../db/index.js';
import { loginSchema, registerSchema, toPublicUser } from '../types.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthTokenPayload;
  }
}

export function createAuthGuard(jwtService: JwtService) {
  return async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      return reply.code(401).send({
        error: 'Authentication required. Please sign in to perform this action.',
      });
    }
    try {
      request.authUser = await jwtService.verifyToken(token);
    } catch {
      return reply.code(401).send({
        error: 'Invalid or expired session token. Please sign in again.',
      });
    }
  };
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { db: DbAdapter; jwtService: JwtService; requireAuth: ReturnType<typeof createAuthGuard> }
): void {
  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid login payload',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { email, password } = parsed.data;
    const user = await deps.db.findUserByEmail(email);
    if (!user) {
      return reply.code(401).send({
        error: 'Invalid email or password.',
      });
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return reply.code(401).send({
        error: 'Invalid email or password.',
      });
    }

    const publicUser = toPublicUser(user);
    const token = await deps.jwtService.signUserToken(publicUser);
    return reply.code(200).send({ token, user: publicUser });
  });

  app.post('/api/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid registration payload',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { name, email, password } = parsed.data;
    const existing = await deps.db.findUserByEmail(email);
    if (existing) {
      return reply.code(409).send({
        error: 'An account with this email already exists.',
      });
    }

    const passwordHash = await hashPassword(password);
    const user = await deps.db.createUser({
      id: crypto.randomUUID(),
      email,
      name,
      role: 'operator',
      password_hash: passwordHash,
    });

    const publicUser = toPublicUser(user);
    const token = await deps.jwtService.signUserToken(publicUser);
    return reply.code(201).send({ token, user: publicUser });
  });

  app.get('/api/auth/me', { preHandler: deps.requireAuth }, async (request, reply) => {
    const user = await deps.db.findUserById(request.authUser!.sub);
    if (!user) {
      return reply.code(401).send({
        error: 'Account no longer exists.',
      });
    }
    return reply.code(200).send({ user: toPublicUser(user) });
  });
}
