import mongoose from 'mongoose';

export const VOLUME04_TEST_DATABASE_NAME =
  'veltrix_volume04_isolated_test';

export function validateVolume04TestDatabaseSelection(
  sharedUri,
  applicationDatabaseName
) {
  if (typeof sharedUri !== 'string' || !sharedUri.trim()) {
    throw new Error(
      'MONGODB_URI is required to run Volume 04 integration tests; no database connection was attempted.'
    );
  }

  if (
    typeof applicationDatabaseName !== 'string' ||
    !applicationDatabaseName.trim()
  ) {
    throw new Error(
      'MONGODB_DB_NAME must be configured before Volume 04 integration tests can run.'
    );
  }

  if (applicationDatabaseName === VOLUME04_TEST_DATABASE_NAME) {
    throw new Error(
      'Refusing Volume 04 tests because MONGODB_DB_NAME points to the isolated test database. Restore the application database configuration.'
    );
  }

  return VOLUME04_TEST_DATABASE_NAME;
}

function describeSafeConnectionError(error, uri) {
  const name =
    error instanceof Error ? error.name : 'UnknownError';

  let message =
    error instanceof Error
      ? error.message
      : 'Unknown MongoDB connection failure';

  if (uri) {
    message = message.split(uri).join('[REDACTED_MONGODB_URI]');
  }

  message = message.replace(
    /mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi,
    '[REDACTED_MONGODB_URI]'
  );

  const code =
    error && typeof error === 'object' && error.code
      ? ` | code: ${String(error.code)}`
      : '';

  return `${name}${code}: ${message}`;
}

export async function connectVolume04TestDatabase({
  uri = process.env.MONGODB_URI,
  applicationDatabaseName = process.env.MONGODB_DB_NAME,
  connection = mongoose,
} = {}) {
  const dbName = validateVolume04TestDatabaseSelection(
    uri,
    applicationDatabaseName
  );

  try {
    await connection.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 10000,
    });
  } catch (error) {
    await connection.disconnect().catch(() => {});

    throw new Error(
      `Volume 04 isolated database connection failed: ${describeSafeConnectionError(error, uri)}`,
      { cause: error }
    );
  }

  const effectiveDatabaseName = connection.connection.name;

  if (effectiveDatabaseName !== VOLUME04_TEST_DATABASE_NAME) {
    await connection.disconnect().catch(() => {});

    throw new Error(
      `Connected database did not match the required isolated target ${VOLUME04_TEST_DATABASE_NAME}; no fixtures were created.`
    );
  }

  return {
    connection,
    databaseName: effectiveDatabaseName,
  };
}
