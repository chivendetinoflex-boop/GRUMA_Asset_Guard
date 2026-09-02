import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Plus } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { StatusBadge } from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { selectClass } from "@/components/assets/AssetActions";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/requests")({ component: RequestsPage });

function RequestsPage() {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const [expandedRequestId, setExpandedRequestId] = useState<string>();
  const [type, setType] = useState("REPAIR");
  const [form, setForm] = useState<Record<string, string>>({ priority: "MEDIUM" });
  const { data: requests = [], isLoading } = useQuery({ queryKey: ["requests"], queryFn: () => api.requests() });
  const { data: assets = [] } = useQuery({ queryKey: ["assets"], queryFn: api.assets });
  const { data: departments = [] } = useQuery({ queryKey: ["departments"], queryFn: api.departments });
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: api.locations });
  const { data: expandedRequest } = useQuery({
    queryKey: ["request", expandedRequestId],
    queryFn: () => api.request(expandedRequestId!),
    enabled: !!expandedRequestId,
  });
  const set = (key: string) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const create = useMutation({
    mutationFn: () => api.createRequest({ ...form, type, asset_id: type === "REPAIR" ? form.asset_id : undefined }),
    onSuccess: async () => { toast.success("Request submitted"); setForm({ priority: "MEDIUM" }); await queryClient.invalidateQueries({ queryKey: ["requests"] }); },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Requests / Requisitions" description="Submit and track repair requests and asset requisitions." />
      <section className="card-elevated space-y-4 p-5">
        <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">New request</h2><Plus className="h-4 w-4 text-muted-foreground" /></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
          <select className={selectClass} value={type} onChange={(event) => setType(event.target.value)}><option value="REPAIR">Repair request</option><option value="ASSET_REQUISITION">Asset requisition</option></select>
          <select className={selectClass} value={form.priority ?? "MEDIUM"} onChange={set("priority")}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select>
          {type === "REPAIR" ? <select className={selectClass} value={form.asset_id ?? ""} onChange={set("asset_id")} required><option value="">Select asset</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_tag} · {asset.name}</option>)}</select> : <Input placeholder="Requested asset" value={form.requested_asset ?? ""} onChange={set("requested_asset")} required />}
          {type === "ASSET_REQUISITION" && <select className={selectClass} value={form.department_id ?? ""} onChange={set("department_id")}><option value="">Requested department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select>}
          {type === "ASSET_REQUISITION" && <select className={selectClass} value={form.location_id ?? ""} onChange={set("location_id")}><option value="">Requested location</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select>}
          <Input type="number" min="1" placeholder="Quantity" value={form.quantity ?? "1"} onChange={set("quantity")} />
          <Textarea className="sm:col-span-2 lg:col-span-3" placeholder={type === "REPAIR" ? "Describe the problem" : "Explain the business justification"} value={type === "REPAIR" ? (form.problem_description ?? "") : (form.business_justification ?? "")} onChange={set(type === "REPAIR" ? "problem_description" : "business_justification")} required />
          <Button type="submit" disabled={create.isPending}>Submit request</Button>
        </form>
      </section>
      <section className="card-elevated overflow-hidden">
        {isLoading ? <p className="p-5 text-sm text-muted-foreground">Loading requests...</p> : requests.length === 0 ? <EmptyState icon={ClipboardList} title="No requests yet" description="Submitted requests will appear here with their workflow status." /> : (
          <Accordion type="single" collapsible className="divide-y divide-border" value={expandedRequestId ?? ""} onValueChange={(value) => setExpandedRequestId(value || undefined)}>
            {requests.map((request) => {
              const detailRequest = expandedRequest?.id === request.id ? expandedRequest : request;
              const originator = request.originator?.full_name ?? "Unknown originator";
              const requestedAsset = request.requested_asset ?? request.requestedAsset ?? request.asset?.name ?? "—";
              const department = request.department?.name ?? request.departmentName ?? "—";
              const location = request.location?.name ?? request.locationName ?? "—";
              const assetTag = request.asset_tag ?? request.assetTag ?? request.asset?.assetTag ?? "—";
              const detail = (label: string, value: unknown) => <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{String(value ?? "—")}</dd></div>;
              return (
                <AccordionItem key={request.id} value={request.id} className="px-4">
                  <AccordionTrigger>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 pr-4 text-left">
                      <div className="min-w-[12rem]"><p className="font-mono text-sm font-semibold">{request.request_number}</p><p className="text-xs text-muted-foreground">{request.request_type} · {request.priority}</p></div>
                      <div className="min-w-[12rem]"><p className="text-xs text-muted-foreground">Originator</p><p className="text-sm font-medium">{originator}</p></div>
                      <StatusBadge tone={request.status === "APPROVED" || request.status === "COMPLETED" ? "success" : request.status === "REJECTED" || request.status === "ADMIN_REJECTED" ? "danger" : "warning"}>{request.status}</StatusBadge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4 border-t border-border pt-4">
                      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {detail("Originator", originator)}
                        {detail("Requested asset", requestedAsset)}
                        {detail("Quantity", request.quantity ?? 1)}
                        {detail("Priority", request.priority)}
                        {detail("Department", department)}
                        {detail("Location", location)}
                        {detail("Linked asset", assetTag)}
                        {detail("Submitted", request.submitted_at ?? request.submittedAt)}
                      </dl>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {detail("Business justification", request.business_justification ?? request.businessJustification ?? request.reason ?? "—")}
                        {detail("Comments", request.comments ?? "—")}
                      </div>
                      {detailRequest.history?.length ? <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Workflow history</p><div className="mt-2 space-y-2">{detailRequest.history.map((entry: { id: string; action: string; new_status?: string; newStatus?: string; user?: string; created_at?: string; createdAt?: string }) => <div key={entry.id} className="flex flex-wrap justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"><span>{entry.action} · {entry.user ?? "System"}</span><span className="text-muted-foreground">{entry.new_status ?? entry.newStatus ?? "—"} · {entry.created_at ?? entry.createdAt ?? "—"}</span></div>)}</div></div> : expandedRequestId === request.id ? <p className="text-xs text-muted-foreground">Loading workflow history...</p> : null}
                      {!isAdmin ? <p className="text-xs text-muted-foreground">Request details are visible to the originator and authorized administrators.</p> : null}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </section>
    </div>
  );
}
