import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { Types } from 'mongoose';
import { z } from 'zod';

import { requireAuthenticated } from '../authentication/authentication.guard.js';
import { authorize } from '../authorization/authorization.service.js';
import type { Permission } from '../authorization/permission.types.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { createTenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';

import { getAcademicProgramme } from './academic-programme.service.js';
import {
  countAcademicCurricula,
  createAcademicCurriculum,
  getAcademicCurriculum,
  getAcademicCurriculumVersion,
  getAcademicCurriculumVersions,
  listAcademicCurricula,
  reviseAcademicCurriculum
} from './academic-curriculum.service.js';

import {
  createAcademicCurriculumSchema,
  reviseAcademicCurriculumSchema
} from './academic-curriculum.validation.js';

interface Options {
  allowedOrigins: string[];
}

type Data = Record<string, any>;

function csrf(request: FastifyRequest, origins: string[]) {
  if (request.headers.origin && !origins.includes(request.headers.origin)) {
    return false;
  }

  const cookie = request.cookies?.veltrix_csrf;
  const header = request.headers['x-csrf-token'];

  if (
    typeof cookie !== 'string' ||
    typeof header !== 'string' ||
    cookie.length < 40 ||
    header.length < 40
  ) {
    return false;
  }

  const left = Buffer.from(cookie);
  const right = Buffer.from(header);

  return left.length === right.length && timingSafeEqual(left, right);
}

function parse<T>(request: FastifyRequest, schema: z.ZodType<T>): T {
  if (
    !request.body ||
    typeof request.body !== 'object' ||
    Array.isArray(request.body)
  ) {
    throw new Error('A JSON object request body is required.');
  }

  return schema.parse(request.body);
}

function pagination(request: FastifyRequest) {
  const query = request.query as { limit?: string; skip?: string };
  const limit = Number(query.limit ?? 100);
  const skip = Number(query.skip ?? 0);

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 500 ||
    !Number.isInteger(skip) ||
    skip < 0
  ) {
    throw new Error('Invalid pagination.');
  }

  return { limit, skip };
}

function dto(value: any): any {
  if (Array.isArray(value)) return value.map(dto);
  if (!value) return value;

  const item = typeof value.toObject === 'function'
    ? value.toObject()
    : value;

  const result: Data = { ...item };

  for (const [key, field] of Object.entries(result)) {
    if (
      field &&
      typeof field === 'object' &&
      !Array.isArray(field) &&
      typeof (field as any).toHexString === 'function'
    ) {
      result[key] = String(field);
    } else if (Array.isArray(field)) {
      result[key] = field.map(entry =>
        entry &&
        typeof entry === 'object' &&
        typeof (entry as any).toHexString === 'function'
          ? String(entry)
          : entry
      );
    }
  }

  if (item._id) {
    result.id = String(item._id);
    result._id = String(item._id);
  }

  return result;
}

function sendError(reply: FastifyReply, value: unknown) {
  if (value instanceof z.ZodError) {
    return reply.code(400).send({
      success: false,
      code: 'INVALID_REQUEST',
      details: value.issues
    });
  }

  const message = value instanceof Error ? value.message : '';

  if (/duplicate key|already exists|E11000/i.test(message)) {
    return reply.code(409).send({
      success: false,
      code: 'CURRICULUM_CONFLICT',
      message
    });
  }

  if (/not found/i.test(message)) {
    return reply.code(404).send({
      success: false,
      code: 'CURRICULUM_RESOURCE_NOT_FOUND',
      message
    });
  }

  if (
    /valid |invalid |required|must |cannot |only |editable|retired|JSON object|pagination/i.test(message)
  ) {
    return reply.code(400).send({
      success: false,
      code: 'INVALID_CURRICULUM_REQUEST',
      message
    });
  }

  reply.log.error({ err: value }, 'Academic curriculum request failed');

  return reply.code(500).send({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'An internal server error occurred.'
  });
}

function isAcademicUnit(unit: any) {
  return unit.domain === 'academic_administration' ||
    unit.structureType === 'academic' ||
    [
      'faculty',
      'school',
      'college',
      'institute',
      'division',
      'academic_department',
      'programme_unit',
      'centre'
    ].includes(unit.unitType);
}

function auditRequest(request: FastifyRequest) {
  return {
    requestId: request.id,
    ipAddress: request.ip,
    userAgent: request.headers['user-agent'],
    method: request.method,
    path: request.url
  };
}

interface Access {
  personId: string;
  membershipId?: string;
  context: ReturnType<typeof createTenantContext>;
  programme?: any;
  curriculum?: any;
}

async function access(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: Permission,
  origins: string[],
  programmeId?: string,
  curriculumId?: string
): Promise<Access | null> {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;

  const params = request.params as { institutionId?: string };
  const institutionId = params.institutionId ?? '';

  if (
    !Types.ObjectId.isValid(institutionId) ||
    request.headers['x-institution-id'] !== institutionId
  ) {
    await reply.code(400).send({
      success: false,
      code: 'INSTITUTION_CONTEXT_MISMATCH'
    });
    return null;
  }

  const context = createTenantContext(institutionId);
  let curriculum: any;
  let programme: any;

  if (curriculumId) {
    curriculum = await getAcademicCurriculum(context, curriculumId);

    if (!curriculum) {
      await reply.code(404).send({
        success: false,
        code: 'CURRICULUM_NOT_FOUND'
      });
      return null;
    }

    programmeId = String(curriculum.programmeId);
  }

  if (programmeId) {
    if (!Types.ObjectId.isValid(programmeId)) {
      await reply.code(400).send({
        success: false,
        code: 'INVALID_PROGRAMME_ID'
      });
      return null;
    }

    programme = await getAcademicProgramme(context, programmeId);

    if (!programme) {
      await reply.code(404).send({
        success: false,
        code: 'PROGRAMME_NOT_FOUND'
      });
      return null;
    }
  }

  const query = request.query as Data;
  const requestedUnitId = query.organisationUnitId
    ? String(query.organisationUnitId)
    : undefined;

  const unitId = programme
    ? String(programme.organisationUnitId)
    : requestedUnitId;

  let campusId: string | undefined;

  if (unitId) {
    if (!Types.ObjectId.isValid(unitId)) {
      await reply.code(400).send({
        success: false,
        code: 'INVALID_ORGANISATION_UNIT_ID'
      });
      return null;
    }

    const unit = await new TenantRepository(
      OrganisationUnitModel,
      context
    ).findById(unitId);

    if (!unit || !isAcademicUnit(unit)) {
      await reply.code(404).send({
        success: false,
        code: 'ACADEMIC_UNIT_NOT_FOUND'
      });
      return null;
    }

    if (programme && String(unit._id) !== String(programme.organisationUnitId)) {
      await reply.code(404).send({
        success: false,
        code: 'ACADEMIC_UNIT_NOT_FOUND'
      });
      return null;
    }

    if (unit.campusId) {
      campusId = String(unit.campusId);

      const campus = await new TenantRepository(
        CampusModel,
        context
      ).findById(campusId);

      if (!campus) {
        await reply.code(404).send({
          success: false,
          code: 'ACADEMIC_UNIT_NOT_FOUND'
        });
        return null;
      }
    }
  }

  if (query.campusId && campusId && String(query.campusId) !== campusId) {
    await reply.code(404).send({
      success: false,
      code: 'ACADEMIC_CAMPUS_NOT_FOUND'
    });
    return null;
  }

  if (query.campusId && !campusId) {
    if (!Types.ObjectId.isValid(String(query.campusId))) {
      await reply.code(400).send({
        success: false,
        code: 'INVALID_CAMPUS_ID'
      });
      return null;
    }

    const campus = await new TenantRepository(
      CampusModel,
      context
    ).findById(String(query.campusId));

    if (!campus) {
      await reply.code(404).send({
        success: false,
        code: 'ACADEMIC_CAMPUS_NOT_FOUND'
      });
      return null;
    }

    campusId = String(campus._id);
  }

  const decision = await authorize({
    institutionId,
    personId: principal.personId,
    permission,
    ...(unitId ? { organisationUnitId: unitId } : {}),
    ...(campusId ? { campusId } : {})
  });

  if (!decision.allowed) {
    const scoped = Boolean(unitId || campusId);

    await reply.code(scoped ? 404 : 403).send({
      success: false,
      code: scoped
        ? 'ACADEMIC_RESOURCE_NOT_FOUND'
        : 'ACADEMIC_ACCESS_DENIED'
    });

    return null;
  }

  if (request.method !== 'GET' && !csrf(request, origins)) {
    await reply.code(403).send({
      success: false,
      code: 'CSRF_VALIDATION_FAILED',
      message: 'The security token is missing or invalid.'
    });
    return null;
  }

  return {
    personId: principal.personId,
    membershipId: decision.membershipId,
    context,
    ...(programme ? { programme } : {}),
    ...(curriculum ? { curriculum } : {})
  };
}

async function audit(
  request: FastifyRequest,
  auth: Access,
  resource: any,
  action: string
) {
  await recordAuditEvent(auth.context, {
    actorId: auth.personId,
    actorMembershipId: auth.membershipId,
    campusId: resource?.campusId
      ? String(resource.campusId)
      : auth.programme?.campusId
        ? String(auth.programme.campusId)
        : undefined,
    organisationUnitId: resource?.organisationUnitId
      ? String(resource.organisationUnitId)
      : auth.programme?.organisationUnitId
        ? String(auth.programme.organisationUnitId)
        : undefined,
    action,
    resourceType: 'academic_curriculum',
    resourceId: String(resource?._id ?? resource?.curriculumId),
    outcome: 'success',
    description: action.replaceAll('.', ' '),
    request: auditRequest(request)
  });
}

export const academicCurriculumRoutes: FastifyPluginAsync<Options> =
  async (app, options) => {
    const base =
      '/api/v1/institutions/:institutionId/academic-curricula';

    app.get(base, async (request, reply) => {
      const query = request.query as Data;

      const auth = await access(
        request,
        reply,
        'academic.curriculum.read',
        options.allowedOrigins,
        query.programmeId ? String(query.programmeId) : undefined
      );

      if (!auth) return;

      try {
        const { limit, skip } = pagination(request);

        const filter: Data = {};

        for (const key of [
          'programmeId',
          'organisationUnitId',
          'campusId',
          'status'
        ]) {
          if (query[key] !== undefined) {
            filter[key] = query[key];
          }
        }

        const [items, total] = await Promise.all([
          listAcademicCurricula(auth.context, filter, limit, skip),
          countAcademicCurricula(auth.context, filter)
        ]);

        return {
          success: true,
          items: dto(items),
          pagination: {
            limit,
            skip,
            returned: items.length,
            total,
            hasMore: skip + items.length < total
          }
        };
      } catch (error) {
        return sendError(reply, error);
      }
    });

    app.post(base, async (request, reply) => {
      const raw = request.body as Data | undefined;

      const auth = await access(
        request,
        reply,
        'academic.curriculum.manage',
        options.allowedOrigins,
        raw?.programmeId
      );

      if (!auth) return;

      try {
        const input = parse(request, createAcademicCurriculumSchema) as Data;
        const result = await createAcademicCurriculum(
          auth.context,
          auth.personId,
          input
        );

        await audit(
          request,
          auth,
          result.curriculum,
          'academic.curriculum.created'
        );

        return reply.code(201).send({
          success: true,
          item: dto(result.curriculum),
          version: dto(result.version)
        });
      } catch (error) {
        return sendError(reply, error);
      }
    });

    app.get(`${base}/:id`, async (request, reply) => {
      const id = (request.params as Data).id ?? '';

      const auth = await access(
        request,
        reply,
        'academic.curriculum.read',
        options.allowedOrigins,
        undefined,
        id
      );

      if (!auth) return;

      return {
        success: true,
        item: dto(auth.curriculum)
      };
    });

    app.patch(`${base}/:id`, async (request, reply) => {
      const id = (request.params as Data).id ?? '';

      const auth = await access(
        request,
        reply,
        'academic.curriculum.manage',
        options.allowedOrigins,
        undefined,
        id
      );

      if (!auth) return;

      try {
        const result = await reviseAcademicCurriculum(
          auth.context,
          auth.personId,
          id,
          parse(request, reviseAcademicCurriculumSchema) as Data
        );

        if (!result) {
          return reply.code(404).send({
            success: false,
            code: 'CURRICULUM_NOT_FOUND'
          });
        }

        await audit(
          request,
          auth,
          result.curriculum,
          'academic.curriculum.revised'
        );

        return {
          success: true,
          item: dto(result.curriculum),
          version: dto(result.version)
        };
      } catch (error) {
        return sendError(reply, error);
      }
    });

    app.get(`${base}/:id/versions`, async (request, reply) => {
      const id = (request.params as Data).id ?? '';

      const auth = await access(
        request,
        reply,
        'academic.curriculum.read',
        options.allowedOrigins,
        undefined,
        id
      );

      if (!auth) return;

      try {
        const { limit, skip } = pagination(request);

        const items = await getAcademicCurriculumVersions(
          auth.context,
          id,
          limit,
          skip
        );

        if (!items) {
          return reply.code(404).send({
            success: false,
            code: 'CURRICULUM_NOT_FOUND'
          });
        }

        return {
          success: true,
          items: dto(items),
          pagination: {
            limit,
            skip,
            returned: items.length
          }
        };
      } catch (error) {
        return sendError(reply, error);
      }
    });

    app.get(`${base}/:id/versions/:versionId`, async (request, reply) => {
      const params = request.params as Data;

      const auth = await access(
        request,
        reply,
        'academic.curriculum.read',
        options.allowedOrigins,
        undefined,
        params.id
      );

      if (!auth) return;

      try {
        const item = await getAcademicCurriculumVersion(
          auth.context,
          params.id,
          params.versionId
        );

        return item
          ? { success: true, item: dto(item) }
          : reply.code(404).send({
              success: false,
              code: 'CURRICULUM_VERSION_NOT_FOUND'
            });
      } catch (error) {
        return sendError(reply, error);
      }
    });
  };
