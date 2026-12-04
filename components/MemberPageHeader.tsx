import type { ReactNode } from "react";

export default function MemberPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return <section className="border-b border-slate-200/80 bg-white/45">
    <div className="lfp-shell py-9 sm:py-12">
      <p className="lfp-eyebrow">{eyebrow}</p>
      <h1 className="mt-2 max-w-4xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">{title}</h1>
      {description && <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">{description}</p>}
      {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
    </div>
  </section>;
}
