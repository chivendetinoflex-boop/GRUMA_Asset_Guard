import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { notify } from "@/lib/notifications";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand/Logo";
import { api } from "@/services/api";
import { ORG } from "@/lib/constants";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — GRUMA Asset Register" },
      { name: "description", content: "Secure sign-in for the GRUMA enterprise asset register." },
      { property: "og:title", content: "Sign in — GRUMA Asset Register" },
      { property: "og:description", content: "Authorised access to GRUMA's enterprise asset management system." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  useEffect(() => {
    api.auth.me().then(() => navigate({ to: "/dashboard", replace: true })).catch(() => undefined);
  }, [navigate]);

  const signInForm = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  async function onSignIn(values: z.infer<typeof signInSchema>) {
    setBusy(true);
    try {
      await api.auth.login(values.email, values.password);
      notify.success("Welcome back");
      navigate({ to: "/dashboard", replace: true });
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "Unable to sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-gradient p-10 text-brand-foreground lg:flex">
        <Link to="/" className="w-fit">
          <Logo className="[&_span]:text-brand-foreground" />
        </Link>
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Enterprise asset control, end to end.</h2>
          <p className="mt-4 text-sm leading-relaxed text-brand-foreground/80">
            {ORG.legalName} manages every asset lifecycle event — procurement, custody, transfers, maintenance,
            repairs, audits and disposal — from one governed register with a permanent activity trail.
          </p>
          <div className="mt-8 flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 p-3 text-xs">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Role-based permissions enforced at the database layer.
          </div>
        </div>
        <p className="text-xs text-brand-foreground/60">Internal system — authorised users only.</p>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold">Sign in to the register</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Use your {ORG.shortName} work email address.
          </p>

          <form className="mt-7 space-y-4" onSubmit={signInForm.handleSubmit(onSignIn)}>
            <div className="space-y-1.5">
              <Label htmlFor="signin-email">Work email</Label>
              <Input id="signin-email" type="email" autoComplete="email" {...signInForm.register("email")} />
              <FieldError message={signInForm.formState.errors.email?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signin-password">Password</Label>
              <div className="relative">
                <Input
                  id="signin-password"
                  type={passwordVisible ? "text" : "password"}
                  autoComplete="current-password"
                  className="pr-10"
                  {...signInForm.register("password")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-9 w-9 text-muted-foreground hover:text-foreground"
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                  title={passwordVisible ? "Hide password" : "Show password"}
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  {passwordVisible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              <FieldError message={signInForm.formState.errors.password?.message} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Sign in
            </Button>
            <p className="text-xs text-muted-foreground">Accounts are created by an administrator.</p>
          </form>
        </div>
      </div>
    </div>
  );
}

function FieldError({ message }: { message?: string | undefined }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}
