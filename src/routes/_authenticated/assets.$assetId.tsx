import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import QRCode from "react-qr-code";
import { ArrowLeftRight, ClipboardCheck, Hammer, UserCheck, Wrench } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { StatusBadge } from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssetActionDialog } from "@/components/assets/AssetActions";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import {
  AUDIT_RESULT_LABELS,
  CONDITION_LABELS,
  DEPRECIATION_LABELS,
  MAINTENANCE_STATUS_LABELS,
  REPAIR_STATUS_LABELS,
  STATUS_LABELS,
  STATUS_TONE,
} from "@/lib/constants";
import { formatCurrency, formatDate, netBookValue } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/assets/$assetId")({
  head: () => ({
    meta: [
      { title: "Asset record — GRUMA" },
      { name: "description", content: "Full lifecycle record for a GRUMA asset: custody, maintenance, repairs, audits and documents." },
      { property: "og:title", content: "Asset record — GRUMA" },
      { property: "og:description", content: "Lifecycle history, QR code and financials for a single asset." },
    ],
  }),
  component: AssetDetailPage,
});

function AssetDetailPage() {
  const { assetId } = Route.useParams();
  const { canManage, hasRole } = useAuth();
  const { data: asset, isLoading } = useQuery({ queryKey: ["asset", assetId], queryFn: () => api.asset(assetId) });
  const { data: assignments = [] } = useQuery({ queryKey: ["assignments", assetId], queryFn: () => api.assignments(assetId) });
  const { data: transfers = [] } = useQuery({ queryKey: ["transfers", assetId], queryFn: () => api.transfers(assetId) });
  const { data: maintenance = [] } = useQuery({ queryKey: ["maintenance", assetId], queryFn: () => api.maintenance(assetId) });
  const { data: repairs = [] } = useQuery({ queryKey: ["repairs", assetId], queryFn: () => api.repairs(assetId) });
  const { data: audits = [] } = useQuery({ queryKey: ["audits", assetId], queryFn: () => api.audits(assetId) });
  const { data: documents = [] } = useQuery({ queryKey: ["documents", assetId], queryFn: () => api.documents(assetId) });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!asset)
    return (
      <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
        Asset not found. <Link to="/assets" className="text-primary">Back to register</Link>
      </div>
    );

  const facts: [string, string][] = [
    ["Category", asset.category?.name ?? "—"],
    ["Brand / model", [asset.brand, asset.model].filter(Boolean).join(" ") || "—"],
    ["Serial number", asset.serial_number ?? "—"],
    ["Manufacturer", asset.manufacturer ?? "—"],
    ["Department", asset.department?.name ?? "—"],
    ["Location", asset.location?.name ?? "—"],
    ["Custodian", asset.custodian?.full_name ?? "Unassigned"],
    ["Condition", CONDITION_LABELS[asset.condition]],
    ["Supplier", asset.supplier?.name ?? "—"],
    ["Purchase date", formatDate(asset.purchase_date)],
    ["Purchase cost", formatCurrency(asset.purchase_cost ? Number(asset.purchase_cost) : null)],
    ["Net book value", formatCurrency(netBookValue(asset))],
    ["Warranty expiry", formatDate(asset.warranty_expiry)],
    ["Useful life", asset.useful_life_years ? `${asset.useful_life_years} years` : "—"],
    ["Depreciation", DEPRECIATION_LABELS[asset.depreciation_method]],
    ["Next maintenance", formatDate(asset.next_maintenance_date)],
  ];

  const canAudit = canManage || hasRole("auditor");

  return (
    <div className="space-y-5">
      <PageHeader
        title={asset.name}
        description={`${asset.asset_tag} · registered ${formatDate(asset.created_at)}`}
        actions={
          <>
            <StatusBadge tone={STATUS_TONE[asset.status]}>{STATUS_LABELS[asset.status]}</StatusBadge>
            {canManage ? (
              <>
                <AssetActionDialog
                  asset={asset}
                  kind="assign"
                  trigger={
                    <Button size="sm">
                      <UserCheck className="mr-1.5 h-4 w-4" /> Assign
                    </Button>
                  }
                />
                <AssetActionDialog
                  asset={asset}
                  kind="transfer"
                  trigger={
                    <Button size="sm" variant="outline">
                      <ArrowLeftRight className="mr-1.5 h-4 w-4" /> Transfer
                    </Button>
                  }
                />
                <AssetActionDialog
                  asset={asset}
                  kind="maintenance"
                  trigger={
                    <Button size="sm" variant="outline">
                      <Wrench className="mr-1.5 h-4 w-4" /> Maintenance
                    </Button>
                  }
                />
                <AssetActionDialog
                  asset={asset}
                  kind="repair"
                  trigger={
                    <Button size="sm" variant="outline">
                      <Hammer className="mr-1.5 h-4 w-4" /> Repair
                    </Button>
                  }
                />
              </>
            ) : null}
            {canAudit ? (
              <AssetActionDialog
                asset={asset}
                kind="audit"
                trigger={
                  <Button size="sm" variant="outline">
                    <ClipboardCheck className="mr-1.5 h-4 w-4" /> Audit
                  </Button>
                }
              />
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <section className="card-elevated p-5">
          <h2 className="text-sm font-semibold">Asset detail</h2>
          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
                <dd className="truncate text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {asset.notes ? <p className="mt-4 rounded-lg bg-surface-muted p-3 text-sm text-muted-foreground">{asset.notes}</p> : null}
        </section>

        <section className="card-elevated flex flex-col items-center gap-3 p-5">
          <h2 className="self-start text-sm font-semibold">QR code</h2>
          <div className="rounded-xl bg-white p-3">
            <QRCode value={`${typeof window !== "undefined" ? window.location.origin : ""}/assets/${asset.id}`} size={148} />
          </div>
          <p className="text-center font-mono text-xs text-muted-foreground">{asset.asset_tag}</p>
          <Button variant="outline" size="sm" className="w-full" onClick={() => window.print()}>
            Print label
          </Button>
        </section>
      </div>

      <Tabs defaultValue="assignments" className="card-elevated p-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="assignments">Assignments ({assignments.length})</TabsTrigger>
          <TabsTrigger value="transfers">Transfers ({transfers.length})</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance ({maintenance.length})</TabsTrigger>
          <TabsTrigger value="repairs">Repairs ({repairs.length})</TabsTrigger>
          <TabsTrigger value="audits">Audits ({audits.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({documents.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="mt-4">
          <RecordList
            rows={assignments.map((row) => ({
              id: row.id,
              primary: row.employee?.full_name ?? "Unassigned",
              secondary: `${formatDate(row.assigned_date)} · ${row.department?.name ?? "—"}`,
              detail: row.notes ?? "",
            }))}
          />
        </TabsContent>
        <TabsContent value="transfers" className="mt-4">
          <RecordList
            rows={transfers.map((row) => ({
              id: row.id,
              primary: `${row.from_location?.name ?? "—"} → ${row.to_location?.name ?? "—"}`,
              secondary: `${formatDate(row.transfer_date)} · ${row.to_employee?.full_name ?? "custodian unchanged"}`,
              detail: row.reason ?? "",
            }))}
          />
        </TabsContent>
        <TabsContent value="maintenance" className="mt-4">
          <RecordList
            rows={maintenance.map((row) => ({
              id: row.id,
              primary: `${row.maintenance_type} · ${MAINTENANCE_STATUS_LABELS[row.status]}`,
              secondary: `${formatDate(row.service_date)} · ${row.vendor ?? "—"} · ${formatCurrency(Number(row.cost ?? 0))}`,
              detail: row.notes ?? "",
            }))}
          />
        </TabsContent>
        <TabsContent value="repairs" className="mt-4">
          <RecordList
            rows={repairs.map((row) => ({
              id: row.id,
              primary: row.fault_description,
              secondary: `${formatDate(row.reported_date)} · ${row.repair_company ?? "—"} · ${REPAIR_STATUS_LABELS[row.status]}`,
              detail: row.remarks ?? "",
            }))}
          />
        </TabsContent>
        <TabsContent value="audits" className="mt-4">
          <RecordList
            rows={audits.map((row) => ({
              id: row.id,
              primary: AUDIT_RESULT_LABELS[row.result],
              secondary: `${formatDate(row.audit_date)} · ${row.actual_location?.name ?? "expected location"}`,
              detail: row.remarks ?? "",
            }))}
          />
        </TabsContent>
        <TabsContent value="documents" className="mt-4">
          <RecordList
            rows={documents.map((row) => ({
              id: row.id,
              primary: `${row.doc_type} · ${row.title}`,
              secondary: formatDate(row.created_at),
              detail: row.notes ?? "",
            }))}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            Purchase invoices, warranty certificates, manuals, service contracts, maintenance reports, insurance
            schedules, photographs and disposal certificates are stored per asset in secure storage.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RecordList({ rows }: { rows: { id: string; primary: string; secondary: string; detail: string }[] }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">No records yet.</p>;
  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => (
        <li key={row.id} className="py-3">
          <p className="text-sm font-medium">{row.primary}</p>
          <p className="text-xs text-muted-foreground">{row.secondary}</p>
          {row.detail ? <p className="mt-1 text-xs text-muted-foreground">{row.detail}</p> : null}
        </li>
      ))}
    </ul>
  );
}