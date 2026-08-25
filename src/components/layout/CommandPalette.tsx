import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Boxes, LayoutDashboard, Wrench, Hammer, ClipboardCheck, FileBarChart, Plus } from "lucide-react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { api } from "@/services/api";

const routes = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Asset Register", to: "/assets", icon: Boxes },
  { label: "Register new asset", to: "/assets/new", icon: Plus },
  { label: "Maintenance", to: "/maintenance", icon: Wrench },
  { label: "Repairs", to: "/repairs", icon: Hammer },
  { label: "Audits", to: "/audits", icon: ClipboardCheck },
  { label: "Reports", to: "/reports", icon: FileBarChart },
];

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [term, setTerm] = useState("");

  const { data: assets = [] } = useQuery({ queryKey: ["assets"], queryFn: api.assets, enabled: open });

  useEffect(() => {
    if (!open) setTerm("");
  }, [open]);

  const matches = term.trim()
    ? assets
        .filter((a) =>
          [a.asset_tag, a.name, a.serial_number, a.brand, a.model]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(term.toLowerCase())),
        )
        .slice(0, 6)
    : [];

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search assets, or jump to a page…" value={term} onValueChange={setTerm} />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {matches.length > 0 ? (
          <CommandGroup heading="Assets">
            {matches.map((asset) => (
              <CommandItem
                key={asset.id}
                value={`${asset.asset_tag} ${asset.name}`}
                onSelect={() => {
                  onOpenChange(false);
                  navigate({ to: "/assets/$assetId", params: { assetId: asset.id } });
                }}
              >
                <Boxes className="mr-2 h-4 w-4" />
                <span className="font-medium">{asset.asset_tag}</span>
                <span className="ml-2 truncate text-muted-foreground">{asset.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        <CommandGroup heading="Navigate">
          {routes.map((route) => (
            <CommandItem
              key={route.to}
              value={route.label}
              onSelect={() => {
                onOpenChange(false);
                navigate({ to: route.to });
              }}
            >
              <route.icon className="mr-2 h-4 w-4" />
              {route.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}