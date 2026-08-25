import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Boxes,
  UserCheck,
  ArrowLeftRight,
  Wrench,
  Hammer,
  ClipboardCheck,
  FileBarChart,
  Bell,
  History,
  Settings2,
  ShieldCheck,
  Building2,
  MapPin,
  Briefcase,
  Layers,
  ClipboardList,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/brand/Logo";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABELS } from "@/lib/constants";

const groups = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Asset Register", url: "/assets", icon: Boxes },
    ],
  },
  {
    label: "Lifecycle",
    items: [
      { title: "Assignments", url: "/assignments", icon: UserCheck },
      { title: "Transfers", url: "/transfers", icon: ArrowLeftRight },
      { title: "Maintenance", url: "/maintenance", icon: Wrench },
      { title: "Repairs", url: "/repairs", icon: Hammer },
      { title: "Audits", url: "/audits", icon: ClipboardCheck },
      { title: "Requests", url: "/requests", icon: ClipboardList },
    ],
  },
  {
    label: "Insight",
    items: [
      { title: "Reports", url: "/reports", icon: FileBarChart },
      { title: "Notifications", url: "/notifications", icon: Bell },
      { title: "Activity Log", url: "/activity", icon: History },
    ],
  },
  {
    label: "Organization",
    items: [
      { title: "Hierarchy", url: "/organization", icon: Building2 },
      { title: "Regions", url: "/regions", icon: MapPin },
      { title: "Areas", url: "/areas", icon: Layers },
      { title: "Positions", url: "/positions", icon: Briefcase },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Administration", url: "/administration", icon: Settings2 },
      { title: "Settings", url: "/settings", icon: ShieldCheck },
    ],
  },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { profile, primaryRole } = useAuth();

  return (
    <Sidebar collapsible="icon" className="border-sidebar-border">
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border px-3">
        <Logo subtitle={!collapsed} className="text-sidebar-foreground" />
      </SidebarHeader>
      <SidebarContent className="px-1 py-2">
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            {!collapsed ? (
              <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">
                {group.label}
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = pathname === item.url || pathname.startsWith(`${item.url}/`);
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                        <Link to={item.url} className="flex items-center gap-2.5">
                          <item.icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span className="truncate">{item.title}</span>}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      {!collapsed ? (
        <SidebarFooter className="border-t border-sidebar-border p-3">
          <p className="truncate text-xs font-medium text-sidebar-foreground">{profile?.full_name ?? "—"}</p>
          <p className="truncate text-[11px] text-sidebar-foreground/60">
            {primaryRole ? ROLE_LABELS[primaryRole] : "No role assigned"}
          </p>
        </SidebarFooter>
      ) : null}
    </Sidebar>
  );
}