import type { FastifyReply, FastifyRequest } from 'fastify';
import { validateSessionToken } from '../sessions/session.service.js';

export interface AuthenticatedPrincipal {
  sessionId: string;
  personId: string;
  displayName: string;
  credentialId: string;
  expiresAt: Date;
}

export async function getAuthenticatedPrincipal(
  request: FastifyRequest
): Promise<AuthenticatedPrincipal | null> {
  const token = request.cookies?.veltrix_session;

  if (!token) return null;

  return validateSessionToken(token);
}

export async function requireAuthenticated(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<AuthenticatedPrincipal | null> {
  const principal = await getAuthenticatedPrincipal(request);

  if (!principal) {
    await reply.code(401).send({
      success: false,
      error: 'Authentication required.'
    });

    return null;
  }

  return principal;
}
