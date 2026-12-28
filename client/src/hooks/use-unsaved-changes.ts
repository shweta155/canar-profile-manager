import { createElement, useLayoutEffect } from "react";
import { toast } from "@/hooks/use-toast";
import { ToastAction, type ToastActionElement } from "@/components/ui/toast";

// Register before Wouter subscribes. Its first popstate callback can unmount
// the editor synchronously, before a listener installed by the editor runs.
let guard: ((event: PopStateEvent) => void) | undefined;
const onHistoryChange = (event: PopStateEvent) => guard?.(event);
window.addEventListener("popstate", onHistoryChange, true);
if (import.meta.hot) {
  import.meta.hot.dispose(() => window.removeEventListener("popstate", onHistoryChange, true));
}

function showUnsavedToast(onDiscard?: () => void) {
  const handle = toast({
    title: "Unsaved changes",
    description: "Please save your changes before leaving, or discard them.",
    variant: "destructive",
    action: onDiscard
      ? (createElement(
          ToastAction,
          {
            altText: "Discard changes and leave",
            onClick: () => {
              handle.dismiss();
              onDiscard();
            },
          },
          "Discard & Leave",
        ) as unknown as ToastActionElement)
      : undefined,
  });
}

export function useUnsavedChanges(dirty: boolean, busy: boolean) {
  useLayoutEffect(() => {
    if (!dirty) return;
    const editorUrl = new URL(location.href);
    const editorState = history.state;
    guard = (event) => {
      if (location.pathname === editorUrl.pathname) return;
      if (!busy) {
        const target = location.pathname + location.search + location.hash;
        event.stopImmediatePropagation();
        history.pushState(editorState, "", editorUrl);
        showUnsavedToast(() => {
          guard = undefined;
          history.replaceState(null, "", target);
          window.dispatchEvent(new PopStateEvent("popstate"));
        });
        return;
      }
      event.stopImmediatePropagation();
      history.pushState(editorState, "", editorUrl);
    };
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      guard = undefined;
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, busy]);

  return (onDiscard?: () => void) => {
    if (busy) return false;
    if (!dirty) return true;
    showUnsavedToast(onDiscard);
    return false;
  };
}
