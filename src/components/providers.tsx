"use client";

import { useEffect } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { useApp } from "@/lib/store";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Session state is rehydrated after mount so server and first client render match.
    const done = () => useApp.setState({ hydrated: true });
    const p = useApp.persist.rehydrate();
    if (p && typeof (p as Promise<void>).then === "function") (p as Promise<void>).then(done);
    else done();
  }, []);
  return (
    <TooltipProvider delayDuration={150}>
      {children}
      <Toaster theme="light" position="bottom-right" richColors={false} closeButton />
    </TooltipProvider>
  );
}
