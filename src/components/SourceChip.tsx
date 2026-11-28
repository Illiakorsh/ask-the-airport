"use client";
import { Icon, type IconName } from "./Icon";

const KIND_ICON: Record<string, IconName> = {
  airport: "info",
  law: "law",
  live: "clock",
  scenario: "clock",
  ticket: "checkin",
  estimate: "estimate",
  map: "map",
  board: "camera",
};

/**
 * The printed source tag: "where this came from · when". The signature element of every fact in the
 * app; a linked tag opens the source page.
 */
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
      <Icon name={KIND_ICON[kind] ?? "info"} size={14} className="shrink-0" />
      <span className="min-w-0 break-words">{label}</span>
      {date ? <b className="whitespace-nowrap">{date}</b> : null}
      {url ? <Icon name="external" size={12} className="shrink-0 opacity-70" /> : null}
    </>
  );
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="tag" title={title ?? url}>
      {body}
    </a>
  ) : (
    <span className="tag" title={title}>
      {body}
    </span>
  );
}
