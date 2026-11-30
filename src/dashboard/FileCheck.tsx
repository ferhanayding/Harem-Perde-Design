import type { Check, Leftover } from "@/server/reader";
import { useDash } from "./i18n";
import { Button } from "./ui";

/** Lines people have to decide about: they have a price, or look like a product. */
export const openLines = (check: Check | undefined) =>
  check?.leftovers.filter((l) => !l.done && (l.prices.length > 0 || l.likely)).length ?? 0;

type Props = { check: Check; busy: boolean; onDecide: (index: number, add: boolean) => void };

/** Says whether everything in the file was taken, and what was not. */
export default function FileCheck({ check, busy, onDecide }: Props) {
  const { t } = useDash();
  const all = check.leftovers.map((line, index) => ({ line, index })).filter(({ line }) => !line.done);
  const main = all.filter(({ line }) => line.prices.length > 0 || line.likely);
  const words = all.filter(({ line }) => !line.prices.length && !line.likely);
  const good = !main.length;
  const complete = check.taken === check.prices;

  const row = ({ line, index }: { line: Leftover; index: number }) => (
    <li key={index} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
      <p className="min-w-60 flex-1 text-lg">
        <span className="block text-base text-muted">
          {t.columns.page} {line.page}
        </span>
        {line.parts.join(" · ")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button tone="line" disabled={busy} onClick={() => onDecide(index, true)}>
          {t.fileCheck.add}
        </Button>
        {(line.prices.length > 0 || line.likely) && (
          <Button tone="line" disabled={busy} onClick={() => onDecide(index, false)}>
            {t.fileCheck.skip}
          </Button>
        )}
      </div>
    </li>
  );

  return (
    <section className={`border border-l-4 px-4 py-4 sm:px-5 ${good ? "border-sand border-l-ink bg-linen" : "border-accent/40 border-l-accent bg-accent/5"}`}>
      <p className="text-xl font-medium">
        {good
          ? `✓ ${complete ? t.fileCheck.all(check.prices, check.lines) : t.fileCheck.decided}`
          : t.fileCheck.some(check.taken, check.prices, check.lines)}
      </p>
      {!good && <p className="mt-1 text-lg">{t.fileCheck.look(main.length)}</p>}
      {!good && <ul className="mt-3 divide-y divide-sand border border-sand bg-white">{main.map(row)}</ul>}
      {check.blankPages.length > 0 && <p className="mt-3 text-base">{t.fileCheck.blank(check.blankPages.join(", "))}</p>}
      {words.length > 0 && (
        <details className="mt-2">
          <summary className="flex min-h-12 cursor-pointer items-center text-base underline underline-offset-4">
            {t.fileCheck.words} ({words.length})
          </summary>
          <ul className="mt-2 divide-y divide-sand border border-sand bg-white">{words.map(row)}</ul>
        </details>
      )}
    </section>
  );
}
