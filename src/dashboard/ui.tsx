import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { formatPlain, parseNumber } from "@/lib/pricing";
import { useDash, type ErrorCode } from "./i18n";

// Everything is sized in rem, so it grows with the text size chosen at the top of the page.
const FIELD =
  "h-12 w-full min-w-0 border border-muted/50 bg-white px-3 text-base placeholder:text-muted/80 focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink";

export const Input = ({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) => (
  <input className={`${FIELD} ${className}`} {...rest} />
);

export const fieldClass = FIELD;

/** A link that looks like the plain button. */
export const linkButton =
  "inline-flex min-h-12 items-center justify-center border border-muted/50 bg-white px-5 py-2 text-center text-base font-medium leading-tight hover:border-ink";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "solid" | "line" | "danger" };
const TONES = {
  solid: "bg-ink text-linen hover:bg-espresso",
  line: "border border-muted/50 bg-white hover:border-ink",
  danger: "border border-accent/50 bg-white text-accent hover:border-accent",
};

export const Button = ({ tone = "solid", className = "", type = "button", ...rest }: ButtonProps) => (
  <button
    type={type}
    className={`inline-flex min-h-12 max-w-full shrink-0 items-center justify-center gap-2 px-5 py-2 text-center text-base font-medium leading-tight transition-colors disabled:cursor-default disabled:opacity-45 ${TONES[tone]} ${className}`}
    {...rest}
  />
);

/** Asks once more inside the button itself before doing something that cannot be undone. */
type ConfirmButtonProps = { label: string; onConfirm: () => void; tone?: ButtonProps["tone"]; className?: string; disabled?: boolean };

export function ConfirmButton({ label, onConfirm, tone = "danger", ...rest }: ConfirmButtonProps) {
  const { t } = useDash();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 6000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <Button
      tone={tone}
      {...rest}
      onClick={() => {
        if (armed) onConfirm();
        setArmed(!armed);
      }}
    >
      {armed ? t.lists.sure : label}
    </Button>
  );
}

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block">
    <span className="mb-1.5 block text-base font-medium">{label}</span>
    {children}
    {hint && <span className="mt-1.5 block text-base text-muted">{hint}</span>}
  </label>
);

export function ErrorText({ code }: { code: ErrorCode | null }) {
  const { t } = useDash();
  if (!code) return null;
  return (
    <p role="alert" className="border-l-4 border-accent bg-accent/5 px-4 py-3 text-base text-accent">
      {t.errors[code] ?? t.errors.server}
    </p>
  );
}

/** Says plainly that something worked. */
export const DoneText = ({ children }: { children: ReactNode }) => (
  <p role="status" className="border-l-4 border-ink bg-linen px-4 py-3 text-base">
    ✓ {children}
  </p>
);

export const PageTitle = ({ children, text }: { children: ReactNode; text?: string }) => (
  <>
    <h1 className="font-serif text-4xl leading-tight">{children}</h1>
    {text && <p className="mt-2 max-w-3xl text-base text-muted">{text}</p>}
  </>
);

type NumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: number | null;
  onValue: (value: number | null) => void;
};

/** Accepts "2,5" and "2.5"; keeps the text as typed while the field has focus. */
export function NumberInput({ value, onValue, className = "", ...rest }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value === null ? "" : formatPlain(value));
  const wrong = draft !== null && draft.trim() !== "" && parseNumber(draft) === null;
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-invalid={wrong || undefined}
      className={`${FIELD} tabular-nums ${wrong ? "!border-accent" : ""} ${className}`}
      {...rest}
      value={shown}
      onChange={(event) => {
        setDraft(event.target.value);
        const parsed = parseNumber(event.target.value);
        if (parsed !== null || !event.target.value.trim()) onValue(parsed);
      }}
      onBlur={(event) => {
        setDraft(null);
        rest.onBlur?.(event);
      }}
    />
  );
}

type ConfirmProps = {
  title: string;
  label: string;
  children: ReactNode;
  onCancel: () => void;
  onConfirm: () => Promise<unknown>;
};

/** Says what will be gone before anything is deleted for good. */
export function ConfirmDelete({ title, label, children, onCancel, onConfirm }: ConfirmProps) {
  const { t } = useDash();
  const [busy, setBusy] = useState(false);
  return (
    <div role="alertdialog" aria-label={title} className="my-3 border-l-4 border-accent bg-accent/5 px-4 py-4">
      <p className="text-lg font-medium">{title}</p>
      <p className="mt-1 text-base tabular-nums text-accent">{children}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          className="!bg-accent"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {label}
        </Button>
        <Button tone="line" autoFocus onClick={onCancel}>
          {t.prices.cancel}
        </Button>
      </div>
    </div>
  );
}
