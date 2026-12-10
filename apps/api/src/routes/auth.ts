import type { FastifyInstance } from 'fastify';
import { loginSchema } from '@talea/shared';
import { endSession, getCurrentUser, startSession, toPublicUser, verifyPassword } from '../auth.js';
import { prisma } from '../db.js';
import { unauthorized } from '../errors.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/session', async (request, reply) => {
    const input = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({ where: { email: input.email } });
    // Same message for unknown email, wrong password or a non-admin account: no
    // account enumeration. Talea is public; only admins sign in.
    if (!user || user.role !== 'admin' || !(await verifyPassword(input.password, user.passwordHash))) {
      throw unauthorized('Email or password is incorrect.');
    }

    await startSession(reply, user.id);
    return reply.send({ user: toPublicUser(user) });
  });

  app.get('/api/auth/session', async (request) => {
    const user = await getCurrentUser(request);
    return { user };
  });

  app.delete('/api/auth/session', async (request, reply) => {
    await endSession(request, reply);
    return reply.code(204).send();
  });
}
