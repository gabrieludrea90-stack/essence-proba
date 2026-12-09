import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Leaf, Loader2 } from "lucide-react";
import { LOCAL, supabase, type Session } from "@/lib/backend";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Everything behind this gate reads and writes the shared kitchen, so only signed-in members get in.
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(LOCAL ? ({} as Session) : undefined);
  useEffect(() => {
    if (LOCAL) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <div className="grid min-h-dvh place-items-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!session) return <SignIn />;
  return <>{children}</>;
}

function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  useEffect(() => { emailRef.current?.focus(); }, []);
  // Read the fields directly on submit: iPhone autofill can fill them without firing the events React listens to.
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const email = (emailRef.current?.value ?? "").trim(), password = passRef.current?.value ?? "";
    if (!email || !password) { setError("Scrie emailul și parola."); return; }
    setBusy(true); setError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.code === "invalid_credentials" || /invalid/i.test(error.message) ? "Emailul sau parola nu se potrivesc." : `Nu m-am putut conecta (${error.message}).`);
    } catch (err) {
      setError("Nu pot ajunge la server. Verifică internetul și încearcă din nou.");
    } finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-dvh place-items-center px-5 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <form onSubmit={submit} noValidate className="surface w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground"><Leaf className="h-5 w-5" /></span>
          <div><h1 className="text-2xl font-semibold">Mâncare</h1><p className="text-sm text-muted-foreground">Intră cu contul de la Essence.</p></div>
        </div>
        <label className="block space-y-1.5"><span className="text-sm font-medium">Email</span>
          <Input ref={emailRef} name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="off" autoCorrect="off" enterKeyHint="next" className="h-12 bg-card" /></label>
        <label className="block space-y-1.5"><span className="text-sm font-medium">Parola</span>
          <Input ref={passRef} name="password" type="password" autoComplete="current-password" enterKeyHint="go" className="h-12 bg-card" /></label>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="h-12 w-full rounded-xl text-base" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Intră"}</Button>
      </form>
    </div>
  );
}
