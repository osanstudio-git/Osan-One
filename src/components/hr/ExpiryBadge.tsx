import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { getExpiryStatus } from '../../lib/fleetService';

interface ExpiryBadgeProps {
  expiryDate?: string | null;
  warnDays?: number;
}

export function ExpiryBadge({ expiryDate, warnDays = 30 }: ExpiryBadgeProps) {
  const { state, label } = getExpiryStatus(expiryDate, warnDays);

  if (state === 'none') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-gray-400">
        No Expiry
      </span>
    );
  }

  if (state === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30">
        <AlertCircle className="w-3 h-3 shrink-0" />
        {label}
      </span>
    );
  }

  if (state === 'expiring') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
        <Clock className="w-3 h-3 shrink-0" />
        {label}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
      <CheckCircle2 className="w-3 h-3 shrink-0" />
      {label}
    </span>
  );
}
