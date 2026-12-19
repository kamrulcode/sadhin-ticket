import { MongoClient, type Db } from "mongodb";

/**
 * Centralized MongoDB connection lifecycle.
 *
 * One shared MongoClient/database exists per process. Only this module
 * (and repositories through the accessors) touches the connection.
 * Credentials come exclusively from validated env config — never from
 * hard-coded values — and connection errors never echo the URI, which
 * may contain a password.
 */

let client: MongoClient | null = null;
let database: Db | null = null;

export interface DatabaseConnection {
  client: MongoClient;
  db: Db;
}

export async function connectDatabase(options: {
  uri: string;
  databaseName?: string;
}): Promise<DatabaseConnection> {
  if (client && database) {
    return { client, db: database };
  }

  const candidate = new MongoClient(options.uri, {
    serverSelectionTimeoutMS: 5000,
  });

  try {
    await candidate.connect();
    const db = candidate.db(options.databaseName);
    // Verify the connection end-to-end (a db handle alone does not prove
    // the server is reachable).
    await db.command({ ping: 1 });

    client = candidate;
    database = db;
    return { client, db };
  } catch (error) {
    await candidate.close().catch(() => undefined);
    const name = error instanceof Error ? error.name : "UnknownError";
    throw new Error(
      `Failed to connect to MongoDB (${name}). Check that MongoDB is running, MONGODB_URI is correct, and DATABASE_NAME or the URI default database is set. Connection details are omitted here because the URI may contain credentials.`,
      { cause: error },
    );
  }
}

export function getDatabase(): Db {
  if (!database) {
    throw new Error(
      "Database is not connected. Connect at startup with connectDatabase() before using repositories or Better Auth.",
    );
  }
  return database;
}

export function getMongoClient(): MongoClient {
  if (!client) {
    throw new Error(
      "MongoDB client is not connected. Connect at startup with connectDatabase() first.",
    );
  }
  return client;
}

export function isDatabaseConnected(): boolean {
  return client !== null && database !== null;
}

/** Lightweight reachability check used by the health endpoint. */
export async function pingDatabase(timeoutMs = 2000): Promise<boolean> {
  if (!client || !database) {
    return false;
  }
  try {
    await Promise.race([
      database.command({ ping: 1 }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("ping timeout")), timeoutMs),
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (client) {
    await client.close();
  }
  client = null;
  database = null;
}
