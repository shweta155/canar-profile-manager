import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useCheckoutState, useStartCheckout } from "@/hooks/use-checkout";
import { RazorpayDemoModal } from "./razorpay-demo-modal";
import { useLocation } from "wouter";

export interface Balance {
  status: string;
  planType?: string;
  hasSubscription: boolean;
  creditsRemaining: number;
  startDate?: string;
  endDate?: string;
  demo: boolean;
  heldCredits: number;
  cancelAtEnd: boolean;
}
export interface Item {
  id: string;
  name?: string;
  credits: number;
  price: number;
  features?: string[];
}

export const price = (paise: number) => "₹" + (paise / 100).toLocaleString("en-IN");

export function useBalance() {
  const { user } = useAuth();
  return useQuery<Balance>({
    queryKey: ["/api/credits", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
export function CreditTopupModal({
  plan,
  replaceExisting = false,
  onClose,
}: {
  plan?: string;
  replaceExisting?: boolean;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [, go] = useLocation();
  const balance = useBalance();
  const gateway = useCheckoutState();
  const start = useStartCheckout();
  const topup = !plan && !!balance.data?.hasSubscription;
  const [choice, choose] = useState(plan);
  const [showRazorpay, setShowRazorpay] = useState(false);
  const isRazorpayDemo = gateway.data?.provider === "razorpay_demo";
  const items = useQuery<Item[]>({
    queryKey: [topup ? "/api/subscription/packs" : "/api/subscription/plans"],
    enabled: !!user && !!balance.data && (!plan || (isRazorpayDemo && replaceExisting)),
    staleTime: Infinity,
    retry: false,
  });
  const preview = useQuery<Item>({
    queryKey: ["/api/subscription/preview/" + encodeURIComponent(choice || ""), user?.id],
    enabled: !!user && !!choice && !topup && !!balance.data && !(isRazorpayDemo && replaceExisting),
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const selected =
    topup || (isRazorpayDemo && replaceExisting)
      ? items.data?.find((i) => i.id === choice || i.name === choice)
      : preview.data;
  const available = gateway.data?.available && !gateway.error;
  const query =
    balance.isError || !balance.data
      ? balance
      : choice && !topup && !(isRazorpayDemo && replaceExisting)
        ? preview
        : items;
  if (showRazorpay && selected && isRazorpayDemo) {
    return (
      <RazorpayDemoModal
        item={{
          ...(topup ? { packId: selected.id } : { planType: selected.name! }),
          title: selected.name ? `${selected.name} Plan` : "Credit Top-Up",
          subtitle: `${selected.credits.toLocaleString("en-IN")} credits`,
          amountPaise: selected.price,
          replaceExisting,
        }}
        onSuccess={() => {
          setShowRazorpay(false);
          onClose();
          if (!topup) go("/profile", { replace: true });
        }}
        onClose={() => {
          setShowRazorpay(false);
          onClose();
        }}
      />
    );
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !start.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-auto w-[94vw] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {choice ? "Review checkout" : topup ? "Buy more credits" : "Choose a subscription"}
          </DialogTitle>
          <DialogDescription>
            {available
              ? isRazorpayDemo
                ? "Razorpay Demo Mode. One month of access after simulated payment. No real charge."
                : "Stripe test mode. One month of access after payment verification. No automatic renewal."
              : "Payments are unavailable. You haven’t been charged. Your subscription and credits are unchanged."}
          </DialogDescription>
        </DialogHeader>
        {query.isError ? (
          <div role="alert">
            <p>{query.error.message}</p>
            <Button variant="outline" onClick={() => query.refetch()}>
              Retry
            </Button>
          </div>
        ) : query.isFetching ? (
          <p role="status">Loading prices…</p>
        ) : !choice ? (
          items.data?.map((i) => (
            <Button key={i.id} variant="outline" onClick={() => choose(i.name || i.id)}>
              {i.name} {i.credits} credits · {price(i.price)}
            </Button>
          ))
        ) : (
          selected && (
            <div className="rounded-lg bg-slate-50 p-4 space-y-2">
              <p className="font-semibold">
                {selected.name || "Top-up"} · {selected.credits.toLocaleString("en-IN")} credits
              </p>
              <p className="text-2xl font-bold">
                {price(selected.price)}
                {selected.name && " / month"}
              </p>
            </div>
          )
        )}
        {gateway.isError && (
          <Button variant="outline" onClick={() => gateway.refetch()}>
            Retry checkout availability
          </Button>
        )}
        {available && selected && (isRazorpayDemo || !preview.isError) && (
          <Button
            disabled={
              start.isPending ||
              (!isRazorpayDemo && preview.isFetching) ||
              gateway.isFetching
            }
            onClick={() => {
              if (isRazorpayDemo) {
                setShowRazorpay(true);
              } else {
                start.mutate(topup ? { topup: selected.id } : selected.name!);
              }
            }}
          >
            {isRazorpayDemo
              ? "Continue to Demo Razorpay"
              : start.isPending
                ? "Opening Stripe…"
                : "Continue to Stripe test checkout"}
          </Button>
        )}
        {start.error && <p role="alert">{start.error.message}</p>}
        <Button disabled={start.isPending} variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </DialogContent>
    </Dialog>
  );
}
