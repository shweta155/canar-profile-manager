import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "./use-auth";

export interface Checkout {
  id: string;
  planType: string;
  status:
    "creating" | "open" | "processing" | "paid" | "review" | "cancelled" | "expired" | "failed";
}

export function useCheckoutState() {
  const { user } = useAuth();
  return useQuery<{
    available: boolean;
    provider?: "stripe_test" | "razorpay_demo" | null;
    pending: Checkout | null;
  }>({
    queryKey: ["/api/subscription/checkout", user?.id],
    enabled: !!user,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useStartCheckout() {
  return useMutation({
    mutationFn: async (selection: string | { topup: string }) => {
      const topup = typeof selection === "object";
      const response = await apiRequest(
        "POST",
        topup ? "/api/subscription/credits/topup" : "/api/subscription/subscribe",
        topup ? { packId: selection.topup } : { planType: selection },
      );
      const order: Checkout & { url?: string } = await response.json();
      if (order.url && new URL(order.url).origin !== "https://checkout.stripe.com")
        throw Error("Unexpected payment destination.");
      window.location.assign(order.url || "/subscription?checkout=" + encodeURIComponent(order.id));
    },
  });
}
