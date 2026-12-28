import { useAuth } from "@/hooks/use-auth";
import { Redirect, Route } from "wouter";

export function ProtectedRoute({
  path,
  component: Component,
}: {
  path: string;
  component: () => React.JSX.Element;
}) {
  const { user, isLoading, error } = useAuth();
  if (isLoading) return <p role="status">Checking your session…</p>;
  if (error) return <button onClick={() => location.reload()}>Session unavailable. Retry</button>;
  return (
    <Route path={path}>
      {user ? <Component key={user.id + path} /> : <Redirect to={"/login?next=" + encodeURIComponent(path)} />}
    </Route>
  );
}
