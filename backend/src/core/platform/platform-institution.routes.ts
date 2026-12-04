import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';

import {
  requirePlatformPermission
} from './platform-authentication.guard.js';

import {
  approveInstitutionApplication,
  getPlatformInstitution,
  InstitutionLifecycleError,
  listInstitutionApplications,
  reactivateInstitution,
  rejectInstitutionApplication,
  suspendInstitution
} from './platform-institution.service.js';

const idSchema = z.string().refine(value =>
  /^[a-f\d]{24}$/i.test(value)
);

const reasonSchema = z.object({
  reason: z.string().trim().min(5).max(2000)
}).strict();

function actorContext(request: FastifyRequest, accountId: string) {
  return {
    accountId,
    ipAddress: request.ip,
    userAgent: request.headers['user-agent']
  };
}

function requestId(request: FastifyRequest) {
  const params = request.params as { id?: string };
  const parsed = idSchema.safeParse(params.id);

  if (!parsed.success) {
    throw new InstitutionLifecycleError('Invalid institution ID.', 400);
  }

  return parsed.data;
}

function handleError(error: unknown, request: FastifyRequest, reply: any) {
  if (error instanceof InstitutionLifecycleError) {
    return reply.code(error.statusCode).send({
      success: false,
      error: error.message
    });
  }

  request.log.error({ err: error }, 'Platform institution operation failed');

  return reply.code(500).send({
    success: false,
    error: 'The institution operation could not be completed.'
  });
}

export const platformInstitutionRoutes: FastifyPluginAsync = async app => {
  app.get('/api/platform/institutions', async (request, reply) => {
    const principal = await requirePlatformPermission(
      request, reply, 'platform.institutions.read'
    );
    if (!principal) return;

    try {
      const query = request.query as {
        status?: string;
        search?: string;
        limit?: string;
        skip?: string;
      };

      const statusSchema = z.enum([
        'pending', 'active', 'rejected', 'suspended', 'archived'
      ]);

      const status = query.status
        ? statusSchema.parse(query.status)
        : undefined;

      const limit = query.limit === undefined ? 25 : Number(query.limit);
      const skip = query.skip === undefined ? 0 : Number(query.skip);

      const result = await listInstitutionApplications({
        status,
        search: query.search,
        limit,
        skip
      });

      return { success: true, ...result };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          error: 'Invalid institution query.'
        });
      }
      return handleError(error, request, reply);
    }
  });

  app.get('/api/platform/institutions/:id', async (request, reply) => {
    const principal = await requirePlatformPermission(
      request, reply, 'platform.institutions.read'
    );
    if (!principal) return;

    try {
      const institution = await getPlatformInstitution(requestId(request));
      return { success: true, institution };
    } catch (error) {
      return handleError(error, request, reply);
    }
  });

  app.post('/api/platform/institutions/:id/approve', async (request, reply) => {
    const principal = await requirePlatformPermission(
      request, reply, 'platform.institutions.approve'
    );
    if (!principal) return;

    try {
      const institution = await approveInstitutionApplication(
        requestId(request),
        actorContext(request, principal.accountId)
      );

      return { success: true, institution };
    } catch (error) {
      return handleError(error, request, reply);
    }
  });

  app.post('/api/platform/institutions/:id/reject', async (request, reply) => {
    const principal = await requirePlatformPermission(
      request, reply, 'platform.institutions.reject'
    );
    if (!principal) return;

    const parsed = reasonSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        success: false,
        error: 'A rejection reason of 5–2000 characters is required.'
      });
    }

    try {
      const institution = await rejectInstitutionApplication(
        requestId(request),
        parsed.data.reason,
        actorContext(request, principal.accountId)
      );

      return { success: true, institution };
    } catch (error) {
      return handleError(error, request, reply);
    }
  });

  app.post('/api/platform/institutions/:id/suspend', async (request, reply) => {
    const principal = await requirePlatformPermission(
      request, reply, 'platform.institutions.suspend'
    );
    if (!principal) return;

    const parsed = reasonSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        success: false,
        error: 'A suspension reason of 5–2000 characters is required.'
      });
    }

    try {
      const institution = await suspendInstitution(
        requestId(request),
        parsed.data.reason,
        actorContext(request, principal.accountId)
      );

      return { success: true, institution };
    } catch (error) {
      return handleError(error, request, reply);
    }
  });

  app.post('/api/platform/institutions/:id/reactivate', async (request, reply) => {
    const principal = await requirePlatformPermission(
      request, reply, 'platform.institutions.activate'
    );
    if (!principal) return;

    try {
      const institution = await reactivateInstitution(
        requestId(request),
        actorContext(request, principal.accountId)
      );

      return { success: true, institution };
    } catch (error) {
      return handleError(error, request, reply);
    }
  });
};
