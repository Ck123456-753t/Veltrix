import type { FastifyPluginAsync } from 'fastify';

import {
  platformLogin,
  PlatformAuthenticationError,
  revokePlatformSession
} from './platform-authentication.service.js';

import {
  getPlatformPrincipal,
  requirePlatformPrincipal
} from './platform-authentication.guard.js';

interface PlatformAuthenticationRouteOptions {
  production: boolean;
}

export const platformAuthenticationRoutes: FastifyPluginAsync<
  PlatformAuthenticationRouteOptions
> = async (app, options) => {
  const cookieOptions = {
    path: '/api',
    httpOnly: true,
    secure: options.production,
    sameSite: 'lax' as const
  };

  app.post('/api/platform/auth/login', {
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
      const result = await platformLogin({
        email: body.email,
        password: body.password,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent']
      });

      const maxAge = Math.max(
        1,
        Math.floor(
          (result.session.expiresAt.getTime() - Date.now()) / 1000
        )
      );

      reply.setCookie(
        'veltrix_platform_session',
        result.session.token,
        {
          ...cookieOptions,
          expires: result.session.expiresAt,
          maxAge
        }
      );

      return reply.code(200).send({
        success: true,
        authenticated: true,
        account: result.account,
        session: {
          id: result.session.id,
          expiresAt: result.session.expiresAt
        }
      });
    } catch (error) {
      if (error instanceof PlatformAuthenticationError) {
        return reply.code(401).send({
          success: false,
          error: 'Invalid login credentials.'
        });
      }

      request.log.error({ err: error }, 'Platform login failed');

      return reply.code(500).send({
        success: false,
        error: 'Platform authentication is temporarily unavailable.'
      });
    }
  });

  app.get('/api/platform/auth/me', async (request, reply) => {
    const principal = await requirePlatformPrincipal(request, reply);

    if (!principal) return;

    return {
      success: true,
      authenticated: true,
      account: {
        id: principal.accountId,
        displayName: principal.displayName,
        email: principal.email,
        role: principal.role,
        permissions: principal.permissions
      },
      session: {
        id: principal.sessionId,
        expiresAt: principal.expiresAt
      }
    };
  });

  app.post('/api/platform/auth/logout', async (request, reply) => {
    const token = request.cookies?.veltrix_platform_session;
    const principal = await getPlatformPrincipal(request);

    if (token) {
      await revokePlatformSession(token);
    }

    reply.clearCookie(
      'veltrix_platform_session',
      cookieOptions
    );

    return {
      success: true,
      authenticated: false,
      sessionEnded: Boolean(principal || token)
    };
  });
};
