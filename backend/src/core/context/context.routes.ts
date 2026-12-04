import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Types } from 'mongoose';

import { login, AuthenticationError } from '../authentication/authentication.service.js';
import { getAuthenticatedPrincipal } from '../authentication/authentication.guard.js';
import { revokeSession } from '../sessions/session.service.js';
import { recordAuthenticationEvent } from '../authentication/authentication-event.service.js';
import { MembershipModel } from '../memberships/membership.model.js';
import { InstitutionModel } from '../institutions/institution.model.js';

interface ContextRouteOptions {
  production: boolean;
  allowedOrigins: string[];
}

const CSRF_COOKIE = 'veltrix_csrf';
const SESSION_COOKIE = 'veltrix_session';

function cookieSettings(production: boolean) {
  return {
    path: '/api',
    secure: production,
    sameSite: 'lax' as const
  };
}

function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && Types.ObjectId.isValid(value);
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  return left.length === right.length && timingSafeEqual(left, right);
}

function getOrCreateCsrfToken(
  request: FastifyRequest,
  reply: FastifyReply,
  production: boolean
): string {
  const existing = request.cookies?.[CSRF_COOKIE];

  if (
    typeof existing === 'string' &&
    /^[A-Za-z0-9_-]{40,60}$/.test(existing)
  ) {
    return existing;
  }

  const token = randomBytes(32).toString('base64url');

  reply.setCookie(CSRF_COOKIE, token, {
    ...cookieSettings(production),
    httpOnly: false,
    maxAge: 60 * 60 * 12
  });

  return token;
}

function csrfIsValid(
  request: FastifyRequest,
  allowedOrigins: string[]
): boolean {
  const origin = request.headers.origin;

  // Reject browser requests from origins that are not configured.
  if (origin && !allowedOrigins.includes(origin)) {
    return false;
  }

  const cookieToken = request.cookies?.[CSRF_COOKIE];
  const headerToken = request.headers['x-csrf-token'];

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length < 40 ||
    headerToken.length < 40
  ) {
    return false;
  }

  return safeEqual(cookieToken, headerToken);
}

async function getActiveMemberships(personId: string) {
  if (!isValidObjectId(personId)) return [];

  const now = new Date();

  return MembershipModel.find({
    personId: new Types.ObjectId(personId),
    status: 'active',
    validFrom: { $lte: now },
    $or: [
      { validUntil: { $exists: false } },
      { validUntil: null },
      { validUntil: { $gt: now } }
    ]
  })
    .select('_id institutionId campusId organisationUnitId membershipType roles scope status validFrom validUntil')
    .lean();
}

async function getInstitutionSummaries(personId: string) {
  const memberships = await getActiveMemberships(personId);

  const institutionIds = [
    ...new Set(memberships.map(item => item.institutionId.toString()))
  ];

  if (institutionIds.length === 0) {
    return { memberships: [], institutions: [] };
  }

  const institutions = await InstitutionModel.find({
    _id: {
      $in: institutionIds.map(id => new Types.ObjectId(id))
    },
    status: 'active'
  })
    .select('_id displayName legalName institutionCode institutionType status primaryTimezone primaryLanguage')
    .lean();

  const availableIds = new Set(
    institutions.map(item => item._id.toString())
  );

  const availableMemberships = memberships.filter(
    item => availableIds.has(item.institutionId.toString())
  );

  return {
    memberships: availableMemberships.map(item => ({
      id: item._id.toString(),
      institutionId: item.institutionId.toString(),
      campusId: item.campusId?.toString() ?? null,
      organisationUnitId: item.organisationUnitId?.toString() ?? null,
      membershipType: item.membershipType,
      roles: item.roles ?? [],
      scope: item.scope,
      status: item.status,
      validFrom: item.validFrom,
      validUntil: item.validUntil ?? null
    })),
    institutions: institutions.map(item => ({
      id: item._id.toString(),
      displayName: item.displayName,
      legalName: item.legalName,
      institutionCode: item.institutionCode,
      institutionType: item.institutionType,
      status: item.status,
      timezone: item.primaryTimezone,
      language: item.primaryLanguage
    }))
  };
}

export const contextRoutes: FastifyPluginAsync<ContextRouteOptions> =
  async (app, options) => {
    const cookieOptions = cookieSettings(options.production);

    app.get('/api/v1/session', async (request, reply) => {
      const principal = await getAuthenticatedPrincipal(request);

      if (!principal) {
        return {
          success: true,
          authenticated: false,
          person: null,
          session: null,
          institutions: [],
          memberships: [],
          csrfToken: null
        };
      }

      const csrfToken = getOrCreateCsrfToken(
        request,
        reply,
        options.production
      );

      const context = await getInstitutionSummaries(principal.personId);

      const requestedInstitutionId = request.headers['x-institution-id'];
      const selectedInstitution =
        typeof requestedInstitutionId === 'string'
          ? context.institutions.find(
              item => item.id === requestedInstitutionId
            ) ?? null
          : null;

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
        },
        institutions: context.institutions,
        memberships: context.memberships,
        selectedInstitution,
        csrfToken
      };
    });

    app.post('/api/v1/auth/login', {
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

      if (
        typeof body.email !== 'string' ||
        typeof body.password !== 'string' ||
        !body.email.trim() ||
        !body.password
      ) {
        return reply.code(400).send({
          success: false,
          code: 'INVALID_LOGIN_INPUT',
          message: 'A valid email address and password are required.'
        });
      }

      try {
        const result = await login({
          identifierType: 'email',
          identifier: body.email.trim(),
          password: body.password,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent']
        });

        const remainingSeconds = Math.max(
          1,
          Math.floor(
            (result.session.expiresAt.getTime() - Date.now()) / 1000
          )
        );

        reply.setCookie(
          SESSION_COOKIE,
          result.session.token,
          {
            ...cookieOptions,
            httpOnly: true,
            expires: result.session.expiresAt,
            maxAge: remainingSeconds
          }
        );

        // A fresh CSRF token is issued after successful authentication.
        reply.clearCookie(CSRF_COOKIE, cookieOptions);

        const csrfToken = randomBytes(32).toString('base64url');

        reply.setCookie(CSRF_COOKIE, csrfToken, {
          ...cookieOptions,
          httpOnly: false,
          maxAge: remainingSeconds
        });

        const context = await getInstitutionSummaries(result.person.id);

        let selectedInstitution = null;

        if (
          typeof body.institutionId === 'string' &&
          isValidObjectId(body.institutionId)
        ) {
          selectedInstitution =
            context.institutions.find(
              item => item.id === body.institutionId
            ) ?? null;
        }

        return reply.code(200).send({
          success: true,
          authenticated: true,
          person: result.person,
          session: {
            id: result.session.id,
            expiresAt: result.session.expiresAt
          },
          institutions: context.institutions,
          memberships: context.memberships,
          selectedInstitution,
          csrfToken
        });
      } catch (error) {
        if (error instanceof AuthenticationError) {
          return reply.code(401).send({
            success: false,
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid login credentials.'
          });
        }

        request.log.error(
          { err: error },
          'Versioned authentication login failed'
        );

        return reply.code(500).send({
          success: false,
          code: 'AUTHENTICATION_UNAVAILABLE',
          message: 'Authentication service is temporarily unavailable.'
        });
      }
    });

    app.get('/api/v1/auth/institutions', async (request, reply) => {
      const principal = await getAuthenticatedPrincipal(request);

      if (!principal) {
        return reply.code(401).send({
          success: false,
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.'
        });
      }

      const context = await getInstitutionSummaries(principal.personId);

      return {
        success: true,
        items: context.institutions,
        memberships: context.memberships
      };
    });

    app.post('/api/v1/auth/context', async (request, reply) => {
      const principal = await getAuthenticatedPrincipal(request);

      if (!principal) {
        return reply.code(401).send({
          success: false,
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.'
        });
      }

      if (!csrfIsValid(request, options.allowedOrigins)) {
        return reply.code(403).send({
          success: false,
          code: 'CSRF_VALIDATION_FAILED',
          message: 'The security token is missing or invalid.'
        });
      }

      const body =
        request.body &&
        typeof request.body === 'object' &&
        !Array.isArray(request.body)
          ? request.body as Record<string, unknown>
          : {};

      if (!isValidObjectId(body.institutionId)) {
        return reply.code(400).send({
          success: false,
          code: 'INVALID_INSTITUTION_ID',
          message: 'A valid institution identifier is required.'
        });
      }

      const context = await getInstitutionSummaries(principal.personId);

      const institution = context.institutions.find(
        item => item.id === body.institutionId
      );

      if (!institution) {
        return reply.code(403).send({
          success: false,
          code: 'INSTITUTION_ACCESS_DENIED',
          message: 'You do not have an active membership in this institution.'
        });
      }

      return {
        success: true,
        selectedInstitution: institution,
        institutionId: institution.id,
        csrfToken: request.cookies[CSRF_COOKIE]
      };
    });

    app.post('/api/v1/auth/logout', async (request, reply) => {
      if (!csrfIsValid(request, options.allowedOrigins)) {
        return reply.code(403).send({
          success: false,
          code: 'CSRF_VALIDATION_FAILED',
          message: 'The security token is missing or invalid.'
        });
      }

      const token = request.cookies?.[SESSION_COOKIE];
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

      reply.clearCookie(SESSION_COOKIE, cookieOptions);
      reply.clearCookie(CSRF_COOKIE, cookieOptions);

      return {
        success: true,
        authenticated: false
      };
    });
  };
