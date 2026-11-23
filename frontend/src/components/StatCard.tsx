import { Activity, type LucideIcon } from "lucide-react";

export default function StatCard({
  title,
  value,
  borderColor,
  icon: Icon = Activity,
}: {
  title: string;
  value: string | number;
  borderColor: string;
  icon?: LucideIcon;
}) {
  return (
    <div
      className={`ui-card relative overflow-hidden bg-white p-5 rounded-2xl border-l-4 ${borderColor}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-600 sm:text-sm">{title}</p>
        <span className="rounded-xl bg-slate-50 p-2 text-slate-500">
          <Icon aria-hidden="true" size={18} />
        </span>
      </div>
      <p className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
        {value}
      </p>
    </div>
  );
}
