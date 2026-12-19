/**
 * Application roles enforced by this product's RBAC — NOT Better Auth
 * roles. Better Auth proves *who* the user is; these values (resolved
 * from the application user model in `modules/users`) decide what the
 * user may do. Phase 01 also preserves supporting back-office roles
 * (Counter Supervisor, Operations Manager, Finance Officer, Customer
 * Support); their mapping into this union is Pending Confirmation in
 * the users/RBAC step.
 */
export type AppRole = "passenger" | "counter-staff" | "admin" | "super-admin";

export interface SessionActor {
  userId: string;
  email: string;
  name?: string | null;
}
