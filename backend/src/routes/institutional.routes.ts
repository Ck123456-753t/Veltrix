import { z } from 'zod';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { Types } from 'mongoose';

import { requireAuthenticated } from '../core/authentication/authentication.guard.js';
import { authorize } from '../core/authorization/authorization.service.js';
import type { Permission } from '../core/authorization/permission.types.js';
import { createTenantContext } from '../core/tenancy/tenant-context.js';
import {
  campusSchema,
  updateCampusSchema,
  organisationUnitSchema,
  updateOrganisationUnitSchema,
  membershipSchema,
  updateMembershipSchema
} from '../core/institutions/institutional.validation.js';


import {
  registerInstitution,
  findInstitutionById,
  findInstitutionByTenantKey
} from '../core/institutions/institution.service.js';

import {
  createCampus, listCampuses, updateCampus
} from '../core/campuses/campus.service.js';
import { campusRepository } from '../core/campuses/campus.service.js';

import {
  createOrganisationUnit, listOrganisationUnits, updateOrganisationUnit
} from '../core/organisation/organisation.service.js';
import { organisationRepository } from '../core/organisation/organisation.service.js';

import {
  createMembership, listMemberships, membershipRepository, updateMembership
} from '../core/memberships/membership.service.js';
import { canChangeGovernanceRegistryRole } from '../core/memberships/membership.validation.js';

import {
  createConfigurationVersion,
  activateConfigurationVersion,
  getActiveConfiguration
} from '../core/configuration/institution-config.service.js';

import {
  listAuditEvents,
  recordAuditEvent
} from '../core/audit/audit.service.js';

import {
  createRestructuringProposal,
  listRestructuringProposals,
  reviewRestructuringProposal,
  approveRestructuringProposal,
  rejectRestructuringProposal,
  listRestructuringHistory
} from '../core/organisation-restructuring/restructuring.service.js';


function errorResponse(reply: FastifyReply, error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const conflict = /already exists|duplicate|concurrent/i.test(message);

  if (conflict) {
    return reply.code(409).send({
      success: false,
      error: 'The requested resource conflicts with existing institutional data.'
    });
  }

  const clientError =
    /^Invalid request body:/i.test(message) ||
    /^Invalid institution application:/i.test(message) ||
    /does not belong to this institution|must belong to the same campus|must inherit or specify its parent campus|campus mismatch|cannot be its own|hierarchy cycle|hierarchy contains|unable to resolve the organisational hierarchy|must be after|is invalid|not found in this institution|cannot be moved|cannot be its own parent|valid resource identifier|JSON object request body|Invalid pagination|Academic Organisation units must use/i.test(message);

  if (clientError) {
    return reply.code(400).send({
      success: false,
      error: message
    });
  }

  requestLogError(error);
  return reply.code(500).send({
    success: false,
    error: 'An internal server error occurred.'
  });
}

function requestLogError(error: unknown) {
  // Replace with the configured structured logger when available.
  // Never send internal exception details to API clients.
  if (process.env.NODE_ENV !== 'production') {
    console.error(error);
  }
}

function body(request: FastifyRequest): Record<string, unknown> {
  if (
    !request.body ||
    typeof request.body !== 'object' ||
    Array.isArray(request.body)
  ) {
    throw new Error('A JSON object request body is required.');
  }

  return request.body as Record<string, unknown>;
}

function validatedBody(
  request: FastifyRequest,
  schema: z.ZodType
): Record<string, unknown> {
  const parsed = schema.safeParse(body(request));

  if (!parsed.success) {
    const details = parsed.error.issues
      .map(issue => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');

    throw new Error(`Invalid request body: ${details}`);
  }

  return parsed.data as Record<string, unknown>;
}

function resourceId(request: FastifyRequest): string {
  const params = request.params as { id?: string };

  if (!params.id || !Types.ObjectId.isValid(params.id)) {
    throw new Error('A valid resource identifier is required.');
  }

  return params.id;
}

function page(request: FastifyRequest) {
  const query = request.query as { limit?: string; skip?: string };
  const limit = Number(query.limit ?? 100);
  const skip = Number(query.skip ?? 0);

  if (
    !Number.isInteger(limit) || limit < 1 || limit > 500 ||
    !Number.isInteger(skip) || skip < 0
  ) {
    throw new Error('Invalid pagination. Limit must be 1–500 and skip must be non-negative.');
  }

  return { limit, skip };
}

type InstitutionalScope = {
  campusId?: string;
  organisationUnitId?: string;
};

async function institutionalAccess(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: Permission,
  scope: InstitutionalScope = {}
) {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;

  const header = request.headers['x-institution-id'];
  const institutionId = typeof header === 'string' ? header : '';

  if (!Types.ObjectId.isValid(institutionId)) {
    await reply.code(400).send({
      success: false,
      error: 'A valid x-institution-id header is required.'
    });
    return null;
  }

  const decision = await authorize({
    institutionId,
    personId: principal.personId,
    permission,
    ...(scope.campusId ? { campusId: scope.campusId } : {}),
    ...(scope.organisationUnitId
      ? { organisationUnitId: scope.organisationUnitId }
      : {})
  });

  if (!decision.allowed) {
    await reply.code(403).send({
      success: false,
      error: 'You do not have the required institutional permission.',
      reason: decision.reason
    });
    return null;
  }

  return {
    personId: principal.personId,
    institutionId,
    membershipId: decision.membershipId,
    context: createTenantContext(institutionId)
  };
}

async function hasGovernanceRegistryManagement(access: {
  personId: string;
  institutionId: string;
}): Promise<boolean> {
  const decision = await authorize({
    institutionId: access.institutionId,
    personId: access.personId,
    permission: 'governance.office.manage'
  });
  return decision.allowed;
}


async function scopedResourceAccess(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: Permission,
  resourceType: 'campus' | 'organisation_unit'
) {
  const header = request.headers['x-institution-id'];
  const institutionId = typeof header === 'string' ? header : '';

  if (!Types.ObjectId.isValid(institutionId)) {
    await reply.code(400).send({
      success: false,
      error: 'A valid x-institution-id header is required.'
    });
    return null;
  }

  const id = resourceId(request);
  const context = createTenantContext(institutionId);

  const resource = resourceType === 'campus'
    ? await campusRepository(context).findById(id)
    : await organisationRepository(context).findById(id);

  if (!resource) {
    await reply.code(404).send({
      success: false,
      error: 'Resource not found in this institution.'
    });
    return null;
  }

  const scope: InstitutionalScope = resourceType === 'campus'
    ? { campusId: String(resource._id) }
    : {
        organisationUnitId: String(resource._id),
        ...(resource.campusId
          ? { campusId: String(resource.campusId) }
          : {})
      };

  const access = await institutionalAccess(
    request,
    reply,
    permission,
    scope
  );

  return access ? { access, resource } : null;
}

type AuditAccess = {
  personId: string;
  membershipId?: string;
  context: ReturnType<typeof createTenantContext>;
};

async function auditMutation(
  access: AuditAccess,
  request: FastifyRequest,
  resource: Record<string, unknown>,
  action: string,
  resourceType: string,
  description: string,
  after?: Record<string, unknown>
): Promise<void> {
  const resourceId = String(resource._id ?? '');

  if (!Types.ObjectId.isValid(resourceId)) {
    throw new Error('Cannot audit a mutation without a valid resource identifier.');
  }

  const campusId = resource.campusId
    ? String(resource.campusId)
    : undefined;

  const organisationUnitId = resource.organisationUnitId
    ? String(resource.organisationUnitId)
    : undefined;

  const document = typeof resource.toObject === 'function'
    ? (resource.toObject as () => Record<string, unknown>)()
    : resource;

  await recordAuditEvent(access.context, {
    actorId: access.personId,
    actorMembershipId: access.membershipId,
    campusId,
    organisationUnitId,
    action,
    resourceType,
    resourceId,
    outcome: 'success',
    description,
    changes: {
      after: after ?? document
    },
    request: {
      requestId: request.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
      method: request.method,
      path: request.url
    }
  });
}

export const institutionalRoutes: FastifyPluginAsync = async (app) => {

  // Public onboarding. Registration never grants administrator access.
  app.post('/api/institutions/register', async (request, reply) => {
    try {
      const institution = await registerInstitution(body(request));

      return reply.code(201).send({
        success: true,
        institution: {
          id: institution._id.toString(),
          tenantKey: institution.tenantKey,
          displayName: institution.displayName,
          status: institution.status
        },
        message: 'Institution application submitted for review.'
      });
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.get('/api/institutions/by-tenant/:tenantKey', async (request, reply) => {
    try {
      const params = request.params as { tenantKey: string };
      const institution = await findInstitutionByTenantKey(params.tenantKey);

      if (!institution) {
        return reply.code(404).send({
          success: false,
          error: 'Institution not found.'
        });
      }

      return {
        success: true,
        institution: {
          id: institution._id.toString(),
          tenantKey: institution.tenantKey,
          displayName: institution.displayName,
          institutionType: institution.institutionType,
          countryCode: institution.countryCode,
          status: institution.status
        }
      };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.get('/api/institution', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'institution.read');
    if (!access) return;

    try {
      const institution = await findInstitutionById(access.institutionId);

      if (!institution) {
        return reply.code(404).send({ success: false, error: 'Institution not found.' });
      }

      return { success: true, institution };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  // Campuses
  app.get('/api/institution/campuses', async (request, reply) => {
    const query = request.query as { campusId?: string };

    try {
      let access;
      let campuses;

      if (query.campusId) {
        if (!Types.ObjectId.isValid(query.campusId)) {
          return reply.code(400).send({
            success: false,
            error: 'A valid campusId is required.'
          });
        }

        const scoped = await institutionalAccess(
          request, reply, 'campus.read',
          { campusId: query.campusId }
        );
        if (!scoped) return;

        const campus = await campusRepository(scoped.context)
          .findById(query.campusId);

        campuses = campus ? [campus] : [];
      } else {
        access = await institutionalAccess(request, reply, 'campus.read');
        if (!access) return;

        const { limit, skip } = page(request);
        campuses = await listCampuses(access.context, limit, skip);
      }

      return { success: true, campuses };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.post('/api/institution/campuses', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'campus.manage');
    if (!access) return;

    try {
      const campus = await createCampus(access.context, validatedBody(request, campusSchema));

      await auditMutation(
        access, request, campus as unknown as Record<string, unknown>,
        'campus.created', 'campus', 'Campus created'
      );

      return reply.code(201).send({ success: true, campus });
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.patch('/api/institution/campuses/:id', async (request, reply) => {
    try {
      const scoped = await scopedResourceAccess(
        request, reply, 'campus.manage', 'campus'
      );
      if (!scoped) return;

      const { access, resource: existingCampus } = scoped;
      const campus = await updateCampus(
        access.context,
        resourceId(request),
        validatedBody(request, updateCampusSchema)
      );

      await auditMutation(
        access, request, campus as unknown as Record<string, unknown>,
        'campus.updated', 'campus', 'Campus updated'
      );

      return { success: true, campus };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  // Organisational hierarchy
  app.get('/api/institution/organisation-units', async (request, reply) => {
    const query = request.query as {
      campusId?: string;
      organisationUnitId?: string;
      parentUnitId?: string;
      domain?: string;
      status?: string;
    };

    try {
      const filter: Record<string, unknown> = {};

      if (query.campusId && !Types.ObjectId.isValid(query.campusId)) {
        return reply.code(400).send({
          success: false,
          error: 'A valid campusId is required.'
        });
      }

      if (
        query.organisationUnitId &&
        !Types.ObjectId.isValid(query.organisationUnitId)
      ) {
        return reply.code(400).send({
          success: false,
          error: 'A valid organisationUnitId is required.'
        });
      }

      if (query.organisationUnitId) {
        const header = request.headers['x-institution-id'];
        const institutionId = typeof header === 'string' ? header : '';

        if (!Types.ObjectId.isValid(institutionId)) {
          return reply.code(400).send({
            success: false,
            error: 'A valid x-institution-id header is required.'
          });
        }

        const context = createTenantContext(institutionId);
        const unit = await organisationRepository(context)
          .findById(query.organisationUnitId);

        if (!unit) {
          return reply.code(404).send({
            success: false,
            error: 'Organisational unit not found in this institution.'
          });
        }

        const access = await institutionalAccess(
          request, reply, 'organisation.read',
          {
            organisationUnitId: String(unit._id),
            ...(unit.campusId
              ? { campusId: String(unit.campusId) }
              : {})
          }
        );
        if (!access) return;

        filter._id = unit._id;
      } else {
        const access = await institutionalAccess(
          request, reply, 'organisation.read',
          query.campusId ? { campusId: query.campusId } : {}
        );
        if (!access) return;

        if (query.campusId) filter.campusId = query.campusId;
      }

      if (query.parentUnitId) {
        if (!Types.ObjectId.isValid(query.parentUnitId)) {
          return reply.code(400).send({
            success: false,
            error: 'A valid parentUnitId is required.'
          });
        }
        filter.parentUnitId = query.parentUnitId;
      }

      if (query.domain) filter.domain = query.domain;
      if (query.status) filter.status = query.status;

      const { limit, skip } = page(request);
      const header = request.headers['x-institution-id'] as string;
      const organisationUnits = await listOrganisationUnits(
        createTenantContext(header), filter, limit, skip
      );

      return { success: true, organisationUnits };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.post('/api/institution/organisation-units', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'organisation.manage');
    if (!access) return;

    try {
      const organisationUnit = await createOrganisationUnit(
        access.context, validatedBody(request, organisationUnitSchema)
      );

      await auditMutation(
        access, request,
        organisationUnit as unknown as Record<string, unknown>,
        'organisation_unit.created',
        'organisation_unit',
        'Organisational unit created'
      );

      return reply.code(201).send({ success: true, organisationUnit });
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.patch('/api/institution/organisation-units/:id', async (request, reply) => {
    try {
      const scoped = await scopedResourceAccess(
        request, reply, 'organisation.manage', 'organisation_unit'
      );
      if (!scoped) return;

      const { access, resource: existingUnit } = scoped;
      const organisationUnit = await updateOrganisationUnit(
        access.context, resourceId(request),
        validatedBody(request, updateOrganisationUnitSchema)
      );

      await auditMutation(
        access, request,
        organisationUnit as unknown as Record<string, unknown>,
        'organisation_unit.updated',
        'organisation_unit',
        'Organisational unit updated'
      );

      return { success: true, organisationUnit };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  // Institutional memberships
  app.get('/api/institution/memberships', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'membership.read');
    if (!access) return;

    try {
      const { limit, skip } = page(request);
      const query = request.query as {
        personId?: string;
        campusId?: string;
        organisationUnitId?: string;
        status?: string;
      };

      const filter: Record<string, unknown> = {};

      for (const key of [
        'personId', 'campusId', 'organisationUnitId', 'status'
      ] as const) {
        if (query[key]) filter[key] = query[key];
      }

      const memberships = await listMemberships(
        access.context, filter, limit, skip
      );

      return { success: true, memberships };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.post('/api/institution/memberships', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'membership.manage');
    if (!access) return;

    try {
      const input = validatedBody(request, membershipSchema);
      const roles = Array.isArray(input.roles) ? input.roles.map(String) : [];
      if (!canChangeGovernanceRegistryRole([], roles, await hasGovernanceRegistryManagement(access))) {
        return reply.code(403).send({
          success: false,
          error: 'Governance registry administration can only be assigned by an authorized governance registry administrator.'
        });
      }
      input.assignedBy = access.personId;

      const membership = await createMembership(access.context, input);

      await auditMutation(
        access, request, membership as unknown as Record<string, unknown>,
        'membership.created', 'membership', 'Institutional membership created'
      );

      return reply.code(201).send({ success: true, membership });
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.patch('/api/institution/memberships/:id', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'membership.manage');
    if (!access) return;

    try {
      const id = resourceId(request);
      const changes = validatedBody(request, updateMembershipSchema);
      if (changes.roles !== undefined) {
        const current = await membershipRepository(access.context).findById(id);
        const currentRoles = Array.isArray(current?.roles) ? current.roles.map(String) : [];
        const nextRoles = Array.isArray(changes.roles) ? changes.roles.map(String) : [];
        if (!canChangeGovernanceRegistryRole(currentRoles, nextRoles, await hasGovernanceRegistryManagement(access))) {
          return reply.code(403).send({
            success: false,
            error: 'Governance registry administration can only be changed by an authorized governance registry administrator.'
          });
        }
      }
      const membership = await updateMembership(
        access.context, id, changes
      );

      await auditMutation(
        access, request, membership as unknown as Record<string, unknown>,
        'membership.updated', 'membership', 'Institutional membership updated'
      );

      return { success: true, membership };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  // Configuration versioning and approval
  app.get('/api/institution/configuration/active', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'configuration.read');
    if (!access) return;

    try {
      const configuration = await getActiveConfiguration(access.context);
      return { success: true, configuration };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.post('/api/institution/configuration/versions', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'configuration.manage');
    if (!access) return;

    try {
      const input = body(request);

      if (
        !input.settings ||
        typeof input.settings !== 'object' ||
        Array.isArray(input.settings)
      ) {
        throw new Error('Configuration settings must be a JSON object.');
      }

      const effectiveFrom = input.effectiveFrom
        ? new Date(String(input.effectiveFrom))
        : undefined;

      if (effectiveFrom && Number.isNaN(effectiveFrom.getTime())) {
        throw new Error('Invalid configuration effective date.');
      }

      const configuration = await createConfigurationVersion(access.context, {
        settings: input.settings as Record<string, unknown>,
        createdBy: access.personId,
        changeSummary: typeof input.changeSummary === 'string'
          ? input.changeSummary
          : undefined,
        effectiveFrom
      });

      await auditMutation(
        access, request,
        configuration as unknown as Record<string, unknown>,
        'configuration.version_created',
        'institution_configuration',
        'Institution configuration version created',
        {
          version: configuration.version,
          status: configuration.status,
          changeSummary: configuration.changeSummary
        }
      );

      return reply.code(201).send({ success: true, configuration });
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  app.post('/api/institution/configuration/versions/:id/activate', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'configuration.approve');
    if (!access) return;

    try {
      const configuration = await activateConfigurationVersion(
        access.context, resourceId(request)
      );

      await auditMutation(
        access, request,
        configuration as unknown as Record<string, unknown>,
        'configuration.activated',
        'institution_configuration',
        'Institution configuration version activated',
        {
          version: configuration?.version,
          status: configuration?.status
        }
      );

      return { success: true, configuration };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  // Audit retrieval is read-only through the API.
  app.get('/api/institution/audit-events', async (request, reply) => {
    const access = await institutionalAccess(request, reply, 'audit.read');
    if (!access) return;

    try {
      const { limit, skip } = page(request);
      const query = request.query as {
        actorId?: string;
        resourceType?: string;
        resourceId?: string;
        action?: string;
        outcome?: 'success' | 'failure' | 'denied';
        from?: string;
        to?: string;
      };

      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;

      if (
        (from && Number.isNaN(from.getTime())) ||
        (to && Number.isNaN(to.getTime()))
      ) {
        throw new Error('Audit date filters must be valid dates.');
      }

      const events = await listAuditEvents(access.context, {
        actorId: query.actorId,
        resourceType: query.resourceType,
        resourceId: query.resourceId,
        action: query.action,
        outcome: query.outcome,
        from,
        to
      }, limit, skip);

      return { success: true, events };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

  // Academic Organisation frontend compatibility adapter.
  // All records remain in the shared, tenant-scoped OrganisationUnit collection.

  function academicUnitDto(unit: any) {
    const value = typeof unit?.toObject === 'function'
      ? unit.toObject()
      : unit;

    return {
      ...value,
      id: String(value._id),
      _id: String(value._id),
      campusId: value.campusId ? String(value.campusId) : null,
      parentUnitId: value.parentUnitId ? String(value.parentUnitId) : null,
      headMembershipId: value.headMembershipId
        ? String(value.headMembershipId)
        : null
    };
  }

  async function academicInstitutionAccess(
    request: FastifyRequest,
    reply: FastifyReply,
    permission: Permission
  ) {
    const params = request.params as { institutionId?: string };
    const pathInstitutionId = params.institutionId ?? '';
    const headerInstitutionId = request.headers['x-institution-id'];
    const headerId = typeof headerInstitutionId === 'string'
      ? headerInstitutionId
      : '';

    if (
      !Types.ObjectId.isValid(pathInstitutionId) ||
      !Types.ObjectId.isValid(headerId) ||
      pathInstitutionId !== headerId
    ) {
      await reply.code(400).send({
        success: false,
        error: 'The institution path and x-institution-id header must match.'
      });
      return null;
    }

    return institutionalAccess(request, reply, permission);
  }

  app.get(
    '/api/v1/institutions/:institutionId/academic-units',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'academic.organisation.read'
      );
      if (!access) return;

      try {
        const { limit, skip } = page(request);

        const academicFilter = {
          $or: [
            { domain: 'academic_administration' },
            { structureType: 'academic' },
            {
              unitType: {
                $in: [
                  'faculty', 'school', 'college', 'institute',
                  'division', 'academic_department', 'programme_unit',
                  'centre'
                ]
              }
            }
          ]
        };

        // Filter before pagination so unrelated units cannot hide
        // academic records from later pages.
        const [academicUnits, total] = await Promise.all([
          listOrganisationUnits(access.context, academicFilter, limit, skip),
          organisationRepository(access.context).count(academicFilter)
        ]);

        return {
          success: true,
          items: academicUnits.map(academicUnitDto),
          pagination: {
            limit,
            skip,
            returned: academicUnits.length,
            total,
            hasMore: skip + academicUnits.length < total
          }
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.post(
    '/api/v1/institutions/:institutionId/academic-units',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'academic.organisation.manage'
      );
      if (!access) return;

      try {
        const input = validatedBody(request, organisationUnitSchema);
        const academicUnitTypes: string[] = [
          'faculty', 'school', 'college', 'institute',
          'division', 'academic_department', 'programme_unit', 'centre'
        ];

        if (
          input.domain !== 'academic_administration' &&
          input.structureType !== 'academic' &&
          !academicUnitTypes.includes(String(input.unitType))
        ) {
          throw new Error(
            'Academic Organisation units must use an academic domain, structure, or unit type.'
          );
        }

        const created = await createOrganisationUnit(access.context, input);

        await auditMutation(
          access,
          request,
          created as unknown as Record<string, unknown>,
          'academic_organisation.unit_created',
          'organisation_unit',
          'Academic Organisation unit created'
        );

        return reply.code(201).send({
          success: true,
          item: academicUnitDto(created)
        });
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.patch(
    '/api/v1/institutions/:institutionId/academic-units/:id',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'academic.organisation.manage'
      );
      if (!access) return;

      try {
        const id = resourceId(request);
        const current = await organisationRepository(access.context).findById(id);

        if (
          !current ||
          (
            current.domain !== 'academic_administration' &&
            current.structureType !== 'academic' &&
            ![
              'faculty', 'school', 'college', 'institute',
              'academic_department', 'programme_unit'
            ].includes(current.unitType)
          )
        ) {
          return reply.code(404).send({
            success: false,
            error: 'Academic Organisation unit not found.'
          });
        }

        const changes = validatedBody(
          request, updateOrganisationUnitSchema
        );
        const updated = await updateOrganisationUnit(
          access.context, id, changes
        );

        if (!updated) {
          return reply.code(404).send({
            success: false,
            error: 'Academic Organisation unit not found.'
          });
        }

        await auditMutation(
          access,
          request,
          updated as unknown as Record<string, unknown>,
          'academic_organisation.unit_updated',
          'organisation_unit',
          'Academic Organisation unit updated'
        );

        return {
          success: true,
          item: academicUnitDto(updated)
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.delete(
    '/api/v1/institutions/:institutionId/academic-units/:id',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'academic.organisation.manage'
      );
      if (!access) return;

      try {
        const id = resourceId(request);
        const current = await organisationRepository(access.context).findById(id);

        if (
          !current ||
          (
            current.domain !== 'academic_administration' &&
            current.structureType !== 'academic' &&
            ![
              'faculty', 'school', 'college', 'institute',
              'academic_department', 'programme_unit'
            ].includes(current.unitType)
          )
        ) {
          return reply.code(404).send({
            success: false,
            error: 'Academic Organisation unit not found.'
          });
        }

        const allUnits = await listOrganisationUnits(
          access.context, {}, 500, 0
        );
        const hasChildren = allUnits.some((unit: any) =>
          String(unit.parentUnitId ?? '') === id &&
          unit.status === 'active'
        );

        if (hasChildren) {
          return reply.code(409).send({
            success: false,
            error: 'This unit has active child units. Reassign or archive them before archiving the parent.'
          });
        }

        const archived = await updateOrganisationUnit(
          access.context, id, { status: 'inactive' }
        );

        if (!archived) {
          return reply.code(404).send({
            success: false,
            error: 'Academic Organisation unit not found.'
          });
        }

        await auditMutation(
          access,
          request,
          archived as unknown as Record<string, unknown>,
          'academic_organisation.unit_archived',
          'organisation_unit',
          'Academic Organisation unit archived'
        );

        return {
          success: true,
          item: academicUnitDto(archived)
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.get(
    '/api/v1/institutions/:institutionId/organisation-settings/current',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'configuration.read'
      );
      if (!access) return;

      try {
        const configuration = await getActiveConfiguration(access.context);

        return {
          success: true,
          settings: configuration?.settings?.organisation ?? {},
          configuration: configuration ?? null
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.put(
    '/api/v1/institutions/:institutionId/organisation-settings/current',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'configuration.manage'
      );
      if (!access) return;

      try {
        const input = body(request);
        const settings = input.settings && typeof input.settings === 'object'
          ? input.settings
          : input;

        if (
          !settings ||
          typeof settings !== 'object' ||
          Array.isArray(settings)
        ) {
          throw new Error('Organisation settings must be a JSON object.');
        }

        const current = await getActiveConfiguration(access.context);
        const existingSettings = current?.settings
          ? (current.settings as Record<string, unknown>)
          : {};

        const configuration = await createConfigurationVersion(
          access.context,
          {
            settings: {
              ...existingSettings,
              organisation: settings
            },
            createdBy: access.personId,
            changeSummary: 'Academic Organisation settings updated'
          }
        );

        await auditMutation(
          access,
          request,
          configuration as unknown as Record<string, unknown>,
          'academic_organisation.settings_updated',
          'institution_configuration',
          'Academic Organisation settings draft created'
        );

        return reply.code(201).send({
          success: true,
          settings,
          configuration
        });
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.get(
    '/api/v1/institutions/:institutionId/organisation-audit',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'audit.read'
      );
      if (!access) return;

      try {
        const { limit, skip } = page(request);
        const events = await listAuditEvents(
          access.context,
          { resourceType: 'organisation_unit' },
          limit,
          skip
        );

        return {
          success: true,
          items: events,
          events
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );


  // Academic Organisation restructuring workflow.
  // All operations are tenant-scoped and require an explicit approval.

  app.get(
    '/api/v1/institutions/:institutionId/organisation-changes',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'organisation.read'
      );
      if (!access) return;

      try {
        const query = request.query as {
          status?: string;
          targetUnitId?: string;
        };

        const allowedStatuses = [
          'proposed',
          'under_review',
          'approved',
          'rejected'
        ];

        if (
          query.status &&
          !allowedStatuses.includes(query.status)
        ) {
          return reply.code(400).send({
            success: false,
            error: 'Invalid restructuring proposal status.'
          });
        }

        const { limit, skip } = page(request);

        const items = await listRestructuringProposals(
          access.context,
          {
            status: query.status,
            targetUnitId: query.targetUnitId,
            limit,
            skip
          }
        );

        return {
          success: true,
          items,
          count: items.length
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.post(
    '/api/v1/institutions/:institutionId/organisation-changes',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'organisation.manage'
      );
      if (!access) return;

      try {
        const input = body(request);

        const allowedTypes = [
          'rename',
          'transfer',
          'close',
          'reactivate'
        ];

        if (
          typeof input.changeType !== 'string' ||
          !allowedTypes.includes(input.changeType)
        ) {
          return reply.code(400).send({
            success: false,
            error: 'Unsupported restructuring change type.'
          });
        }

        if (
          !input.proposedChanges ||
          typeof input.proposedChanges !== 'object' ||
          Array.isArray(input.proposedChanges)
        ) {
          return reply.code(400).send({
            success: false,
            error: 'proposedChanges must be a JSON object.'
          });
        }

        const proposal = await createRestructuringProposal(
          access.context,
          access.personId,
          {
            targetUnitId: String(input.targetUnitId ?? ''),
            changeType: input.changeType as
              'rename' | 'transfer' | 'close' | 'reactivate',
            title: String(input.title ?? ''),
            reason: String(input.reason ?? ''),
            proposedChanges: input.proposedChanges as Record<string, unknown>
          }
        );

        await auditMutation(
          access,
          request,
          proposal as unknown as Record<string, unknown>,
          'organisation_change.proposed',
          'organisation_change_proposal',
          'Organisational restructuring proposal submitted',
          {
            targetUnitId: String(proposal.targetUnitId),
            changeType: proposal.changeType,
            title: proposal.title,
            status: proposal.status
          }
        );

        return reply.code(201).send({
          success: true,
          proposal
        });
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.post(
    '/api/v1/institutions/:institutionId/organisation-changes/:proposalId/review',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'organisation.manage'
      );
      if (!access) return;

      try {
        const params = request.params as { proposalId: string };
        const input = body(request);

        const notes = typeof input.notes === 'string'
          ? input.notes
          : '';

        const proposal = await reviewRestructuringProposal(
          access.context,
          params.proposalId,
          access.personId,
          notes
        );

        await auditMutation(
          access,
          request,
          proposal as unknown as Record<string, unknown>,
          'organisation_change.reviewed',
          'organisation_change_proposal',
          'Organisational restructuring proposal moved into review',
          {
            status: proposal.status,
            reviewNotes: proposal.reviewNotes
          }
        );

        return {
          success: true,
          proposal
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.post(
    '/api/v1/institutions/:institutionId/organisation-changes/:proposalId/approve',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'configuration.approve'
      );
      if (!access) return;

      try {
        const params = request.params as { proposalId: string };

        const result = await approveRestructuringProposal(
          access.context,
          params.proposalId,
          access.personId
        );

        await auditMutation(
          access,
          request,
          result.proposal as unknown as Record<string, unknown>,
          'organisation_change.approved',
          'organisation_change_proposal',
          'Organisational restructuring proposal approved and applied',
          {
            status: result.proposal.status,
            before: result.before,
            after: result.after,
            affectedUnitIds: result.affectedUnitIds
          }
        );

        return {
          success: true,
          proposal: result.proposal,
          before: result.before,
          after: result.after,
          affectedUnitIds: result.affectedUnitIds
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.post(
    '/api/v1/institutions/:institutionId/organisation-changes/:proposalId/reject',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'configuration.approve'
      );
      if (!access) return;

      try {
        const params = request.params as { proposalId: string };
        const input = body(request);

        const reason = typeof input.reason === 'string'
          ? input.reason
          : '';

        const proposal = await rejectRestructuringProposal(
          access.context,
          params.proposalId,
          access.personId,
          reason
        );

        await auditMutation(
          access,
          request,
          proposal as unknown as Record<string, unknown>,
          'organisation_change.rejected',
          'organisation_change_proposal',
          'Organisational restructuring proposal rejected',
          {
            status: proposal.status,
            decisionReason: proposal.decisionReason
          }
        );

        return {
          success: true,
          proposal
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

  app.get(
    '/api/v1/institutions/:institutionId/organisation-change-history',
    async (request, reply) => {
      const access = await academicInstitutionAccess(
        request, reply, 'audit.read'
      );
      if (!access) return;

      try {
        const query = request.query as {
          targetUnitId?: string;
        };

        const { limit, skip } = page(request);

        const items = await listRestructuringHistory(
          access.context,
          {
            targetUnitId: query.targetUnitId,
            limit,
            skip
          }
        );

        return {
          success: true,
          items,
          count: items.length
        };
      } catch (error) {
        return errorResponse(reply, error);
      }
    }
  );

};
