import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, useLocation } from "wouter";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useBalance } from "@/components/modals/credit-topup-modal";
import { pendingPlan, storePlan } from "@/lib/pending-plan";
import { validatePasswordStrength } from "@shared/profile";

const EMAIL_REGEX = /^[^\s@]+@gmail\.com$/i;

export default function AuthPage() {
  const [path, go] = useLocation();
  const signup = path === "/signup";
  const { user, isLoading, error, loginMutation, registerMutation } = useAuth();
  const balance = useBalance();
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const next = new URLSearchParams(location.search).get("next");
  const selected = pendingPlan();
  const busy = loginMutation.isPending || registerMutation.isPending;

  const mark = (k: string) => setTouched((prev) => (prev[k] ? prev : { ...prev, [k]: true }));

  const emailError =
    touched.email && !email.trim()
      ? "Email is required"
      : touched.email && (email.trim().length > 254 || !EMAIL_REGEX.test(email.trim()))
        ? "Only @gmail.com email addresses are allowed"
        : null;
  const usernameError =
    signup && touched.username && !username.trim()
      ? "Username is required"
      : signup && username.trim().length > 30
        ? "Username must be at most 30 characters"
        : null;
  const passwordError = touched.password
    ? !password
      ? "Password is required"
      : signup
        ? validatePasswordStrength(password)
        : null
    : null;
  const confirmError =
    signup && touched.confirm
      ? !confirm
        ? "Please confirm your password"
        : confirm !== password
          ? "Passwords do not match"
          : null
      : null;

  if (isLoading || (user && !selected && balance.isLoading))
    return <p role="status">Loading your account…</p>;
  if (error) return <button onClick={() => location.reload()}>Session unavailable. Retry</button>;
  if (user && !selected && balance.isError)
    return <button onClick={() => balance.refetch()}>Could not load your subscription. Retry</button>;
  if (user)
    return (
      <Redirect
        to={
          selected
            ? "/subscription"
            : next === "/profile/edit" || next === "/profile"
              ? next
              : balance.data?.hasSubscription
                ? "/profile"
                : "/subscription"
        }
      />
    );

  const invalidClass = "border-red-500 focus-visible:ring-red-500";

  return (
    <main className="min-h-screen bg-slate-50 grid place-items-center px-4">
      <Card className="w-full max-w-md p-7 space-y-5">
        <a className="text-primary font-bold" href="/">
          Canar
        </a>
        <h1 className="text-2xl font-semibold">{signup ? "Create your account" : "Welcome back"}</h1>
        {selected && (
          <p className="text-slate-600">
            Continue to {selected} checkout after {signup ? "signup" : "login"}.
          </p>
        )}
        <form
          key={path}
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched({ email: true, username: true, password: true, confirm: true });
            setMessage("");
            const trimmedEmail = email.trim();
            if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_REGEX.test(trimmedEmail)) {
              return;
            }
            if (signup) {
              const trimmedUser = username.trim();
              if (!trimmedUser || trimmedUser.length > 30) return;
            }
            if (!password) {
              return;
            }
            if (signup) {
              const strengthErr = validatePasswordStrength(password);
              if (strengthErr || password !== confirm) return;
              registerMutation.mutate({
                email: trimmedEmail.toLowerCase(),
                password,
                username: username.trim(),
              });
            } else {
              loginMutation.mutate({ username: trimmedEmail.toLowerCase(), password });
            }
          }}
        >
          <div className="block">
            <div className="flex items-baseline gap-1 mb-1">
              <label htmlFor="auth-email" className="text-sm font-medium text-slate-700">
                Email
              </label>
              <span aria-hidden="true" className="text-red-500 text-xs">
                *
              </span>
            </div>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={email}
              aria-invalid={!!emailError}
              className={emailError ? invalidClass : undefined}
              onBlur={() => mark("email")}
              onChange={(e) => {
                mark("email");
                setEmail(e.target.value);
              }}
              required
            />
            {emailError && (
              <p role="alert" className="text-xs text-red-600 mt-1">
                {emailError}
              </p>
            )}
          </div>
          {signup && (
            <div className="block">
              <div className="flex items-baseline gap-1 mb-1">
                <label htmlFor="auth-username" className="text-sm font-medium text-slate-700">
                  Username
                </label>
                <span aria-hidden="true" className="text-red-500 text-xs">
                  *
                </span>
              </div>
              <Input
                id="auth-username"
                name="username"
                maxLength={30}
                value={username}
                aria-invalid={!!usernameError}
                className={usernameError ? invalidClass : undefined}
                onBlur={() => mark("username")}
                onChange={(e) => {
                  mark("username");
                  setUsername(e.target.value.slice(0, 30));
                }}
                required
              />
              {usernameError && (
                <p role="alert" className="text-xs text-red-600 mt-1">
                  {usernameError}
                </p>
              )}
            </div>
          )}
          <div className="block">
            <div className="flex items-baseline gap-1 mb-1">
              <label htmlFor="auth-password" className="text-sm font-medium text-slate-700">
                Password
              </label>
              <span aria-hidden="true" className="text-red-500 text-xs">
                *
              </span>
            </div>
            <div className="relative">
              <Input
                id="auth-password"
                name="password"
                autoComplete={signup ? "new-password" : "current-password"}
                type={showPassword ? "text" : "password"}
                value={password}
                aria-invalid={!!passwordError}
                className={(passwordError ? invalidClass + " " : "") + "pr-10"}
                onBlur={() => mark("password")}
                onChange={(e) => {
                  mark("password");
                  setPassword(e.target.value);
                }}
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <p role="alert" className="text-xs text-red-600 mt-1">
                {passwordError}
              </p>
            )}
          </div>
          {signup && (
            <div className="block">
              <div className="flex items-baseline gap-1 mb-1">
                <label htmlFor="auth-confirm" className="text-sm font-medium text-slate-700">
                  Confirm password
                </label>
                <span aria-hidden="true" className="text-red-500 text-xs">
                  *
                </span>
              </div>
              <div className="relative">
                <Input
                  id="auth-confirm"
                  name="confirm"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  aria-invalid={!!confirmError}
                  className={(confirmError ? invalidClass + " " : "") + "pr-10"}
                  onBlur={() => mark("confirm")}
                  onChange={(e) => {
                    mark("confirm");
                    setConfirm(e.target.value);
                  }}
                  required
                />
                <button
                  type="button"
                  aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmError && (
                <p role="alert" className="text-xs text-red-600 mt-1">
                  {confirmError}
                </p>
              )}
            </div>
          )}
          {message && (
            <p role="alert" className="text-sm text-red-600">
              {message}
            </p>
          )}
          <Button className="w-full" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Sign up" : "Login"}
          </Button>
        </form>
        <p>
          {signup ? "Already have an account? " : "New to Canar? "}
          <button
            className="text-blue-700 underline"
            disabled={busy}
            onClick={() => {
              setMessage("");
              setTouched({});
              setShowPassword(false);
              setShowConfirm(false);
              go((signup ? "/login" : "/signup") + location.search);
            }}
          >
            {signup ? "Login" : "Sign up"}
          </button>
        </p>
        {selected && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (!storePlan(null))
                return setMessage(
                  "Could not clear your selection. Enable session storage and retry.",
                );
              go("/subscription");
            }}
          >
            Cancel selection
          </Button>
        )}
      </Card>
    </main>
  );
}
