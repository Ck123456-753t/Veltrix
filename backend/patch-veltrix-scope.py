cd ~/VELTRIX-REBUILD/backend

cat > /tmp/patch-veltrix-scope.py <<'PY'
from pathlib import Path

auth_path = Path("src/core/authorization/authorization.service.ts")
routes_path = Path("src/routes/institutional.routes.ts")

auth = auth_path.read_text()
routes = routes_path.read_text()

# 1. Add multi-scope collection authorization.
marker = "export async function requirePermission("
if "export async function authorizeListScopes(" not in auth:
    if marker not in auth:
        raise SystemExit("STOP: requirePermission marker not found.")

    addition = r'''
export interface AuthorizationListScopeDecision {
  allowed: boolean;
  reason:
    | 'authorized'
    | 'invalid_context'
    | 'no_active_membership'
    | 'scope_mismatch'
    | 'permission_not_granted';
  institutionWide: boolean;
  campusIds: string[];
  organisationUnitIds: string[];
}

/**
 * Authorizes collection access using every active membership that grants
 * the requested permission. Scope is always derived from database records.
 */
export async function authorizeListScopes(
  request: AuthorizationRequest
): Promise<AuthorizationListScopeDecision> {
  const denied = (
    reason: AuthorizationListScopeDecision['reason']
  ): AuthorizationListScopeDecision => ({
    allowed: false,
    reason,
    institutionWide: false,
    campusIds: [],
    organisationUnitIds: []
  });

  if (
    !validObjectId(request.institutionId) ||
    !validObjectId(request.personId) ||
    !permissionSet.has(request.permission)
  ) {
    return denied('invalid_context');
  }

  const now = new Date();

  const memberships = await MembershipModel.find({
    institutionId: new Types.ObjectId(request.institutionId),
    personId: new Types.ObjectId(request.personId),
    status: 'active',
    validFrom: { $lte: now },
    $or: [
      { validUntil: { $exists: false } },
      { validUntil: null },
      { validUntil: { $gt: now } }
    ]
  })
    .select('_id campusId organisationUnitId roles scope')
    .lean();

  if (memberships.length === 0) {
    return denied('no_active_membership');
  }

  let permissionGranted = false;
  let institutionWide = false;

  const campusIds = new Set<string>();
  const organisationUnitIds = new Set<string>();

  for (const membership of memberships as AuthorizationMembership[]) {
    const roles = Array.isArray(membership.roles)
      ? membership.roles.filter(
          (role): role is string => typeof role === 'string'
        )
      : [];

    if (!hasPermission(roles, request.permission)) {
      continue;
    }

    permissionGranted = true;

    switch (membership.scope) {
      case 'institution':
        institutionWide = true;
        break;

      case 'campus':
        if (membership.campusId) {
          campusIds.add(membership.campusId.toString());
        }
        break;

      case 'unit':
        if (membership.organisationUnitId) {
          organisationUnitIds.add(
            membership.organisationUnitId.toString()
          );
        }

        if (membership.campusId) {
          campusIds.add(membership.campusId.toString());
        }
        break;

      case 'record':
      default:
        // Record access requires a separate resource-grant model.
        break;
    }
  }

  if (institutionWide) {
    return {
      allowed: true,
      reason: 'authorized',
      institutionWide: true,
      campusIds: [],
      organisationUnitIds: []
    };
  }

  if (campusIds.size > 0 || organisationUnitIds.size > 0) {
    return {
      allowed: true,
      reason: 'authorized',
      institutionWide: false,
      campusIds: [...campusIds],
      organisationUnitIds: [...organisationUnitIds]
    };
  }

  return denied(
    permissionGranted ? 'scope_mismatch' : 'permission_not_granted'
  );
}

'''
    auth = auth.replace(marker, addition + marker)

# 2. Import the new authorization function.
old_import = "import { authorize } from '../core/authorization/authorization.service.js';"
new_import = """import {
  authorize,
  authorizeListScopes
} from '../core/authorization/authorization.service.js';"""

if old_import in routes:
    routes = routes.replace(old_import, new_import)
elif "authorizeListScopes" not in routes:
    raise SystemExit("STOP: authorization import not found.")

# 3. Add collection access helper.
helper_marker = "async function scopedResourceAccess("
if "async function institutionalListAccess(" not in routes:
    if helper_marker not in routes:
        raise SystemExit("STOP: scopedResourceAccess marker not found.")

    helper = r'''
async function institutionalListAccess(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: Permission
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

  const decision = await authorizeListScopes({
    institutionId,
    personId: principal.personId,
    permission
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
    context: createTenantContext(institutionId),
    institutionWide: decision.institutionWide,
    campusIds: decision.campusIds,
    organisationUnitIds: decision.organisationUnitIds
  };
}

'''
    routes = routes.replace(helper_marker, helper + helper_marker)

# 4. Replace campus collection GET route.
campus_start = "  app.get('/api/institution/campuses',"
campus_end = "  app.post('/api/institution/campuses',"

start = routes.find(campus_start)
end = routes.find(campus_end)

if start < 0 or end < 0 or end <= start:
    raise SystemExit("STOP: campus GET route boundaries not found.")

campus_route = r'''  app.get('/api/institution/campuses', async (request, reply) => {
    const query = request.query as { campusId?: string };

    try {
      if (query.campusId && !Types.ObjectId.isValid(query.campusId)) {
        return reply.code(400).send({
          success: false,
          error: 'A valid campusId is required.'
        });
      }

      const access = await institutionalListAccess(
        request, reply, 'campus.read'
      );
      if (!access) return;

      const allowedCampusIds = new Set(access.campusIds);

      // A unit-scoped membership may not carry campusId. Resolve its
      // campus through the tenant-scoped organisation repository.
      if (!access.institutionWide && access.organisationUnitIds.length > 0) {
        const units = await organisationRepository(access.context).findMany({
          _id: { $in: access.organisationUnitIds }
        }, 500, 0);

        for (const unit of units) {
          if (unit.campusId) {
            allowedCampusIds.add(String(unit.campusId));
          }
        }
      }

      if (
        query.campusId &&
        !access.institutionWide &&
        !allowedCampusIds.has(query.campusId)
      ) {
        return reply.code(403).send({
          success: false,
          error: 'You cannot access a campus outside your assigned scope.'
        });
      }

      const filter: Record<string, unknown> = {};

      if (query.campusId) {
        filter._id = query.campusId;
      } else if (!access.institutionWide) {
        filter._id = { $in: [...allowedCampusIds] };
      }

      const { limit, skip } = page(request);
      const campuses = await campusRepository(access.context)
        .findMany(filter, limit, skip);

      return { success: true, campuses };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

'''

routes = routes[:start] + campus_route + routes[end:]

# 5. Replace organisation-unit collection GET route.
org_start = "  app.get('/api/institution/organisation-units',"
org_end = "  app.post('/api/institution/organisation-units',"

start = routes.find(org_start)
end = routes.find(org_end)

if start < 0 or end < 0 or end <= start:
    raise SystemExit("STOP: organisation GET route boundaries not found.")

org_route = r'''  app.get('/api/institution/organisation-units', async (request, reply) => {
    const query = request.query as {
      campusId?: string;
      organisationUnitId?: string;
      parentUnitId?: string;
      domain?: string;
      status?: string;
    };

    try {
      for (const [field, value] of [
        ['campusId', query.campusId],
        ['organisationUnitId', query.organisationUnitId],
        ['parentUnitId', query.parentUnitId]
      ] as const) {
        if (value && !Types.ObjectId.isValid(value)) {
          return reply.code(400).send({
            success: false,
            error: `A valid ${field} is required.`
          });
        }
      }

      const access = await institutionalListAccess(
        request, reply, 'organisation.read'
      );
      if (!access) return;

      const allowedCampusIds = new Set(access.campusIds);
      const allowedUnitIds = new Set(access.organisationUnitIds);

      if (
        query.campusId &&
        !access.institutionWide &&
        !allowedCampusIds.has(query.campusId)
      ) {
        return reply.code(403).send({
          success: false,
          error: 'You cannot access a campus outside your assigned scope.'
        });
      }

      // Authenticate and authorize before looking up a requested unit.
      if (query.organisationUnitId && !access.institutionWide) {
        const requestedUnit = await organisationRepository(access.context)
          .findById(query.organisationUnitId);

        if (!requestedUnit) {
          return reply.code(404).send({
            success: false,
            error: 'Organisational unit not found in this institution.'
          });
        }

        const directlyAssigned = allowedUnitIds.has(
          String(requestedUnit._id)
        );

        const campusAssigned = Boolean(
          requestedUnit.campusId &&
          allowedCampusIds.has(String(requestedUnit.campusId))
        );

        if (!directlyAssigned && !campusAssigned) {
          return reply.code(403).send({
            success: false,
            error: 'You cannot access an organisational unit outside your assigned scope.'
          });
        }
      }

      const filter: Record<string, unknown> = {};

      if (!access.institutionWide) {
        const scopeFilters: Record<string, unknown>[] = [];

        if (allowedCampusIds.size > 0) {
          scopeFilters.push({
            campusId: { $in: [...allowedCampusIds] }
          });
        }

        if (allowedUnitIds.size > 0) {
          scopeFilters.push({
            _id: { $in: [...allowedUnitIds] }
          });
        }

        if (scopeFilters.length === 0) {
          filter._id = { $in: [] };
        } else if (scopeFilters.length === 1) {
          Object.assign(filter, scopeFilters[0]);
        } else {
          filter.$or = scopeFilters;
        }
      }

      if (query.campusId) {
        filter.campusId = query.campusId;
      }

      if (query.organisationUnitId) {
        filter._id = query.organisationUnitId;
      }

      if (query.parentUnitId) {
        filter.parentUnitId = query.parentUnitId;
      }

      if (query.domain) filter.domain = query.domain;
      if (query.status) filter.status = query.status;

      const { limit, skip } = page(request);
      const organisationUnits = await listOrganisationUnits(
        access.context, filter, limit, skip
      );

      return { success: true, organisationUnits };
    } catch (error) {
      return errorResponse(reply, error);
    }
  });

'''

routes = routes[:start] + org_route + routes[end:]

auth_path.write_text(auth)
routes_path.write_text(routes)

print("Scope authorization patch applied.")
print("Updated:")
print(" - src/core/authorization/authorization.service.ts")
print(" - src/routes/institutional.routes.ts")
