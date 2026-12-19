import type { ClientSession } from "mongodb";
import { getMongoClient } from "./mongo.js";

/**
 * Runs `fn` inside a MongoDB multi-document transaction.
 *
 * Multi-seat booking operations (seat locks, confirmation, seat
 * allocations) must use this so a request either commits completely or
 * rolls back completely — never partially (Phase 02 §2.4).
 *
 * NOTE: multi-document transactions require a replica set (or a sharded
 * cluster / Atlas deployment with transactions enabled). A standalone
 * `mongod` will reject `startTransaction`. Verifying the deployment
 * topology is a database-step responsibility; this helper only provides
 * the mechanism and surfaces driver errors to the caller.
 */
export async function withTransaction<T>(
  fn: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const session = getMongoClient().startSession();
  try {
    session.startTransaction();
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction().catch(() => undefined);
    throw error;
  } finally {
    await session.endSession().catch(() => undefined);
  }
}
