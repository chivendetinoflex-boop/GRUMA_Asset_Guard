import { supabaseAdmin } from "@/integrations/supabase/client.server";

type CreateUserOpts = { email: string; password?: string; full_name?: string };

/**
 * Server-only helper: create a new Supabase auth user using the service role key.
 * This file is .server.ts so it must only be imported/used on the server.
 */
export async function createUser(opts: CreateUserOpts) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY - cannot create users from server");
  }

  // Use Supabase Admin API to create a user. This requires a valid service role key.
  // The returned shape differs by Supabase client version; forward errors as thrown.
  const { data, error } = await (supabaseAdmin.auth as any).admin.createUser({
    email: opts.email,
    password: opts.password ?? undefined,
    user_metadata: { full_name: opts.full_name ?? "" },
  });

  if (error) throw error;
  return data;
}

export async function createUserAndAssignRole(opts: CreateUserOpts & { role: string }) {
  const created = await createUser(opts);
  // created.user.id is the typical location for the new user's id; guard defensively
  const userId = (created?.user?.id as string) ?? (created?.id as string) ?? null;
  if (!userId) throw new Error("Unable to determine created user id");

  // Assign role using RPC - this is safe to call from server-side if desired.
  const { error } = await (supabaseAdmin as any).rpc("admin_set_role", { _user_id: userId, _role: opts.role });
  if (error) throw error;
  return { user: created, roleAssigned: opts.role };
}
