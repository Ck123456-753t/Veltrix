from pathlib import Path

p = Path("backend/src/routes/institutional.routes.ts")
source = p.read_text()

if "/api/v1/institutions/:institutionId/academic-units" in source:
    print("Academic Organisation adapter already exists. No duplicate added.")
    raise SystemExit(0)

marker = "\n};"
position = source.rfind(marker)

if position == -1:
    raise SystemExit("Could not locate institutionalRoutes closing point.")

routes = r'''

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
        request, reply, 'organisation.read'
      );
      if (!access) return;

      try {
        const { limit, skip } = page(request);
        const units = await listOrganisationUnits(
          access.context, {}, limit, skip
        );

        const academicUnits = units.filter((unit: any) =>
          unit.domain === 'academic_administration' ||
          unit.structureType === 'academic' ||
          [
            'faculty', 'school', 'college', 'institute',
            'academic_department', 'programme_unit'
          ].includes(unit.unitType)
        );

        return {
          success: true,
          items: academicUnits.map(academicUnitDto),
          pagination: {
            limit,
            skip,
            returned: academicUnits.length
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
        request, reply, 'organisation.manage'
      );
      if (!access) return;

      try {
        const input = validatedBody(request, organisationUnitSchema);
        if (
          input.domain !== 'academic_administration' &&
          input.structureType !== 'academic' &&
          ![
            'faculty', 'school', 'college', 'institute',
            'academic_department', 'programme_unit'
          ].includes(input.unitType)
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
        request, reply, 'organisation.manage'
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
        request, reply, 'organisation.manage'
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
'''

source = source[:position] + routes + source[position:]
p.write_text(source)
print("Academic Organisation API adapter added.")
