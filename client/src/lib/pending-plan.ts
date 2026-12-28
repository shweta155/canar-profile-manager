export type PlanName = "Basic" | "Premium";

export function isPlanName(value: unknown): value is PlanName {
  return value === "Basic" || value === "Premium";
}

// Only the selection lives in this tab. Pricing and eligibility come from the API.
export function storePlan(plan: PlanName | null) {
  try {
    if (plan) sessionStorage.setItem("plan", plan);
    else sessionStorage.removeItem("plan");
    return true;
  } catch {
    return false;
  }
}

export function pendingPlan(): PlanName | null {
  try {
    const value = sessionStorage.getItem("plan");
    if (isPlanName(value)) return value;
    if (value !== null) storePlan(null);
  } catch {
    // The catalog and ordinary sign-in still work with storage disabled.
  }
  return null;
}
