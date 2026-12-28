import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ShieldCheck, Smartphone, CreditCard, Building2, CheckCircle2, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { storePlan } from "@/lib/pending-plan";

export interface RazorpayDemoItem {
  planType?: string;
  packId?: string;
  title: string;
  subtitle: string;
  amountPaise: number;
  replaceExisting?: boolean;
}

export function RazorpayDemoModal({
  item,
  onSuccess,
  onClose,
}: {
  item: RazorpayDemoItem;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [method, setMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [upiId, setUpiId] = useState("success@razorpay");
  const [bank, setBank] = useState("HDFC Bank");
  const [simError, setSimError] = useState("");
  const [paid, setPaid] = useState(false);

  const amountDisplay = "₹" + (item.amountPaise / 100).toLocaleString("en-IN");

  const pay = useMutation({
    mutationFn: async () => {
      setSimError("");
      const res = await apiRequest("POST", "/api/subscription/demo-pay", {
        ...(item.planType ? { planType: item.planType } : { packId: item.packId }),
        ...(item.replaceExisting ? { replaceExisting: true } : {}),
      });
      return res.json();
    },
    onSuccess: async (data) => {
      setPaid(true);
      storePlan(null);
      await queryClient.invalidateQueries({ queryKey: ["/api/credits", user?.id] });
      await queryClient.invalidateQueries({ queryKey: ["/api/subscription/checkout", user?.id] });
      toast({
        title: "Payment successful (Razorpay Demo)",
        description: `${item.title} activated · ${data.creditsAdded} credits added.`,
      });
      setTimeout(() => {
        onSuccess();
      }, 600);
    },
    onError: (err: Error) => {
      setSimError(err.message || "Payment failed. Please try again.");
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pay.isPending) onClose();
      }}
    >
      <DialogContent className="w-[95vw] sm:max-w-md p-0 overflow-hidden">
        {/* Razorpay-style Header */}
        <div className="bg-blue-700 text-white px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
                Razorpay Demo Checkout
              </p>
              <DialogTitle className="text-lg font-bold text-white mt-0.5">Canar</DialogTitle>
            </div>
            <div className="text-right">
              <p className="text-xs text-blue-200">Amount</p>
              <p className="text-xl font-bold">{amountDisplay}</p>
            </div>
          </div>
          <DialogDescription className="text-blue-100 text-xs mt-2">
            {item.title} · {item.subtitle} (Test Mode — no real charge)
          </DialogDescription>
        </div>

        <div className="p-5 space-y-4">
          {paid ? (
            <div className="py-6 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" />
              <p className="font-semibold text-lg text-slate-900">Payment Successful</p>
              <p className="text-sm text-slate-600">
                {item.title} is now active. Redirecting…
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setMethod("upi")}
                  className={
                    "flex flex-col items-center gap-1 p-2.5 rounded-md border text-xs font-medium " +
                    (method === "upi"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50")
                  }
                >
                  <Smartphone className="w-4 h-4" />
                  UPI
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("card")}
                  className={
                    "flex flex-col items-center gap-1 p-2.5 rounded-md border text-xs font-medium " +
                    (method === "card"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50")
                  }
                >
                  <CreditCard className="w-4 h-4" />
                  Card
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("netbanking")}
                  className={
                    "flex flex-col items-center gap-1 p-2.5 rounded-md border text-xs font-medium " +
                    (method === "netbanking"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50")
                  }
                >
                  <Building2 className="w-4 h-4" />
                  Netbanking
                </button>
              </div>

              {method === "upi" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">UPI ID / VPA</label>
                  <Input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="success@razorpay"
                  />
                  <p className="text-xs text-slate-500">
                    Demo VPA pre-filled. Works with GPay, PhonePe, Paytm (Test).
                  </p>
                </div>
              )}

              {method === "card" && (
                <div className="space-y-2 text-xs text-slate-600 bg-slate-50 p-3 rounded border">
                  <p className="font-medium text-slate-800">Test Visa Card · •••• 4242</p>
                  <p>Expiry: 12/28 · CVV: 123 (Demo auto-filled)</p>
                </div>
              )}

              {method === "netbanking" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Select Bank</label>
                  <select
                    className="block h-10 w-full rounded-md border border-input px-3 bg-white text-sm"
                    value={bank}
                    onChange={(e) => setBank(e.target.value)}
                  >
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>State Bank of India</option>
                    <option>Axis Bank</option>
                  </select>
                </div>
              )}

              {simError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-xs text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{simError}</span>
                </div>
              )}

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                <span>Secured by Razorpay Test Gateway (Demo)</span>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <Button
                  className="w-full bg-blue-700 hover:bg-blue-800"
                  disabled={pay.isPending}
                  onClick={() => pay.mutate()}
                >
                  {pay.isPending ? "Processing payment…" : `Pay ${amountDisplay} Now`}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pay.isPending}
                    onClick={() =>
                      setSimError("Simulated payment failure. No amount was charged.")
                    }
                  >
                    Simulate Failure
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pay.isPending}
                    onClick={onClose}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
