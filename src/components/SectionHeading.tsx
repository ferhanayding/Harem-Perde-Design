import type { ReactNode } from "react";

type Props = {
  index: string;
  label: string;
  title: string;
  id?: string;
  children?: ReactNode;
  dark?: boolean;
};

export default function SectionHeading({ index, label, title, id, children, dark }: Props) {
  return (
    <div className="grid gap-8 md:grid-cols-12 md:items-end">
      <div className="md:col-span-7" data-reveal>
        <p className={`label flex items-center gap-3 ${dark ? "text-linen/55" : "text-stone"}`}>
          <span>{index}</span>
          <span aria-hidden="true" className="h-px w-8 bg-current" />
          <span>{label}</span>
        </p>
        <h2 id={id} className="display mt-6 text-[clamp(2.25rem,4.8vw,4.5rem)]">
          {title}
        </h2>
      </div>
      {children && (
        <div
          className={`text-[15px] leading-relaxed md:col-span-4 md:col-start-9 ${dark ? "text-linen/70" : "text-ink/70"}`}
          data-reveal
        >
          {children}
        </div>
      )}
    </div>
  );
}
