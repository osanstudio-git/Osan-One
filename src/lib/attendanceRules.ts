import type { Nationality, CompanyShiftSchedule } from '../types';

// Omani Labor Law standards
export const GRACE_PERIOD_LATE_MINUTES = 15; // 15-minute grace period
export const SEVERE_LATE_MINUTES = 30; // After 30 minutes, it's a severe delay
export const STANDARD_BREAK_MINUTES = 60;
export const GRACE_BREAK_MINUTES = 75;
export const SEVERE_EARLY_MINUTES = 30;

export interface DayResolvedShift {
  start: string;         // e.g. "08:30" or "10:00"
  end: string;           // e.g. "18:00" or "17:00" or "16:00"
  isOff: boolean;        // true on rest days
  targetHours: number;   // in hours, e.g. 9.5, 8.5, 7.5, 7.0
  targetMinutes: number; // in minutes, e.g. 570, 510, 450, 420
}

/**
 * Returns the exact scheduled shift timing for any given day, nationality, and optional company custom schedule.
 * Defaults follow Osan Group & Oman Labor Law:
 * - Expat:
 *    Sun–Wed: 08:30 – 18:00 (9.5h)
 *    Thu:     08:30 – 17:00 (8.5h)
 *    Fri:     Weekend Off
 *    Sat:     10:00 – 17:00 (7.0h)
 * - Omani:
 *    Sun–Wed: 08:30 – 17:00 (8.5h)
 *    Thu:     08:30 – 16:00 (7.5h)
 *    Fri:     Weekend Off
 *    Sat:     Weekend Off
 */
export function getShiftScheduleForDate(
  date: Date,
  nationality: Nationality | string = 'Expat',
  companySchedule?: CompanyShiftSchedule | null,
  fallbackStart?: string,
  fallbackEnd?: string
): DayResolvedShift {
  const day = date.getDay(); // 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat
  const isOmani = nationality === 'OMAN' || nationality === 'Omani';

  // 1. Check if company has custom schedule configured and enabled
  if (companySchedule?.enabled) {
    const natSched = isOmani ? companySchedule.omani : companySchedule.expat;
    if (natSched) {
      let dayConfig;
      if (day >= 0 && day <= 3) dayConfig = natSched.sun_wed;
      else if (day === 4) dayConfig = natSched.thu;
      else if (day === 5) dayConfig = natSched.fri;
      else if (day === 6) dayConfig = natSched.sat;

      if (dayConfig) {
        if (dayConfig.is_off) {
          return { start: '--:--', end: '--:--', isOff: true, targetHours: 0, targetMinutes: 0 };
        }
        if (dayConfig.start && dayConfig.end) {
          const [sh, sm] = dayConfig.start.split(':').map(Number);
          const [eh, em] = dayConfig.end.split(':').map(Number);
          const targetMinutes = Math.max(0, (eh * 60 + em) - (sh * 60 + sm));
          return {
            start: dayConfig.start,
            end: dayConfig.end,
            isOff: false,
            targetHours: +(targetMinutes / 60).toFixed(1),
            targetMinutes
          };
        }
      }
    }
  }

  // 2. Default standard rules
  if (isOmani) {
    if (day === 5 || day === 6) {
      return { start: '--:--', end: '--:--', isOff: true, targetHours: 0, targetMinutes: 0 };
    }
    if (day === 4) {
      // Thursday
      return { start: '08:30', end: '16:00', isOff: false, targetHours: 7.5, targetMinutes: 450 };
    }
    // Sunday to Wednesday
    const start = fallbackStart || '08:30';
    const end = fallbackEnd || '17:00';
    return { start, end, isOff: false, targetHours: 8.5, targetMinutes: 510 };
  } else {
    // Expat
    if (day === 5) {
      // Friday
      return { start: '--:--', end: '--:--', isOff: true, targetHours: 0, targetMinutes: 0 };
    }
    if (day === 6) {
      // Saturday
      return { start: '10:00', end: '17:00', isOff: false, targetHours: 7.0, targetMinutes: 420 };
    }
    if (day === 4) {
      // Thursday
      return { start: '08:30', end: '17:00', isOff: false, targetHours: 8.5, targetMinutes: 510 };
    }
    // Sunday to Wednesday
    const start = fallbackStart || '08:30';
    const end = fallbackEnd || '18:00';
    return { start, end, isOff: false, targetHours: 9.5, targetMinutes: 570 };
  }
}

/**
 * Checks if a given date is a weekend rest day based on Omani labor law policies and company schedule.
 */
export function isRestDay(
  date: Date, 
  nationality: Nationality | string,
  companySchedule?: CompanyShiftSchedule | null
): boolean {
  return getShiftScheduleForDate(date, nationality, companySchedule).isOff;
}

/**
 * Parses time string (e.g. "08:30") and sets it on a copy of the target Date object.
 */
export function parseTimeToDate(date: Date, timeStr: string): Date {
  const [hrs, mins] = timeStr.split(':').map(Number);
  const newDate = new Date(date);
  newDate.setHours(hrs || 8, mins || 30, 0, 0);
  return newDate;
}

/**
 * Evaluates arrival punctuality based on company's shift start time.
 */
export function evaluateArrival(
  clockInTime: Date, 
  shiftStartStr: string = "08:30"
): 'On-Time' | 'Grace Period' | 'Late Warning' | 'Severe Late' {
  const shiftStart = parseTimeToDate(clockInTime, shiftStartStr);
  const diffMs = clockInTime.getTime() - shiftStart.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes <= 0) return 'On-Time';
  if (diffMinutes <= GRACE_PERIOD_LATE_MINUTES) return 'Grace Period';
  if (diffMinutes <= SEVERE_LATE_MINUTES) return 'Late Warning';
  return 'Severe Late';
}

/**
 * Evaluates break durations.
 */
export function evaluateBreak(durationInMinutes: number): 'Normal' | 'Grace Period' | 'Over-Break' {
  if (durationInMinutes <= STANDARD_BREAK_MINUTES) return 'Normal';
  if (durationInMinutes <= GRACE_BREAK_MINUTES) return 'Grace Period';
  return 'Over-Break';
}

/**
 * Evaluates departure compliance based on company's shift end time.
 */
export function evaluateDeparture(
  clockOutTime: Date, 
  shiftEndStr: string = "17:00"
): 'Normal' | 'Early Warning' | 'Severe Early' {
  const expectedEnd = parseTimeToDate(clockOutTime, shiftEndStr);
  const diffMs = expectedEnd.getTime() - clockOutTime.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes <= 0) return 'Normal';
  if (diffMinutes <= SEVERE_EARLY_MINUTES) return 'Early Warning';
  return 'Severe Early';
}
