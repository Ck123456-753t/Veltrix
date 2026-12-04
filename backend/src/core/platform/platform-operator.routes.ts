import type {
  FastifyPluginAsync,
  FastifyRequest,
  FastifyReply
} from 'fastify';

import { z } from 'zod';

import {
  requirePlatformPermission
} from './platform-authentication.guard.js';

import {
  createPlatformOperator,
  getPlatformOperator,
  listPlatformOperators,
  PlatformOperatorError,
  reactivatePlatformOperator,
  suspendPlatformOperator,
  updatePlatformOperatorPermissions
} from './platform-operator.service.js';

const idSchema = z.string().regex(/^[a-f\d]{24}$/i);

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

function operatorId(request: FastifyRequest) {
  const params = request.params as { id?: string };
  const parsed = idSchema.safeParse(params.id);

  if (!parsed.success) {
    throw new PlatformOperatorError('Invalid operator ID.', 400);
  }

  return parsed.data;
}

async function requireOwner(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const principal = await requirePlatformPermission(
    request,
    reply,
    'platform.operators.manage'
  );

  if (!principal) return null;

  if (principal.role !== 'owner') {
    await reply.code(403).send({
      success: false,
      error: 'Only the platform owner can manage platform operators.'
    });

    return null;
  }

  return principal;
}

function handleError(
  error: unknown,
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (error instanceof PlatformOperatorError) {
    return reply.code(error.statusCode).send({
      success: false,
      error: error.message
    });
  }

  request.log.error(
    { err: error },
    'Platform operator operation failed'
  );

  return reply.code(500).send({
    success: false,
    error: 'The operator operation could not be completed.'
  });
}

export const platformOperatorRoutes: FastifyPluginAsync =
  async app => {
    app.get('/api/platform/operators', async (request, reply) => {
      const principal = await requireOwner(request, reply);
      if (!principal) return;

      try {
        const query = request.query as {
          search?: string;
          status?: string;
          limit?: string;
          skip?: string;
        };

        const status = query.status
          ? z.enum(['active', 'suspended']).parse(query.status)
          : undefined;

        const limit = query.limit === undefined
          ? 25
          : Number(query.limit);

        const skip = query.skip === undefined
          ? 0
          : Number(query.skip);

        const result = await listPlatformOperators({
          search: query.search,
          status,
          limit,
          skip
        });

        return {
          success: true,
          ...result
        };
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.code(400).send({
            success: false,
            error: 'Invalid operator query.'
          });
        }

        return handleError(error, request, reply);
      }
    });

    app.get('/api/platform/operators/:id', async (request, reply) => {
      const principal = await requireOwner(request, reply);
      if (!principal) return;

      try {
        const operator = await getPlatformOperator(operatorId(request));

        return {
          success: true,
          operator
        };
      } catch (error) {
        return handleError(error, request, reply);
      }
    });

    app.post('/api/platform/operators', async (request, reply) => {
      const principal = await requireOwner(request, reply);
      if (!principal) return;

      try {
        const operator = await createPlatformOperator(
          request.body,
          actorContext(request, principal.accountId)
        );

        return reply.code(201).send({
          success: true,
          operator
        });
      } catch (error) {
        return handleError(error, request, reply);
      }
    });

    app.patch(
      '/api/platform/operators/:id/permissions',
      async (request, reply) => {
        const principal = await requireOwner(request, reply);
        if (!principal) return;

        try {
          const operator = await updatePlatformOperatorPermissions(
            operatorId(request),
            request.body,
            actorContext(request, principal.accountId)
          );

          return {
            success: true,
            operator,
            sessionsRevoked: true
          };
        } catch (error) {
          return handleError(error, request, reply);
        }
      }
    );

    app.post(
      '/api/platform/operators/:id/suspend',
      async (request, reply) => {
        const principal = await requireOwner(request, reply);
        if (!principal) return;

        const parsed = reasonSchema.safeParse(request.body);

        if (!parsed.success) {
          return reply.code(400).send({
            success: false,
            error: 'A suspension reason of 5–2000 characters is required.'
          });
        }

        try {
          const operator = await suspendPlatformOperator(
            operatorId(request),
            parsed.data.reason,
            actorContext(request, principal.accountId)
          );

          return {
            success: true,
            operator,
            sessionsRevoked: true
          };
        } catch (error) {
          return handleError(error, request, reply);
        }
      }
    );

    app.post(
      '/api/platform/operators/:id/reactivate',
      async (request, reply) => {
        const principal = await requireOwner(request, reply);
        if (!principal) return;

        try {
          const operator = await reactivatePlatformOperator(
            operatorId(request),
            actorContext(request, principal.accountId)
          );

          return {
            success: true,
            operator
          };
        } catch (error) {
          return handleError(error, request, reply);
        }
      }
    );
  };
