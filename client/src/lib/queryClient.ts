import { QueryClient, QueryFunction } from "@tanstack/react-query";

export class RequestError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
const TOKEN_KEY = "canar_auth_token";

export function getAuthToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request(method: string, url: string, data?: unknown, key?: string, signal?: AbortSignal) {
  const account = queryClient.getQueryData<{ id: string }>(["/api/user"]);
  const token = getAuthToken();
  const res = await fetch(url, {
    method,
    credentials: "include",
    signal,
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
      ...(account ? { "X-Account": account.id } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (res.status === 401 && url !== "/api/login" && !signal?.aborted) {
    setAuthToken(null);
    if (account && queryClient.getQueryData(["/api/user"]) === account) {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "/api/user" });
      queryClient.setQueryData(["/api/user"], null);
    }
  }
  return res;
}
async function check(res: Response) {
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new RequestError(error.message || res.statusText, error.code);
  }
  return res;
}
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown,
  key?: string,
): Promise<Response> {
  return check(await request(method, url, data, key));
}
export const getQueryFn: <T>(options: { on401: "returnNull" | "throw" }) => QueryFunction<T> =
  ({ on401 }) =>
  async ({ queryKey, signal }) => {
    const res = await request("GET", String(queryKey[0]), undefined, undefined, signal);
    if (res.status === 401 && on401 === "returnNull") return null;
    return (await check(res)).json();
  };
export const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: { retry: false },
  },
});
