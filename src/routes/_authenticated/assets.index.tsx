import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Boxes, Download, Plus, Search } from "lucide-react";

import { AssetImportDialog } from "@/components/assets/AssetImportDialog";
import { PageHeader } from "@/components/ui-kit/PageHeader";
import { StatusBadge } from "@/components/ui-kit/StatusBadge";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { selectClass } from "@/components/assets/AssetActions";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { CONDITION_LABELS, STATUS_LABELS, STATUS_TONE } from "@/lib/constants";
import { downloadFile, formatCurrency, formatDate, netBookValue, toCsv } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/assets/")({
  head: () => ({
    meta: [
      { title: "Asset Register — GRUMA" },
      {
        name: "description",
        content: "Search, filter and export the complete GRUMA asset register.",
      },
      { property: "og:title", content: "Asset Register — GRUMA" },
      {
        property: "og:description",
        content: "Every registered asset with status, custody, department and location.",
      },
    ],
  }),
  component: AssetsPage,
});

function AssetsPage() {
  const { canManage } = useAuth();
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");

  const { data: assets, isLoading } = useQuery({ queryKey: ["assets"], queryFn: api.assets });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: api.departments,
  });
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: api.locations });
  const { data: suppliers = [] } = useQuery({ queryKey: ["suppliers"], queryFn: api.suppliers });
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const { data: people = [] } = useQuery({ queryKey: ["people"], queryFn: api.people });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return (assets ?? []).filter((asset) => {
      const haystack = [
        asset.asset_tag,
        asset.name,
        asset.serial_number,
        asset.brand,
        asset.model,
        asset.custodian?.full_name,
        asset.supplier?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        (!needle || haystack.includes(needle)) &&
        (!status || asset.status === status) &&
        (!category || asset.category_id === category) &&
        (!department || asset.department_id === department) &&
        (!location || asset.location_id === location)
      );
    });
  }, [assets, term, status, category, department, location]);

  function exportCsv() {
    downloadFile(
      `gruma-asset-register-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        filtered.map((asset) => ({
          AssetTag: asset.asset_tag,
          Name: asset.name,
          Category: asset.category?.name ?? "",
          Brand: asset.brand ?? "",
          Model: asset.model ?? "",
          Serial: asset.serial_number ?? "",
          Department: asset.department?.name ?? "",
          Location: asset.location?.name ?? "",
          Custodian: asset.custodian?.full_name ?? "",
          Status: STATUS_LABELS[asset.status],
          Condition: CONDITION_LABELS[asset.condition],
          PurchaseDate: asset.purchase_date ?? "",
          PurchaseCost: asset.purchase_cost ?? "",
          NetBookValue: netBookValue(asset).toFixed(2),
          WarrantyExpiry: asset.warranty_expiry ?? "",
        })),
      ),
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Asset register"
        description={`${filtered.length} of ${assets?.length ?? 0} assets`}
        actions={
          <>
            {canManage ? (
              <AssetImportDialog
                categories={categories}
                departments={departments}
                locations={locations}
                suppliers={suppliers}
                brands={brands}
                people={people}
              />
            ) : null}
            <Button variant="outline" onClick={exportCsv}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
            <Button asChild>
              <Link to="/assets/new">
                <Plus className="mr-2 h-4 w-4" /> Register asset
              </Link>
            </Button>
          </>
        }
      />

      <div className="card-elevated grid gap-2 p-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="relative sm:col-span-2 xl:col-span-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tag, serial, name, custodian…"
            className="pl-8"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        >
          <option value="">All locations</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card-elevated overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No assets match"
            description="Adjust the filters, or register a new asset to start building the register."
            action={
              <Button asChild size="sm">
                <Link to="/assets/new">Register asset</Link>
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset tag</TableHead>
                  <TableHead>Asset</TableHead>
                  <TableHead className="hidden md:table-cell">Category</TableHead>
                  <TableHead className="hidden lg:table-cell">Custodian</TableHead>
                  <TableHead className="hidden lg:table-cell">Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden xl:table-cell text-right">Cost</TableHead>
                  <TableHead className="hidden xl:table-cell">Warranty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((asset) => (
                  <TableRow key={asset.id} className="cursor-pointer">
                    <TableCell className="font-mono text-xs">
                      <Link
                        to="/assets/$assetId"
                        params={{ assetId: asset.id }}
                        className="hover:text-primary"
                      >
                        {asset.asset_tag}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/assets/$assetId"
                        params={{ assetId: asset.id }}
                        className="block hover:text-primary"
                      >
                        <span className="block max-w-[240px] truncate font-medium">
                          {asset.name}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[asset.brand, asset.model].filter(Boolean).join(" ") || "—"}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {asset.category?.name ?? "—"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {asset.custodian?.full_name ?? "Unassigned"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {asset.location?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={STATUS_TONE[asset.status]}>
                        {STATUS_LABELS[asset.status]}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-right text-sm tabular-nums">
                      {formatCurrency(asset.purchase_cost ? Number(asset.purchase_cost) : null)}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                      {formatDate(asset.warranty_expiry)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
