import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCircle2, Circle } from "lucide-react";
import { notify } from "@/lib/notifications";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/services/api";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Notification = {
  id: string;
  title: string;
  body?: string | null;
  kind: string;
  asset_id?: string | null;
  is_read: boolean;
  created_at: string;
};

type Assignment = {
  id: string;
  asset_id?: string;
  acceptance_status?: string | null;
  returned_date?: string | null;
};

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — GRUMA Asset Register" },
      {
        name: "description",
        content: "Notifications workspace in the GRUMA enterprise asset register.",
      },
      { property: "og:title", content: "Notifications — GRUMA Asset Register" },
      {
        property: "og:description",
        content: "Notifications workspace in the GRUMA enterprise asset register.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: () => api.notifications(user!.id),
    enabled: !!user,
  });
  const { data: assignments = [] } = useQuery<Assignment[]>({
    queryKey: ["assignments", user?.id],
    queryFn: () => api.assignments(),
    enabled: !!user,
  });

  const unread = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user!.id)
        .eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] }),
  });

  const accept = useMutation({
    mutationFn: (assignmentId: string) => api.acceptAssignment(assignmentId),
    onSuccess: async () => {
      notify.success("Assignment accepted");
      setSelectedNotification(null);
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: (error: Error) => notify.error(error.message),
  });
  const reject = useMutation({
    mutationFn: (assignmentId: string) => api.rejectAssignment(assignmentId),
    onSuccess: async () => {
      notify.success("Assignment rejected");
      setSelectedNotification(null);
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
      await queryClient.invalidateQueries({ queryKey: ["assets"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  function openNotification(notification: Notification) {
    if (!notification.is_read) {
      setSelectedNotification({ ...notification, is_read: true });
      void supabase.from("notifications").update({ is_read: true }).eq("id", notification.id);
      void queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
      return;
    }
    setSelectedNotification(notification);
  }

  const pendingAssignmentId = selectedNotification?.asset_id
    ? assignments.find(
        (assignment) =>
          assignment.asset_id === selectedNotification.asset_id &&
          assignment.acceptance_status === "PENDING_ACCEPTANCE" &&
          !assignment.returned_date,
      )?.id
    : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Recent system notifications and alerts for your account."
        actions={
          <Button
            onClick={() => markAllRead.mutate()}
            disabled={unread === 0 || markAllRead.isLoading || !user}
          >
            Mark all read
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Unread</p>
          <p className="mt-2 text-3xl font-semibold">{unread}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Total notifications</p>
          <p className="mt-2 text-3xl font-semibold">{notifications.length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Latest alert</p>
          <p className="mt-2 truncate text-base font-semibold">
            {notifications[0]?.title ?? "No current alerts"}
          </p>
        </div>
      </div>

      <div className="card-elevated overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications"
            description="You will receive alerts when actions require your attention."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Notification</TableHead>
                <TableHead className="hidden md:table-cell">Type</TableHead>
                <TableHead className="hidden lg:table-cell">Asset</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notifications.map((notification) => (
                <TableRow
                  key={notification.id}
                  tabIndex={0}
                  className="cursor-pointer"
                  onClick={() => openNotification(notification)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openNotification(notification);
                    }
                  }}
                >
                  <TableCell>
                    <div className="max-w-sm">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <span>{notification.title}</span>
                        {!notification.is_read ? (
                          <Circle className="h-3.5 w-3.5 text-emerald-500" />
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">{notification.body}</p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                    {notification.kind}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                    {notification.asset_id ? (
                      <Link
                        to="/assets/$assetId"
                        params={{ assetId: notification.asset_id }}
                        className="text-primary"
                      >
                        View asset
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">
                    {notification.is_read ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Read
                      </span>
                    ) : (
                      "Unread"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog
        open={!!selectedNotification}
        onOpenChange={(open) => !open && setSelectedNotification(null)}
      >
        <DialogContent className="sm:max-w-lg">
          {selectedNotification ? (
            <>
              <DialogHeader>
                <DialogTitle>{selectedNotification.title}</DialogTitle>
                <DialogDescription>
                  {new Date(selectedNotification.created_at).toLocaleString()}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid gap-4 text-sm">
                <div>
                  <dt className="font-medium text-muted-foreground">Details</dt>
                  <dd className="mt-1 whitespace-pre-wrap leading-6">
                    {selectedNotification.body || "No additional details."}
                  </dd>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <dt className="font-medium text-muted-foreground">Type</dt>
                    <dd className="mt-1 capitalize">{selectedNotification.kind}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted-foreground">Status</dt>
                    <dd className="mt-1">{selectedNotification.is_read ? "Read" : "Unread"}</dd>
                  </div>
                </div>
                {selectedNotification.asset_id ? (
                  <div>
                    <dt className="font-medium text-muted-foreground">Related asset</dt>
                    <dd className="mt-1">
                      <Link
                        to="/assets/$assetId"
                        params={{ assetId: selectedNotification.asset_id }}
                        className="text-primary hover:underline"
                        onClick={() => setSelectedNotification(null)}
                      >
                        View asset
                      </Link>
                    </dd>
                  </div>
                ) : null}
                {pendingAssignmentId ? (
                  <div className="flex justify-end">
                    <div className="flex gap-2">
                      <Button
                        onClick={() => accept.mutate(pendingAssignmentId)}
                        disabled={accept.isPending || reject.isPending}
                      >
                        {accept.isPending ? "Accepting..." : "Accept custody"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          if (window.confirm("Reject this asset assignment? The asset will become available again.")) {
                            reject.mutate(pendingAssignmentId);
                          }
                        }}
                        disabled={accept.isPending || reject.isPending}
                      >
                        {reject.isPending ? "Rejecting..." : "Reject"}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </dl>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
