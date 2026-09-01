import { api } from "@/services/api";

type CreateUserOpts = { email: string; password?: string; full_name?: string };

/**
 * Server-only helper: create a new user via the backend API.
 * This file is .server.ts so it must only be imported/used on the server.
 */
export async function createUser(opts: CreateUserOpts) {
  if (!process.env.API_URL) {
    throw new Error("Missing API_URL - cannot create users from server");
  }

  try {
    // Call the backend API to create a user
    const response = await fetch(`${process.env.API_URL}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: opts.email,
        password: opts.password,
        fullName: opts.full_name,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create user: ${error}`);
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

export async function createUserAndAssignRole(opts: CreateUserOpts & { role: string }) {
  const created = await createUser(opts);
  // The user creation from the backend should handle role assignment
  // If additional role assignment is needed, call the backend API endpoint
  const userId = (created?.id as string) ?? (created?.userId as string) ?? null;
  if (!userId) throw new Error("Unable to determine created user id");

  try {
    const response = await fetch(`${process.env.API_URL}/admin/users/${userId}/roles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role: opts.role }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to assign role: ${error}`);
    }

    return { user: created, roleAssigned: opts.role };
  } catch (error) {
    throw error;
  }
}
