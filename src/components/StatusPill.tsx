"use client";
import type { FlightStatusKind } from "@/lib/types";
import { useI18n } from "@/i18n";
import { Icon, type IconName } from "./Icon";

export type StampKind = FlightStatusKind | "gate";

const ICON: Record<StampKind, IconName> = {
  on_time: "check",
  delayed: "clock",
  cancelled: "cross",
  gate: "gate",
  boarding: "boarding",
  departed: "plane",
  unknown: "info",
};

/**
 * Flight status as a rubber stamp on the boarding pass. Every state has its own colour, fill, border
 * and icon, and always its words. Mount it with a new key to replay the stamp-down motion.
 */
export function StatusStamp({ kind, extra, animate = true }: { kind: StampKind; extra?: string; animate?: boolean }) {
  const { t } = useI18n();
  const label = kind === "gate" ? t("status.gateChanged") : t(`status.${kind}`);
  return (
    <span className={`stamp stamp-${kind} ${animate ? "stamp-in" : ""}`} data-stamp={kind}>
      <Icon name={ICON[kind]} size={17} className="shrink-0" strokeWidth={2.6} />
      <span className="min-w-0 break-words">
        {label}
        {extra ? <span className="tabular whitespace-nowrap">{extra}</span> : null}
      </span>
    </span>
  );
}
