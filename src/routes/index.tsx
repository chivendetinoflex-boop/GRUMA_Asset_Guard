import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, ClipboardCheck, FileBarChart, QrCode, ShieldCheck, Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/Logo";
import { ORG } from "@/lib/constants";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GRUMA Asset Register — Enterprise Asset Management" },
      {
        name: "description",
        content:
          "GRUMA's centralised asset register: procurement, allocation, transfers, maintenance, repairs, audits, documents and reporting in one enterprise system.",
      },
      { property: "og:title", content: "GRUMA Asset Register — Enterprise Asset Management" },
      {
        property: "og:description",
        content: "Replace spreadsheets with a single register covering every company asset from purchase to disposal.",
      },
    ],
  }),
  component: Landing,
});

const capabilities = [
  { icon: Boxes, title: "Complete register", body: "Every asset, tagged, categorised and traceable to a custodian, department and location." },
  { icon: Wrench, title: "Maintenance & repairs", body: "Schedules, vendors, technicians, costs and reminders before service falls due." },
  { icon: ClipboardCheck, title: "Physical audits", body: "Verify found, missing, damaged or misplaced assets and produce audit-ready evidence." },
  { icon: QrCode, title: "QR & barcodes", body: "Every asset carries a scannable code that opens its record instantly." },
  { icon: FileBarChart, title: "Reports & exports", body: "Register, depreciation, movement and cost reports exported to CSV or print-to-PDF." },
  { icon: ShieldCheck, title: "Role-based control", body: "Six roles from System Administrator to Auditor, enforced in the database itself." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5">
        <Logo />
        <Button asChild size="sm">
          <Link to="/auth">
            Sign in <ArrowRight className="ml-1.5 h-4 w-4" />
          </Link>
        </Button>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-brand-gradient opacity-[0.06]" />
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 pb-16 pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-24">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3 py-1 text-xs font-medium text-primary">
              Enterprise Asset Management
            </span>
            <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.08] sm:text-5xl">
              One register for every asset {ORG.shortName} owns.
            </h1>
            <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground">
              Purpose-built for {ORG.legalName}. Track procurement, allocation, movement, maintenance, repairs,
              audits, documents and disposal across every branch — with a permanent audit trail behind each change.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/auth">
                  Open the register <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/auth">Request access</Link>
              </Button>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-6">
              {[
                ["12", "Asset categories"],
                ["6", "Access roles"],
                ["100k+", "Assets supported"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-2xl font-semibold text-primary">{value}</dt>
                  <dd className="text-xs text-muted-foreground">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {capabilities.map((item, index) => (
              <div
                key={item.title}
                className="card-elevated animate-rise p-4"
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald/12 text-emerald">
                  <item.icon className="h-4 w-4" />
                </span>
                <p className="mt-3 text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-6">
        <p className="mx-auto max-w-6xl px-5 text-xs text-muted-foreground">
          © {new Date().getFullYear()} {ORG.shortName}. All Rights Reserved.
        </p>
      </footer>
    </div>
  );
}
