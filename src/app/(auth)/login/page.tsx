"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, Mail, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Input, ToastViewport, toast } from "@/components/ui";

type AuthMode = "signin" | "signup" | "magic";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(() =>
    searchParams.get("error")
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === "magic") {
        const redirectTo = `${window.location.origin}${nextPath}`;
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        setMessage("Check your inbox for a magic sign-in link.");
        toast({ title: "Magic link sent", variant: "success" });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() || undefined },
            emailRedirectTo: `${window.location.origin}${nextPath}`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }
        setMessage(
          "Account created. Check your email to confirm your address before signing in."
        );
        toast({ title: "Account created", variant: "success" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        router.push(nextPath);
        router.refresh();
      }
    } catch (err) {
      const text =
        err instanceof Error ? err.message : "Authentication failed.";
      setErrorMsg(text);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setErrorMsg(null);
    setOauthLoading(true);
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (supabaseUrl && supabaseKey) {
        const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseKey },
        });
        if (settingsRes.ok) {
          const settings = (await settingsRes.json()) as {
            external?: { google?: boolean };
          };
          if (settings.external && settings.external.google === false) {
            setErrorMsg(
              "Google Sign-In is currently disabled in your Supabase project. To enable it: Supabase Dashboard → Authentication → Providers → Google → Enable + add your Google Client ID & Secret, and add /auth/callback to URL Configuration → Redirect URLs."
            );
            setOauthLoading(false);
            return;
          }
        }
      }

      const supabase = createClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath
      )}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
        },
      });
      if (error) throw error;
    } catch (err) {
      const raw =
        err instanceof Error ? err.message : "Could not start Google sign-in.";
      const friendly = /provider is not enabled|unsupported provider/i.test(raw)
        ? "Google Sign-In is not enabled on this Supabase project yet. Enable Google under Supabase Dashboard → Authentication → Providers → Google (with redirect URL /auth/callback), or sign in with Email / Magic Link."
        : raw;
      setErrorMsg(friendly);
      setOauthLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F5] px-4 py-12 text-[#1F1E1C]">
      <div className="mb-6 w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5952] hover:text-[#1F1E1C] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Back to Koto</span>
        </Link>
      </div>

      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#C96442] text-sm font-semibold text-[#FFFFFF]">
            K
          </span>
          <div>
            <h1 className="font-editorial text-2xl font-medium text-[#1F1E1C] leading-none">
              {mode === "signup"
                ? "Create your Koto account"
                : mode === "magic"
                  ? "Sign in with a magic link"
                  : "Welcome back to Koto"}
            </h1>
          </div>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#8C887E]">
          <Lock className="h-3 w-3 text-[#C96442]" strokeWidth={1.5} />
          <span>Private workspace — your itineraries stay yours.</span>
        </p>

        <div className="mt-5 grid grid-cols-3 gap-1 rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] p-1">
          {(
            [
              ["signin", "Sign In"],
              ["signup", "Sign Up"],
              ["magic", "Magic Link"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                setErrorMsg(null);
                setMessage(null);
              }}
              className={`rounded-[9px] py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === key
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === "signup" ? (
            <Input
              label="Full name"
              type="text"
              placeholder="Aoi Tanaka"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
            />
          ) : null}

          <Input
            label="Email address"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />

          {mode !== "magic" ? (
            <Input
              label="Password"
              type="password"
              required
              minLength={6}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
            />
          ) : null}

          {errorMsg ? (
            <p className="rounded-[10px] border border-[#EBC6BE] bg-[#FDF0ED] px-3 py-2 text-xs text-[#A63A26]">
              {errorMsg}
            </p>
          ) : null}

          {message ? (
            <p className="rounded-[10px] border border-[#CEE0D5] bg-[#EBF2EE] px-3 py-2 text-xs text-[#38664D]">
              {message}
            </p>
          ) : null}

          <Button
            type="submit"
            loading={loading}
            className="w-full"
            size="lg"
            iconLeft={
              mode === "magic" ? (
                <Mail className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Sparkles className="h-4 w-4" strokeWidth={1.5} />
              )
            }
          >
            {mode === "signup"
              ? "Create account"
              : mode === "magic"
                ? "Send magic link"
                : "Sign in"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E8E4DA]" />
          <span className="text-[11px] uppercase tracking-wider text-[#8C887E]">
            or
          </span>
          <div className="h-px flex-1 bg-[#E8E4DA]" />
        </div>

        <Button
          type="button"
          variant="secondary"
          size="lg"
          loading={oauthLoading}
          onClick={handleGoogleOAuth}
          className="w-full"
        >
          Continue with Google
        </Button>
      </Card>

      <ToastViewport />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F5] text-sm text-[#8C887E]">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
