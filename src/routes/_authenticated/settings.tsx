import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { User, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/services/api";
import { notify } from "@/lib/notifications";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — GRUMA Asset Register" },
      { name: "description", content: "Settings workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Settings — GRUMA Asset Register" },
      { property: "og:description", content: "Settings workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const { profile, user, refresh } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [notes, setNotes] = useState(profile?.notes ?? "");
  const [organisation, setOrganisation] = useState("");
  const [assetTagPrefix, setAssetTagPrefix] = useState("");
  const [notificationsConfig, setNotificationsConfig] = useState({ warranty_days_before: 30, maintenance_days_before: 14 });
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: settings = [] } = useQuery({
    queryKey: ["settings"],
    queryFn: api.settings,
  });

  useEffect(() => {
    const org = settings.find((item) => item.key === "organisation");
    const notifications = settings.find((item) => item.key === "notifications");
    if (org?.value && typeof org.value === "object") {
      setOrganisation((org.value as any).name ?? "");
      setAssetTagPrefix((org.value as any).asset_tag_prefix ?? "");
    }
    if (notifications?.value && typeof notifications.value === "object") {
      setNotificationsConfig({
        warranty_days_before: Number((notifications.value as any).warranty_days_before ?? 30),
        maintenance_days_before: Number((notifications.value as any).maintenance_days_before ?? 14),
      });
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({ full_name: name, notes }).eq("id", profile?.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      notify.success("Profile updated");
      await queryClient.invalidateQueries({ queryKey: ["identity"] });
      refresh();
    },
    onError: (error: Error) => notify.error(error.message),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    try {
      await api.auth.logout();
    } finally {
      queryClient.clear();
      navigate({ to: "/auth", replace: true });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Update your profile and account preferences." />

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <section className="card-elevated p-5">
          <h2 className="text-sm font-semibold">Profile</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email</label>
              <p className="mt-1 text-sm">{user?.email ?? "—"}</p>
            </div>
            <div>
              <label htmlFor="full_name" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Full name
              </label>
              <Input id="full_name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div>
              <label htmlFor="notes" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Notes
              </label>
              <Textarea id="notes" rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !profile}>
                Save profile
              </Button>
              <Button variant="outline" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </div>
        </section>

        <section className="card-elevated p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Security</h2>
          </div>
          <div className="mt-4 space-y-3 text-sm text-muted-foreground">
            <p>You can update your display name and personal notes here. Passwords and email must be managed through GRUMA IT support.</p>
            <p>Your account is tied to your secure Supabase identity and is protected by the enterprise auth configuration.</p>
          </div>
        </section>
      </div>

      <section className="card-elevated p-5">
        <h2 className="text-sm font-semibold">System configuration</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Organisation name</label>
            <Input value={organisation} onChange={(event) => setOrganisation(event.target.value)} disabled />
          </div>
          <div>
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Asset tag prefix</label>
            <Input value={assetTagPrefix} onChange={(event) => setAssetTagPrefix(event.target.value)} disabled />
          </div>
          <div>
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Warranty reminder</label>
            <Input value={String(notificationsConfig.warranty_days_before)} disabled />
          </div>
          <div>
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Maintenance reminder</label>
            <Input value={String(notificationsConfig.maintenance_days_before)} disabled />
          </div>
        </div>
      </section>
    </div>
  );
}
