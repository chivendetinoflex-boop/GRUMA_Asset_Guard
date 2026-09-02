import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, Users, MapPin, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/services/api";
import { ROLE_LABELS, type AppRole } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/organization")({
  head: () => ({
    meta: [
      { title: "Organization Hierarchy — GRUMA" },
      { name: "description", content: "View the complete organizational structure with regions, departments, and employees." },
    ],
  }),
  component: OrganizationPage,
});

function OrganizationPage() {
  const { data: hierarchy, isLoading } = useQuery({
    queryKey: ["organization-hierarchy"],
    queryFn: api.organizationHierarchy,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Organization Hierarchy" description="View the complete organizational structure." />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const authorityLevels: Array<{ role: AppRole; description: string }> = [
    { role: "SUPER_USER", description: "Full system authority and final approval responsibility." },
    { role: "SYSTEM_ADMINISTRATOR", description: "System governance, users, roles, settings and organization administration." },
    { role: "REGIONAL_MANAGER", description: "Oversight and approval authority across assigned regions." },
    { role: "SUPERVISOR", description: "Team-level operational oversight, custody and lifecycle approvals." },
    { role: "CLERK", description: "Day-to-day asset register operations and lifecycle processing." },
    { role: "finance_officer", description: "Financial review, asset costs, depreciation and write-off decisions." },
    { role: "ict_admin", description: "Technology asset administration, maintenance and technical records." },
    { role: "dept_manager", description: "Department-level review and approval of requests and transfers." },
    { role: "auditor", description: "Independent asset verification and audit trail review." },
    { role: "employee", description: "View assigned assets, submit requests and acknowledge custody." },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Organization Hierarchy" description="View the complete organizational structure with regions, departments, and employee hierarchies." />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              Total Regions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{hierarchy?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              Total Departments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {hierarchy?.reduce((sum, r) => sum + (r.departments?.length ?? 0), 0) ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="w-4 h-4" />
              Total Employees
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {hierarchy?.reduce((sum, r) => sum + r.departments.reduce((dsum, d) => dsum + (d.employees?.length ?? 0), 0), 0) ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <CardTitle>Authority levels</CardTitle>
              <CardDescription>
                System roles are listed from the highest level of authority to the lowest. Role permissions determine the actions available at each level.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 lg:grid-cols-2">
            {authorityLevels.map((level, index) => (
              <div key={level.role} className="flex items-start gap-3 rounded-lg border border-border bg-muted/20 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <p className="font-semibold">{ROLE_LABELS[level.role]}</p>
                    <span className="text-xs text-muted-foreground">{level.role}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{level.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-6">
        {hierarchy?.map((region) => (
          <Card key={region.id}>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                <div>
                  <CardTitle>{region.name}</CardTitle>
                  <CardDescription>Code: {region.code}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {region.areas?.length > 0 && (
                <div className="mb-4">
                  <h4 className="font-semibold text-sm text-gray-700 mb-2">Areas:</h4>
                  <div className="flex flex-wrap gap-2">
                    {region.areas.map((area) => (
                      <span key={area.id} className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                        {area.name} ({area.code})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {region.departments?.length > 0 ? (
                <div className="space-y-4">
                  <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    Departments ({region.departments.length})
                  </h4>
                  {region.departments.map((dept) => (
                    <div key={dept.id} className="border-l-2 border-gray-200 pl-4 space-y-2">
                      <div className="font-semibold text-gray-900">{dept.name}</div>
                      <div className="text-sm text-gray-600">Code: {dept.code}</div>

                      {dept.employees?.length > 0 && (
                        <div className="mt-3 space-y-2">
                          <div className="text-sm font-medium text-gray-700 flex items-center gap-2">
                            <Users className="w-3 h-3" />
                            Employees ({dept.employees.length})
                          </div>
                          <div className="space-y-1 ml-4">
                            {dept.employees.map((emp) => (
                              <div key={emp.id} className="text-sm bg-gray-50 p-2 rounded flex justify-between items-center">
                                <div>
                                  <div className="font-medium text-gray-900">{emp.name}</div>
                                  <div className="text-xs text-gray-600">{emp.position}</div>
                                </div>
                                {emp.subordinateCount > 0 && (
                                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-medium">
                                    {emp.subordinateCount} subordinate{emp.subordinateCount !== 1 ? "s" : ""}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500">No departments in this region</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
