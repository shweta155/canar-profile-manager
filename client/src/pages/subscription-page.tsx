import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useCheckoutState, useStartCheckout, type Checkout } from "@/hooks/use-checkout";
import { isPlanName, pendingPlan, storePlan } from "@/lib/pending-plan";
import {
  CreditTopupModal,
  useBalance,
  price,
  type Item,
} from "@/components/modals/credit-topup-modal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function SubscriptionPage() {
  const { user, isLoading, error, logoutMutation } = useAuth();
  const [, go] = useLocation();
  const plans = useQuery<Item[]>({ queryKey: ["/api/subscription/plans"], staleTime: Infinity, retry: false });
  const balance = useBalance();
  const info = balance.data;
  const gateway = useCheckoutState();
  const start = useStartCheckout();
  const params = new URLSearchParams(location.search);
  const returned = params.get("checkout");
  const orderId = returned || gateway.data?.pending?.id;
  const orderPath = "/api/subscription/checkout/" + encodeURIComponent(orderId || "");
  const order = useQuery<Checkout>({
    queryKey: [orderPath, user?.id],
    enabled: !!orderId && !!user,
    staleTime: 0,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchInterval: (q) =>
      ["open", "processing", "creating"].includes(q.state.data?.status || "") ? 4000 : false,
  });
  const check = useMutation({
    mutationFn: async (action: "cancel" | "refresh") => {
      await apiRequest("POST", orderPath, { action });
      await order.refetch();
    },
  });
  const status = order.data?.status;
  const checked = useRef<string>();
  const refresh = check.mutate;
  useEffect(() => {
    if (!returned || checked.current === returned || (status !== "open" && status !== "processing"))
      return;
    checked.current = returned;
    refresh("refresh");
  }, [returned, status, refresh]);
  useEffect(() => {
    if (status === "cancelled" && !order.isError) storePlan(null);
    if (status !== "paid" || !user || !orderId || order.isFetching || order.isError) return;
    storePlan(null);
    queryClient.removeQueries({ queryKey: ["/api/subscription/checkout", user.id], exact: true });
    queryClient.invalidateQueries({ queryKey: ["/api/credits", user.id] });
    go("/profile", { replace: true });
  }, [status, user, orderId, order.isFetching, order.isError, go]);
  const [selection, select] = useState(pendingPlan);
  const [confirmExisting, setConfirmExisting] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const cancel = useMutation({
    mutationFn: (immediate?: boolean) =>
      apiRequest("POST", "/api/subscription/cancel", immediate ? { immediate: true } : {}),
    onSuccess: () => {
      balance.refetch();
    },
  });
  const clear = () => {
    setStorageError(!storePlan(null));
    select(null);
    setConfirmExisting(false);
    setReplaceExisting(false);
  };
  const isRazorpayDemo = gateway.data?.provider === "razorpay_demo";
  const blocked = !isRazorpayDemo && !!(info?.creditsRemaining || info?.heldCredits);
  const current = info?.hasSubscription ? info.planType : null;
  const busy = cancel.isPending || check.isPending || start.isPending;
  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        <nav className="flex items-center gap-3 flex-wrap">
          <a className="mr-auto text-primary text-2xl font-bold" href="/">
            Canar
          </a>
          <Button
            variant="outline"
            disabled={busy || isLoading || !!error}
            onClick={() => go(user ? "/profile" : "/login")}
          >
            {user ? "My profile" : "Login"}
          </Button>
          {user && (
            <Button
              variant="ghost"
              disabled={busy || logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              Log out
            </Button>
          )}
        </nav>
        <h1 className="font-bold text-center text-3xl">Choose your plan</h1>
        {orderId && user && (
          <Card className="p-5 space-y-3">
            <h2 className="font-semibold">Stripe test checkout {order.data?.planType}</h2>
            <p role="status">
              {order.isError
                ? "Unable to load this checkout."
                : status === "paid"
                  ? "Payment verified. Opening your profile…"
                  : status === "review"
                    ? "Payment received. Please contact support for account review."
                    : status === "failed"
                      ? "Payment failed. No credits were added."
                      : status === "cancelled"
                        ? "Checkout cancelled."
                        : status === "expired"
                          ? "Checkout expired."
                          : status === "processing"
                            ? "Payment pending verification."
                            : status === "open" || status === "creating"
                              ? "Checkout is incomplete. Resume or cancel it."
                              : "Checking payment status…"}
            </p>
            <div className="flex flex-wrap gap-2">
              {order.data && (status === "open" || status === "creating") && (
                <Button disabled={busy} onClick={() => start.mutate(order.data!.planType)}>
                  Resume checkout
                </Button>
              )}
              {(status === "open" || status === "creating") && (
                <Button variant="outline" disabled={busy} onClick={() => check.mutate("cancel")}>
                  Cancel checkout
                </Button>
              )}
              {(status === "open" || status === "processing") && (
                <Button variant="outline" disabled={busy} onClick={() => check.mutate("refresh")}>
                  Check payment
                </Button>
              )}
              {order.isError && <Button onClick={() => order.refetch()}>Retry</Button>}
              {(order.isError || ["cancelled", "expired", "failed"].includes(status || "")) && (
                <Button
                  onClick={() => {
                    clear();
                    window.location.replace("/subscription");
                  }}
                >
                  Back to plans
                </Button>
              )}
            </div>
            {(check.error || start.error) && (
              <p role="alert">{(check.error || start.error)?.message}</p>
            )}
          </Card>
        )}
        {(plans.isLoading || balance.isLoading || isLoading) && <p role="status">Loading…</p>}
        {storageError && (
          <p role="alert">Could not update your selection. Enable session storage and retry.</p>
        )}
        {selection && !user && !isLoading && !error && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span>{selection} selected</span>
            <Button onClick={() => go("/signup")}>Continue to signup</Button>
            <Button variant="ghost" onClick={clear}>
              Cancel selection
            </Button>
          </div>
        )}
        {(plans.error || balance.error || error) && (
          <button onClick={() => location.reload()}>Could not load plans or account. Retry</button>
        )}
        {info && (
          <Card className="p-5 space-y-2">
            <h2 className="font-semibold">
              {info.demo ? "Demo · " : ""}
              {info.planType || "No subscription"} · {info.status}
            </h2>
            <p>
              {info.creditsRemaining} available credits{" "}
              {info.heldCredits > 0 && " · " + info.heldCredits + " retained on your previous plan"}
            </p>
            {info.startDate && (
              <p>
                Activated {new Date(info.startDate).toLocaleDateString()}{" "}
                {info.endDate &&
                  " · " +
                    (info.cancelAtEnd ? "Ends " : "Expires ") +
                    new Date(info.endDate).toLocaleDateString()}
              </p>
            )}
            {blocked && <p>Plan changes and renewals are on hold while unused credits remain.</p>}
            {current && info.demo && !info.cancelAtEnd && (
              <Button
                variant="outline"
                disabled={busy || !!orderId}
                onClick={() => {
                  if (confirm("Cancel at the end of this period?")) cancel.mutate(false);
                }}
              >
                Cancel at period end
              </Button>
            )}
            {cancel.error && <p role="alert">{cancel.error.message}</p>}
          </Card>
        )}
        {!orderId && selection && user && (blocked || selection === current) && (
          <p>
            {selection} selected.{" "}
            {selection === current
              ? "You already have this plan."
              : "Switching is currently unavailable."}{" "}
            <button className="underline" onClick={clear}>
              Clear selection
            </button>
          </p>
        )}
        <div className="grid md:grid-cols-2 gap-6">
          {plans.data?.map((item) => (
            <Card
              key={item.id}
              className={"p-7 space-y-5 " + (item.id === "premium" ? "border-primary" : "")}
            >
              <h2 className="text-2xl font-semibold">{item.name}</h2>
              <p>
                <strong className="text-4xl">{price(item.price)}</strong> /month
              </p>
              <p>{item.credits.toLocaleString("en-IN")} credits included</p>
              <ul className="space-y-3 min-h-32">
                {item.features?.map((f) => (
                  <li className="flex gap-2" key={f}>
                    <Check className="text-primary w-5" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                className="w-full"
                variant={item.id === "basic" ? "outline" : "default"}
                disabled={
                  busy ||
                  (!!user && (!!orderId || gateway.isLoading)) ||
                  isLoading ||
                  !!error ||
                  balance.isLoading ||
                  balance.isError ||
                  blocked ||
                  (!isRazorpayDemo && current === item.name)
                }
                onClick={() => {
                  if (!isPlanName(item.name) || !storePlan(item.name)) return setStorageError(true);
                  setStorageError(false);
                  select(item.name);
                  if (!user) {
                    go("/signup");
                    return;
                  }
                  if (info?.hasSubscription) {
                    setConfirmExisting(true);
                    setReplaceExisting(false);
                  } else {
                    setConfirmExisting(false);
                    setReplaceExisting(false);
                  }
                }}
              >
                {current === item.name
                  ? "Current plan (Manage)"
                  : current
                    ? "Switch to " + item.name
                    : "Select " + item.name}
              </Button>
            </Card>
          ))}
        </div>
        <p className="text-slate-600 text-center">
          Each changed section costs 5 credits. Viewing and PDF exports are free.
        </p>
        {user &&
          confirmExisting &&
          info?.hasSubscription &&
          selection && (
            <Dialog
              open
              onOpenChange={(open) => {
                if (!open && !cancel.isPending) clear();
              }}
            >
              <DialogContent className="w-[94vw] sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Active subscription found</DialogTitle>
                  <DialogDescription>
                    You already have an active <strong>{current}</strong> plan with{" "}
                    <strong>{info.creditsRemaining}</strong> credits remaining. Would you like to
                    cancel your current plan or {selection === current ? "keep it" : `upgrade / switch to ${selection}`}?
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-2 pt-2">
                  {selection !== current && (
                    <Button
                      disabled={cancel.isPending}
                      onClick={() => {
                        setConfirmExisting(false);
                        setReplaceExisting(true);
                      }}
                    >
                      Upgrade / Switch to {selection}
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    disabled={cancel.isPending}
                    onClick={async () => {
                      await cancel.mutateAsync(true);
                      setConfirmExisting(false);
                      setReplaceExisting(false);
                      if (selection === current) {
                        clear();
                      }
                    }}
                  >
                    {cancel.isPending ? "Cancelling…" : "Cancel current plan"}
                  </Button>
                  <Button variant="outline" disabled={cancel.isPending} onClick={clear}>
                    Keep current plan
                  </Button>
                </div>
                {cancel.error && (
                  <p role="alert" className="text-sm text-red-600">
                    {cancel.error.message}
                  </p>
                )}
              </DialogContent>
            </Dialog>
          )}
        {user &&
          !orderId &&
          !gateway.isLoading &&
          info &&
          !balance.error &&
          selection &&
          !confirmExisting &&
          !blocked &&
          (replaceExisting || selection !== current) && (
            <CreditTopupModal
              key={selection + "-" + replaceExisting}
              plan={selection}
              replaceExisting={replaceExisting}
              onClose={clear}
            />
          )}
      </div>
    </main>
  );
}
