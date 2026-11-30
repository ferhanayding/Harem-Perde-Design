import type { ListSummary } from "@/server/catalog";
import { useDash } from "./i18n";

export default function StatusTag({ status }: { status: ListSummary["status"] }) {
  const { t } = useDash();
  const tone = {
    draft: "border border-accent text-accent",
    active: "bg-ink text-linen",
    archived: "border border-muted/50 text-muted",
  }[status];
  return (
    <span className={`inline-flex min-h-9 items-center whitespace-nowrap px-3 text-base font-medium ${tone}`}>
      {t.lists.status[status]}
    </span>
  );
}
