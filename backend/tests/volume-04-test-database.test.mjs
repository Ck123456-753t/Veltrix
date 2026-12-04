import test from 'node:test';
import assert from 'node:assert/strict';
import {
  connectVolume04TestDatabase,
  validateVolume04TestDatabaseSelection,
  VOLUME04_TEST_DATABASE_NAME,
} from './helpers/volume04-test-database.mjs';

const sharedUri = 'mongodb://shared-user:shared-password@localhost:27017/application_db';

test('Volume 04 database selection requires the established shared MongoDB URI', () => {
  assert.throws(() => validateVolume04TestDatabaseSelection('', 'veltrix'), /MONGODB_URI is required/);
});

test('Volume 04 database selection is explicit and independent from the configured application database name', () => {
  assert.equal(validateVolume04TestDatabaseSelection(sharedUri, 'veltrix'), VOLUME04_TEST_DATABASE_NAME);
});

test('Volume 04 database selection refuses an application database name that collides with its isolated target', () => {
  assert.throws(
    () => validateVolume04TestDatabaseSelection(sharedUri, VOLUME04_TEST_DATABASE_NAME),
    /Refusing Volume 04 tests/,
  );
});

test('Volume 04 connection passes the dedicated name through Mongoose dbName and verifies the effective database', async () => {
  const calls = [];
  const fakeMongoose = {
    connection: { name: VOLUME04_TEST_DATABASE_NAME },
    async connect(uri, options) { calls.push({ uri, options }); },
    async disconnect() { calls.push({ disconnected: true }); },
  };

  const result = await connectVolume04TestDatabase({
    uri: sharedUri,
    applicationDatabaseName: 'veltrix',
    connection: fakeMongoose,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].uri, sharedUri);
  assert.deepEqual(calls[0].options, { dbName: VOLUME04_TEST_DATABASE_NAME, serverSelectionTimeoutMS: 10000 });
  assert.equal(result.databaseName, VOLUME04_TEST_DATABASE_NAME);
});

test('Volume 04 connection disconnects and refuses to proceed if Mongoose selects a different effective database', async () => {
  let disconnected = false;
  const fakeMongoose = {
    connection: { name: 'production' },
    async connect() {},
    async disconnect() { disconnected = true; },
  };

  await assert.rejects(
    connectVolume04TestDatabase({
      uri: sharedUri,
      applicationDatabaseName: 'veltrix',
      connection: fakeMongoose,
    }),
    /did not match the required isolated target/,
  );
  assert.equal(disconnected, true);
});