import type { FastifyPluginAsync } from 'fastify';
import { login, AuthenticationError } from './authentication.service.js';
import {
  getAuthenticatedPrincipal,
  requireAuthenticated
} from './authentication.guard.js';
import { revokeSession } from '../sessions/session.service.js';
import { recordAuthenticationEvent } from './authentication-event.service.js';
import {
  verifyCredentialToken,
  CredentialVerificationError
} from './verification.service.js';

interface AuthenticationRouteOptions {
  production: boolean;
}

export const authenticationRoutes: FastifyPluginAsync<
  AuthenticationRouteOptions
> = async (app, options) => {
  const cookieOptions = {
    path: '/api',
    httpOnly: true,
    secure: options.production,
    sameSite: 'lax' as const
  };

  app.post('/api/auth/login', {
    config: {
      rateLimit: {
        max: 5,
        timeWindow: '15 minutes'
      }
    }
  }, async (request, reply) => {
    const body =
      request.body &&
      typeof request.body === 'object' &&
      !Array.isArray(request.body)
        ? request.body as Record<string, unknown>
        : {};

    try {
      const result = await login({
        ...body,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent']
      });

      const remainingSeconds = Math.max(
        1,
        Math.floor((result.session.expiresAt.getTime() - Date.now()) / 1000)
      );

      reply.setCookie(
        'veltrix_session',
        result.session.token,
        {
          ...cookieOptions,
          expires: result.session.expiresAt,
          maxAge: remainingSeconds
        }
      );

      return reply.code(200).send({
        success: true,
        authenticated: true,
        person: result.person,
        session: {
          id: result.session.id,
          expiresAt: result.session.expiresAt
        }
      });
    } catch (error) {
      if (error instanceof AuthenticationError) {
        return reply.code(401).send({
          success: false,
          error: 'Invalid login credentials.'
        });
      }

      request.log.error({ err: error }, 'Authentication login failed');

      return reply.code(500).send({
        success: false,
        error: 'Authentication service is temporarily unavailable.'
      });
    }
  });

  app.post('/api/auth/verification/confirm', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes'
      }
    }
  }, async (request, reply) => {
    const body =
      request.body &&
      typeof request.body === 'object' &&
      !Array.isArray(request.body)
        ? request.body as Record<string, unknown>
        : {};

    if (
      typeof body.token !== 'string' ||
      body.token.length < 20 ||
      body.token.length > 200
    ) {
      return reply.code(400).send({
        success: false,
        error: 'A valid verification token is required.'
      });
    }

    try {
      const result = await verifyCredentialToken(body.token);

      return reply.code(200).send({
        success: true,
        verified: result.verified,
        activated: result.activated,
        credential: result.credential
      });
    } catch (error) {
      if (error instanceof CredentialVerificationError) {
        return reply.code(400).send({
          success: false,
          error: error.message
        });
      }

      request.log.error(
        { err: error },
        'Credential verification failed'
      );

      return reply.code(500).send({
        success: false,
        error: 'Credential verification is temporarily unavailable.'
      });
    }
  });

  app.get('/api/auth/me', async (request, reply) => {
    const principal = await requireAuthenticated(request, reply);

    if (!principal) return;

    return {
      success: true,
      authenticated: true,
      person: {
        id: principal.personId,
        displayName: principal.displayName
      },
      session: {
        id: principal.sessionId,
        expiresAt: principal.expiresAt
      }
    };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies?.veltrix_session;
    const principal = await getAuthenticatedPrincipal(request);

    if (token) {
      await revokeSession(token, 'user_logout');
    }

    if (principal) {
      await recordAuthenticationEvent({
        personId: principal.personId,
        credentialId: principal.credentialId,
        eventType: 'logout',
        outcome: 'success',
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        details: 'User ended the session.'
      });
    }

    reply.clearCookie('veltrix_session', cookieOptions);

    return {
      success: true,
      authenticated: false
    };
  });
};
