import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { api } from "@/services/api";
import { AppShell } from "@/components/layout/AppShell";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    try {
      const identity = await api.auth.me();
      context.queryClient.setQueryData(["identity"], identity);
      return { user: identity.user };
    } catch {
      throw redirect({ to: "/auth" });
    }
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
