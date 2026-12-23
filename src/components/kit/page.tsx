import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)}>
      <div className="min-w-0 space-y-1.5">
        {eyebrow && <div className="flex items-center gap-2 text-[11.5px] font-semibold tracking-[0.14em] text-gold-deep uppercase">{eyebrow}</div>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-navy-900 md:text-[30px]">{title}</h1>
        {description && <p className="max-w-3xl text-[14px] leading-relaxed text-muted-foreground">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  badge,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  badge?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={cn("min-w-0 rounded-2xl border bg-card shadow-[0_1px_0_rgba(22,28,45,0.03)]", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-navy-900">{title}</h2>
              {badge}
            </div>
            {description && <p className="text-[12.5px] leading-relaxed text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card/60 px-6 py-14 text-center">
      {icon && <div className="grid size-12 place-items-center rounded-full bg-gold-soft text-gold-deep">{icon}</div>}
      <div className="space-y-1">
        <div className="text-[15px] font-semibold text-navy-900">{title}</div>
        {description && <p className="max-w-md text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
