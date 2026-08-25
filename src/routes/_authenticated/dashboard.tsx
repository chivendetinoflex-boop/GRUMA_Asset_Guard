import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  CheckCircle2,
  UserCheck,
  Wrench,
  Hammer,
  Trash2,
  CalendarClock,
  ShieldAlert,
  ArrowRight,
  Clock3,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { StatCard } from "@/components/ui-kit/StatCard";
import { StatusBadge } from "@/components/ui-kit/StatusBadge";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/services/api";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/constants";
import { daysUntil, formatCompactCurrency, formatDate, formatDateTime, netBookValue } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — GRUMA Asset Register" },
      { name: "description", content: "Live view of GRUMA asset totals, categories, departments and lifecycle activity." },
      { property: "og:title", content: "Dashboard — GRUMA Asset Register" },
      { property: "og:description", content: "Asset totals, categories, departments and lifecycle activity at a glance." },
    ],
  }),
  component: DashboardPage,
});

const PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

function DashboardPage() {
  const [now, setNow] = useState(() => new Date());
  const { data: assets, isLoading } = useQuery({ queryKey: ["assets"], queryFn: api.assets });
  const { data: activity = [] } = useQuery({ queryKey: ["activity", 8], queryFn: () => api.activity(8) });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const rows = assets ?? [];
  const count = (predicate: (a: (typeof rows)[number]) => boolean) => rows.filter(predicate).length;

  const byCategory = groupCount(rows.map((a) => a.category?.name ?? "Uncategorised"));
  const byDepartment = groupCount(rows.map((a) => a.department?.name ?? "Unassigned"));
  const byLocation = groupCount(rows.map((a) => a.location?.name ?? "Unspecified"));

  const totalCost = rows.reduce((sum, a) => sum + Number(a.purchase_cost ?? 0), 0);
  const totalNbv = rows.reduce((sum, a) => sum + netBookValue(a), 0);

  const dueMaintenance = rows
    .filter((a) => {
      const days = daysUntil(a.next_maintenance_date);
      return days !== null && days <= 45;
    })
    .sort((a, b) => (a.next_maintenance_date ?? "").localeCompare(b.next_maintenance_date ?? ""))
    .slice(0, 6);

  const expiringWarranty = rows
    .filter((a) => {
      const days = daysUntil(a.warranty_expiry);
      return days !== null && days <= 60;
    })
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asset dashboard"
        description={`Portfolio cost ${formatCompactCurrency(totalCost)} · net book value ${formatCompactCurrency(totalNbv)}`}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-3">
            <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-right">
              <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium tabular-nums" aria-live="polite">
                  {now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {now.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
                </p>
              </div>
            </div>
            <Button asChild>
              <Link to="/assets/new">Register asset</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total assets" value={rows.length} icon={Boxes} loading={isLoading} tone="brand" />
        <StatCard
          label="Assigned"
          value={count((a) => a.status === "assigned")}
          icon={UserCheck}
          loading={isLoading}
          tone="cyan"
        />
        <StatCard
          label="Available"
          value={count((a) => a.status === "available")}
          icon={CheckCircle2}
          loading={isLoading}
          tone="emerald"
        />
        <StatCard
          label="In maintenance"
          value={count((a) => a.status === "in_maintenance")}
          icon={Wrench}
          loading={isLoading}
          tone="warning"
        />
        <StatCard
          label="Under repair"
          value={count((a) => a.status === "under_repair")}
          icon={Hammer}
          loading={isLoading}
          tone="warning"
        />
        <StatCard
          label="Disposed / written off"
          value={count((a) => a.status === "disposed" || a.status === "written_off")}
          icon={Trash2}
          loading={isLoading}
          tone="muted"
        />
        <StatCard
          label="Due for maintenance"
          value={dueMaintenance.length}
          icon={CalendarClock}
          loading={isLoading}
          tone="danger"
          hint="Next 45 days"
        />
        <StatCard
          label="Lost / retired"
          value={count((a) => a.status === "lost" || a.status === "retired")}
          icon={ShieldAlert}
          loading={isLoading}
          tone="muted"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="card-elevated p-5">
          <h2 className="text-sm font-semibold">Assets by category</h2>
          <p className="text-xs text-muted-foreground">Distribution across the register</p>
          <div className="mt-4 h-72">
            {isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" allowDecimals={false} stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis type="category" dataKey="name" width={132} stroke="var(--muted-foreground)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 12,
                      color: "var(--card-foreground)",
                    }}
                  />
                  <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="card-elevated p-5">
          <h2 className="text-sm font-semibold">Assets by department</h2>
          <p className="text-xs text-muted-foreground">Custodial responsibility</p>
          <div className="mt-4 h-72">
            {isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byDepartment} dataKey="value" nameKey="name" innerRadius={54} outerRadius={92} paddingAngle={3}>
                    {byDepartment.map((_, index) => (
                      <Cell key={index} fill={PALETTE[index % PALETTE.length]} stroke="var(--card)" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 12,
                      color: "var(--card-foreground)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <ul className="mt-2 space-y-1.5">
            {byDepartment.slice(0, 5).map((entry, index) => (
              <li key={entry.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 truncate">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: PALETTE[index % PALETTE.length] }}
                  />
                  <span className="truncate text-muted-foreground">{entry.name}</span>
                </span>
                <span className="font-medium tabular-nums">{entry.value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card-elevated p-5">
          <h2 className="text-sm font-semibold">Maintenance due</h2>
          <p className="text-xs text-muted-foreground">Next 45 days</p>
          <ul className="mt-3 divide-y divide-border">
            {dueMaintenance.length === 0 ? (
              <EmptyState icon={CalendarClock} title="Nothing due" description="No scheduled maintenance in the window." />
            ) : (
              dueMaintenance.map((asset) => (
                <li key={asset.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link
                      to="/assets/$assetId"
                      params={{ assetId: asset.id }}
                      className="block truncate text-sm font-medium hover:text-primary"
                    >
                      {asset.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{asset.asset_tag}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(asset.next_maintenance_date)}</span>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="card-elevated p-5">
          <h2 className="text-sm font-semibold">Warranties expiring</h2>
          <p className="text-xs text-muted-foreground">Next 60 days or lapsed</p>
          <ul className="mt-3 divide-y divide-border">
            {expiringWarranty.length === 0 ? (
              <EmptyState icon={ShieldAlert} title="All covered" description="No warranties expiring soon." />
            ) : (
              expiringWarranty.map((asset) => (
                <li key={asset.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link
                      to="/assets/$assetId"
                      params={{ assetId: asset.id }}
                      className="block truncate text-sm font-medium hover:text-primary"
                    >
                      {asset.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{asset.supplier?.name ?? "No supplier"}</p>
                  </div>
                  <StatusBadge tone={(daysUntil(asset.warranty_expiry) ?? 0) < 0 ? "danger" : "warning"}>
                    {formatDate(asset.warranty_expiry)}
                  </StatusBadge>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="card-elevated p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Recent activity</h2>
              <p className="text-xs text-muted-foreground">Immutable audit trail</p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/activity">
                All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
          <ol className="mt-3 space-y-3 border-l border-border pl-4">
            {activity.length === 0 ? (
              <EmptyState icon={Boxes} title="No activity yet" />
            ) : (
              activity.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                  <p className="text-sm">
                    <span className="font-medium capitalize">{item.action}</span>{" "}
                    <span className="text-muted-foreground">{item.entity}</span>{" "}
                    {item.asset_tag ? <span className="font-mono text-xs">{item.asset_tag}</span> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.user_name} · {formatDateTime(item.created_at)}
                  </p>
                </li>
              ))
            )}
          </ol>
        </section>
      </div>

      <section className="card-elevated p-5">
        <h2 className="text-sm font-semibold">Assets by location</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {byLocation.map((entry) => (
            <div key={entry.name} className="rounded-xl border border-border bg-surface-muted p-3">
              <p className="truncate text-xs text-muted-foreground">{entry.name}</p>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums">{entry.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card-elevated overflow-hidden">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 className="text-sm font-semibold">Status breakdown</h2>
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          {Object.entries(STATUS_LABELS).map(([status, label]) => (
            <StatusBadge key={status} tone={STATUS_TONE[status as keyof typeof STATUS_TONE]}>
              {label}: {count((a) => a.status === status)}
            </StatusBadge>
          ))}
        </div>
      </section>
    </div>
  );
}

function groupCount(values: string[]) {
  const map = new Map<string, number>();
  values.forEach((value) => map.set(value, (map.get(value) ?? 0) + 1));
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}