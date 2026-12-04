import test from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';

import { TenantRepository } from '../dist/core/tenancy/tenant.repository.js';
import {
  createTenantContext,
  tenantFilter
} from '../dist/core/tenancy/tenant-context.js';

function createMockModel() {
  const calls = {};

  const model = {
    create: async (data) => {
      calls.create = data;
      return data;
    },

    findOne: (filter) => {
      calls.findOne = filter;
      return { exec: async () => null };
    },

    find: (filter) => {
      calls.find = filter;

      const query = {
        sort(value) {
          calls.sort = value;
          return this;
        },
        skip(value) {
          calls.skip = value;
          return this;
        },
        limit(value) {
          calls.limit = value;
          return this;
        },
        exec: async () => []
      };

      return query;
    },

    countDocuments: (filter) => {
      calls.count = filter;
      return { exec: async () => 0 };
    },

    findOneAndUpdate: (filter, update, options) => {
      calls.update = { filter, update, options };
      return { exec: async () => null };
    },

    deleteOne: (filter) => {
      calls.delete = filter;
      return { exec: async () => ({ deletedCount: 0 }) };
    }
  };

  return { model, calls };
}

const institutionA = new Types.ObjectId().toString();
const institutionB = new Types.ObjectId().toString();
const contextA = createTenantContext(institutionA);

test('tenant context rejects invalid institution identifiers', () => {
  assert.throws(
    () => createTenantContext('not-an-object-id'),
    /valid institution identifier/
  );
});

test('tenant filter always attaches the correct institution', () => {
  const filter = tenantFilter(contextA, { status: 'active' });

  assert.equal(filter.institutionId.toString(), institutionA);
  assert.equal(filter.status, 'active');
});

test('tenant filter rejects direct institution override', () => {
  assert.throws(
    () => tenantFilter(contextA, {
      institutionId: new Types.ObjectId(institutionB)
    }),
    /Do not override institutionId/
  );
});

test('repository rejects a missing or invalid tenant context', () => {
  const { model } = createMockModel();

  assert.throws(
    () => new TenantRepository(model, {}),
    /valid tenant context/
  );
});

test('create always assigns the repository institution', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await repository.create({ name: 'Faculty of Science' });

  assert.equal(calls.create.institutionId.toString(), institutionA);
  assert.equal(calls.create.name, 'Faculty of Science');
});

test('create rejects supplied tenant and record identifiers', async () => {
  const { model } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await assert.rejects(
    repository.create({ institutionId: institutionB }),
    /Protected or invalid write field/
  );

  await assert.rejects(
    repository.create({ _id: new Types.ObjectId() }),
    /Protected or invalid write field/
  );
});

test('create rejects protected fields supplied through dotted paths', async () => {
  const { model } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await assert.rejects(
    repository.create({ 'institutionId.name': 'Other institution' }),
    /Protected or invalid write field/
  );
});

test('findById scopes the query to its own institution', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);
  const recordId = new Types.ObjectId().toString();

  await repository.findById(recordId);

  assert.equal(calls.findOne.institutionId.toString(), institutionA);
  assert.equal(calls.findOne._id, recordId);
});

test('findOne scopes queries to its own institution', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await repository.findOne({ status: 'active' });

  assert.equal(calls.findOne.institutionId.toString(), institutionA);
  assert.equal(calls.findOne.status, 'active');
});

test('findMany scopes queries and limits pagination', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await repository.findMany({ status: 'active' }, 1000, -5);

  assert.equal(calls.find.institutionId.toString(), institutionA);
  assert.equal(calls.limit, 500);
  assert.equal(calls.skip, 0);
});

test('count scopes the count to its own institution', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await repository.count({ status: 'active' });

  assert.equal(calls.count.institutionId.toString(), institutionA);
});

test('update scopes the record and enables validation', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);
  const recordId = new Types.ObjectId().toString();

  await repository.updateById(recordId, { name: 'Updated faculty' });

  assert.equal(calls.update.filter.institutionId.toString(), institutionA);
  assert.equal(calls.update.filter._id, recordId);
  assert.deepEqual(calls.update.update, {
    $set: { name: 'Updated faculty' }
  });
  assert.equal(calls.update.options.runValidators, true);
});

test('update rejects protected fields and MongoDB operators', async () => {
  const { model } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await assert.rejects(
    repository.updateById(new Types.ObjectId().toString(), {
      institutionId: institutionB
    }),
    /Protected or invalid write field/
  );

  await assert.rejects(
    repository.updateById(new Types.ObjectId().toString(), {
      'institutionId.name': 'Changed'
    }),
    /Protected or invalid write field/
  );

  await assert.rejects(
    repository.updateById(new Types.ObjectId().toString(), {
      '$unset': { name: 1 }
    }),
    /Protected or invalid write field/
  );
});

test('delete scopes deletion to its own institution', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);
  const recordId = new Types.ObjectId().toString();

  await repository.deleteById(recordId);

  assert.equal(calls.delete.institutionId.toString(), institutionA);
  assert.equal(calls.delete._id, recordId);
});

test('foreign tenant conditions cannot remove the mandatory tenant scope', async () => {
  const { model, calls } = createMockModel();
  const repository = new TenantRepository(model, contextA);

  await repository.findMany({
    $or: [
      { institutionId: new Types.ObjectId(institutionB) },
      { status: 'active' }
    ]
  });

  assert.equal(calls.find.institutionId.toString(), institutionA);
  assert.ok(Array.isArray(calls.find.$or));
});
