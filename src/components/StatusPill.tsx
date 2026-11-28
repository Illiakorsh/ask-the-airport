"use client";
import type { FlightStatusKind } from "@/lib/types";
import { useI18n } from "@/i18n";
import { Icon, type IconName } from "./Icon";

const STYLE: Record<FlightStatusKind, { cls: string; icon: IconName }> = {
  on_time: { cls: "bg-ok text-white dark:text-black", icon: "check" },
  delayed: { cls: "bg-[#f59e0b] text-black", icon: "clock" },
  cancelled: { cls: "bg-[#dc2626] text-white", icon: "cross" },
  boarding: { cls: "bg-sign text-sign-ink", icon: "boarding" },
  departed: { cls: "bg-white/20 text-white", icon: "plane" },
  unknown: { cls: "bg-white/15 text-white", icon: "info" },
};

/** Status colour is always paired with an icon and a text label. */
export function StatusPill({ status, extra }: { status: FlightStatusKind; extra?: string }) {
  const { t } = useI18n();
  const s = STYLE[status];
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-md px-2.5 py-1 text-[15px] font-extrabold uppercase leading-tight tracking-wide ${s.cls}`}>
      <Icon name={s.icon} size={17} className="shrink-0" />
      <span className="min-w-0 break-words">
        {t(`status.${status}`)}
        {extra ? <span className="tabular">{extra}</span> : null}
      </span>
    </span>
  );
}
