import type { FastifyReply, FastifyRequest } from 'fastify';
import { validatePlatformSession } from './platform-authentication.service.js';

export interface PlatformPrincipal {
  sessionId: string;
  accountId: string;
  displayName: string;
  email: string;
  role: 'owner' | 'operator';
  permissions: string[];
  expiresAt: Date;
}

export async function getPlatformPrincipal(
  request: FastifyRequest
): Promise<PlatformPrincipal | null> {
  const token = request.cookies?.veltrix_platform_session;

  if (!token) return null;

  return validatePlatformSession(token) as Promise<PlatformPrincipal | null>;
}

export async function requirePlatformPrincipal(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<PlatformPrincipal | null> {
  const principal = await getPlatformPrincipal(request);

  if (!principal) {
    await reply.code(401).send({
      success: false,
      error: 'Platform authentication required.'
    });

    return null;
  }

  return principal;
}

export async function requirePlatformPermission(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: string
): Promise<PlatformPrincipal | null> {
  const principal = await requirePlatformPrincipal(request, reply);

  if (!principal) return null;

  if (
    principal.role !== 'owner' &&
    !principal.permissions.includes(permission)
  ) {
    await reply.code(403).send({
      success: false,
      error: 'You do not have permission to perform this platform action.'
    });

    return null;
  }

  return principal;
}
