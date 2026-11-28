"use client";
import { Icon, type IconName } from "./Icon";

const KIND_ICON: Record<string, IconName> = {
  airport: "info",
  law: "law",
  live: "clock",
  scenario: "clock",
  ticket: "checkin",
  estimate: "clock",
};

/** The consistent "where this came from + when" stamp used on every fact in the app. */
export function SourceChip({
  label,
  date,
  url,
  kind = "airport",
  title,
}: {
  label: string;
  date?: string | null;
  url?: string | null;
  kind?: string;
  title?: string;
}) {
  const body = (
    <>
      <Icon name={KIND_ICON[kind] ?? "info"} size={14} />
      <span className="truncate max-w-[12rem]">{label}</span>
      {date ? <span className="tabular whitespace-nowrap opacity-75">· {date}</span> : null}
      {url ? <Icon name="link" size={12} className="shrink-0 opacity-70" /> : null}
    </>
  );
  const cls =
    "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-[13px] font-semibold text-muted leading-tight";
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${cls} hover:text-link hover:border-link`} title={title ?? url}>
      {body}
    </a>
  ) : (
    <span className={cls} title={title}>
      {body}
    </span>
  );
}

export function UpdatedStamp({ text, tone = "default" }: { text: string; tone?: "default" | "inverse" }) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-bold uppercase leading-tight tracking-normal tabular ${
        tone === "inverse" ? "bg-white/10 text-white/85" : "bg-surface text-muted"
      }`}
    >
      <Icon name="clock" size={13} className="shrink-0" />
      <span className="min-w-0 break-words">{text}</span>
    </span>
  );
}
