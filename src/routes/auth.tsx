import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  ShieldCheck,
  Send,
  Trash2,
} from "lucide-react";
import { Logo, Msg, ThemeToggleButton } from "@/components/tool-shell";
import { useAuth } from "@/hooks/use-auth";
import { getMissingFirebaseKeys, isNativeCapacitor } from "@/lib/firebase";
import { getInitials } from "@/lib/settings-store";
import { toast } from "sonner";

type AuthMode = "login" | "register" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode: AuthMode } => ({
    mode: s["mode"] === "register" || s["mode"] === "forgot" ? s["mode"] : "login",
  }),
  head: () => ({
    meta: [
      { title: "Sign In & Account — INDUS PDF" },
      {
        name: "description",
        content: "Sign in, register, reset password, or continue with Google in INDUS PDF.",
      },
    ],
  }),
  component: AuthPage,
});

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.3 7.3l3.2 2.3C7.4 7.7 9.5 6.3 12 6.3c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 8.2 2.2 4.9 4.3 3.3 7.3z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.5 0 4.6-.8 6.1-2.3l-2.8-2.3c-.8.5-1.8.9-3.3.9-2.5 0-4.6-1.7-5.4-4l-3.2 2.5c1.6 3.1 4.9 5.2 8.6 5.2z"
      />
      <path
        fill="#4285F4"
        d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.3-1.1 2.4-2.1 3l2.8 2.3c1.7-1.5 2.7-3.8 2.7-6.6z"
      />
    </svg>
  );
}

function AuthPage() {
  const { mode: initialMode } = Route.useSearch();
  const nav = useNavigate();
  const {
    user,
    loading,
    configured,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
    signInWithGoogle,
    resendVerification,
    signOutUser,
    deleteAccount,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "register" | "forgot">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [wipeLocalOnDelete, setWipeLocalOnDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [nativeApp] = useState(() => isNativeCapacitor());
  const missingKeys = getMissingFirebaseKeys();

  const switchMode = (next: "login" | "register" | "forgot") => {
    setMode(next);
    setMsg({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg({});

    if (!email.trim()) {
      setMsg({ error: "Enter your email address." });
      return;
    }

    if (mode === "forgot") {
      setBusy(true);
      try {
        await resetPassword(email);
        setMsg({
          ok: `Password reset link sent to ${email.trim()}. Check your inbox (and spam folder).`,
        });
      } catch (err) {
        setMsg({ error: err instanceof Error ? err.message : "Could not send reset email." });
      }
      setBusy(false);
      return;
    }

    if (password.length < 6) {
      setMsg({ error: "Password must be at least 6 characters long." });
      return;
    }

    if (mode === "register") {
      if (!name.trim()) {
        setMsg({ error: "Enter your full name." });
        return;
      }
      if (password !== confirmPwd) {
        setMsg({ error: "Passwords do not match." });
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "register") {
        await registerWithEmail(name, email, password);
        toast.success("Account created and signed in!");
        void nav({ to: "/" });
      } else {
        await signInWithEmail(email, password);
        toast.success("Signed in to INDUS PDF");
        void nav({ to: "/" });
      }
    } catch (err) {
      setMsg({ error: err instanceof Error ? err.message : "Authentication failed." });
    }
    setBusy(false);
  };

  const handleGoogle = async () => {
    setMsg({});
    setBusy(true);
    try {
      await signInWithGoogle();
      toast.success("Signed in with Google");
      void nav({ to: "/" });
    } catch (err) {
      setMsg({ error: err instanceof Error ? err.message : "Google Sign-In failed." });
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-backdrop sm:py-8">
      <div className="mx-auto min-h-screen max-w-lg bg-card px-5 pb-safe pt-[max(1.5rem,var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] sm:min-h-0 sm:rounded-[2.5rem] sm:pt-6 sm:shadow-glow">
        <header className="flex items-center justify-between">
          <Link
            to="/"
            aria-label="Back to Home"
            className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
          <Logo size="sm" />
          <ThemeToggleButton />
        </header>

        <div className="mt-7 flex flex-col items-center text-center">
          <img
            src="/icon-192.png"
            alt="INDUS PDF"
            decoding="async"
            className="h-16 w-16 rounded-2xl object-cover shadow-glow ring-1 ring-border"
          />
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight">
            {user
              ? "Your Account"
              : mode === "register"
                ? "Create Account"
                : mode === "forgot"
                  ? "Reset Password"
                  : "Welcome Back"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {user
              ? "Signed in to INDUS PDF · Your Documents. Your Control."
              : mode === "forgot"
                ? "Enter your email and we will send a password reset link."
                : nativeApp
                  ? "Sign in or register with Email & Password to manage your INDUS PDF profile."
                  : "Sign in with Email or Google to manage your INDUS PDF profile."}
          </p>
        </div>

        {!configured && !user && (
          <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-foreground space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Firebase Authentication Setup Required</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Add your Firebase Web App keys (<code>VITE_FIREBASE_API_KEY</code>,{" "}
              <code>VITE_FIREBASE_AUTH_DOMAIN</code>, <code>VITE_FIREBASE_PROJECT_ID</code>,{" "}
              <code>VITE_FIREBASE_APP_ID</code>) to{" "}
              <code>{nativeApp ? "GitHub Actions Repository Secrets" : ".env.local"}</code> and
              enable Email/Password + Google providers in Firebase Console.
              {missingKeys.length > 0 && (
                <>
                  {" "}
                  Missing in this build: <code>{missingKeys.join(", ")}</code>.
                </>
              )}
            </p>
            <Link to="/" className="inline-block font-semibold text-primary hover:underline">
              Continue using PDF tools offline →
            </Link>
          </div>
        )}

        {loading ? (
          <div className="mt-8 rounded-3xl border bg-background p-8 text-center text-sm text-muted-foreground">
            Checking session…
          </div>
        ) : user ? (
          <div className="mt-6 space-y-5 rounded-3xl border bg-background p-5 shadow-soft">
            <div className="flex items-center gap-4">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? "User avatar"}
                  className="h-14 w-14 rounded-2xl object-cover ring-1 ring-border"
                />
              ) : (
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand font-display text-lg font-bold text-primary-foreground shadow-glow">
                  {getInitials(user.displayName || user.email || "NB")}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold">
                  {user.displayName || "INDUS PDF User"}
                </p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await resendVerification();
                          toast.success("Verification email sent!");
                        } catch (err) {
                          setMsg({ error: err instanceof Error ? err.message : "Failed to send" });
                        }
                        setBusy(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 hover:bg-amber-500/25 dark:text-amber-400"
                    >
                      <Send className="h-3 w-3" /> Verify Email (Resend)
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Link
                to="/"
                className="flex items-center justify-center rounded-2xl bg-brand px-4 py-3 text-xs font-semibold text-primary-foreground shadow-glow"
              >
                Open Dashboard
              </Link>
              <Link
                to="/settings"
                className="flex items-center justify-center rounded-2xl border bg-card px-4 py-3 text-xs font-semibold hover:bg-muted"
              >
                App Settings
              </Link>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await signOutUser();
                toast.success("Signed out");
                setBusy(false);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border bg-card px-4 py-3 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>

            <div className="border-t pt-4">
              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteOpen(true);
                    setMsg({});
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive hover:bg-destructive/15"
                >
                  <Trash2 className="h-4 w-4" /> Delete Account Permanently
                </button>
              ) : (
                <div className="space-y-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
                  <p className="text-xs font-bold text-destructive">
                    Permanently delete your INDUS PDF account?
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    This removes your login credentials immediately and cannot be undone.
                  </p>
                  {user.providerIds.includes("password") && (
                    <label className="block text-xs font-medium text-muted-foreground">
                      Confirm Password (required if session is old)
                      <input
                        type="password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="Current password"
                        className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                      />
                    </label>
                  )}
                  <label className="flex items-center gap-2 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={wipeLocalOnDelete}
                      onChange={(e) => setWipeLocalOnDelete(e.target.checked)}
                      className="h-4 w-4 accent-destructive"
                    />
                    Also clear locally saved PDFs and signatures on this device
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setMsg({});
                        try {
                          await deleteAccount({
                            ...(deletePassword ? { currentPassword: deletePassword } : {}),
                            clearLocalLibrary: wipeLocalOnDelete,
                          });
                          toast.success("Account deleted permanently");
                          setConfirmDeleteOpen(false);
                        } catch (err) {
                          setMsg({
                            error: err instanceof Error ? err.message : "Could not delete account.",
                          });
                        }
                        setBusy(false);
                      }}
                      className="flex-1 rounded-xl bg-destructive px-3 py-2 text-xs font-semibold text-destructive-foreground"
                    >
                      {busy ? "Deleting…" : "Confirm Delete"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="rounded-xl border bg-card px-3 py-2 text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
            <Msg {...msg} />
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {mode !== "forgot" && (
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border bg-background p-1">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                    mode === "login"
                      ? "bg-brand text-primary-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                    mode === "register"
                      ? "bg-brand text-primary-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Register
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-muted-foreground">
                    Full Name
                  </label>
                  <div className="mt-1 flex items-center gap-2 rounded-2xl border bg-background px-3.5 py-2.5 focus-within:border-primary">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (msg.error) setMsg({});
                      }}
                      placeholder="Nihar Ranjan Biswal"
                      className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-hidden"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-muted-foreground">
                  Email Address
                </label>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border bg-background px-3.5 py-2.5 focus-within:border-primary">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (msg.error) setMsg({});
                    }}
                    placeholder="you@example.com"
                    className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-hidden"
                  />
                </div>
              </div>

              {mode !== "forgot" && (
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-medium text-muted-foreground">
                    Password
                  </label>
                  <div className="mt-1 flex items-center gap-2 rounded-2xl border bg-background px-3.5 py-2.5 focus-within:border-primary">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <input
                      id="auth-password"
                      type={showPwd ? "text" : "password"}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (msg.error) setMsg({});
                      }}
                      placeholder="At least 6 characters"
                      className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((s) => !s)}
                      aria-label={showPwd ? "Hide password" : "Show password"}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === "register" && (
                <div>
                  <label htmlFor="auth-confirm" className="block text-xs font-medium text-muted-foreground">
                    Confirm Password
                  </label>
                  <div className="mt-1 flex items-center gap-2 rounded-2xl border bg-background px-3.5 py-2.5 focus-within:border-primary">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <input
                      id="auth-confirm"
                      type={showPwd ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPwd}
                      onChange={(e) => {
                        setConfirmPwd(e.target.value);
                        if (msg.error) setMsg({});
                      }}
                      placeholder="Re-enter password"
                      className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-hidden"
                    />
                  </div>
                </div>
              )}

              {mode === "login" && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <Msg {...msg} />

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-2xl bg-brand py-3.5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
              >
                {busy
                  ? "Please wait…"
                  : mode === "register"
                    ? "Create Account"
                    : mode === "forgot"
                      ? "Send Password Reset Link"
                      : "Sign In"}
              </button>

              {mode === "forgot" && (
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="w-full rounded-2xl border py-2.5 text-xs font-semibold hover:bg-muted"
                >
                  Back to Sign In
                </button>
              )}
            </form>

            {mode !== "forgot" && !nativeApp && (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t" />
                  <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    or continue with
                  </span>
                  <div className="flex-1 border-t" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="flex w-full items-center justify-center gap-2.5 rounded-2xl border bg-background px-4 py-3.5 text-sm font-semibold text-foreground shadow-soft transition hover:bg-muted disabled:opacity-50"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
              </>
            )}

            <Link
              to="/"
              className="flex w-full items-center justify-center rounded-2xl border bg-background py-2.5 text-xs font-semibold text-primary hover:bg-muted"
            >
              Continue without Sign In (Use Offline Tools)
            </Link>

            <div className="flex items-start gap-2 rounded-2xl bg-muted/60 p-3 text-[11px] text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>
                Your PDF documents stay 100% private in your device&apos;s local library. By
                continuing, you agree to our{" "}
                <Link to="/terms" className="font-semibold text-primary hover:underline">
                  Terms
                </Link>{" "}
                &amp;{" "}
                <Link to="/privacy" className="font-semibold text-primary hover:underline">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
