import { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft, ChevronRight, Calendar, Clock,
  CheckCircle2, AlertTriangle, AlertCircle,
  Palmtree, Sparkles, FilterX, Download
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  isDatePublicHoliday,
  getPublicHolidays,
  syncPublicHolidaysFromDb,
  type PublicHoliday
} from '../../lib/holidayService';
import { generateMonthlyAttendanceReport } from '../../lib/attendanceReportService';

import { useLanguage } from '../../contexts/LanguageContext';
import { getShiftScheduleForDate } from '../../lib/attendanceRules';
import type { CompanyShiftSchedule } from '../../types';

interface EmployeeAttendanceTimesheetProps {
  userId: string;
  userName?: string;
  nationality?: string;
  joinDate?: string;
  scheduledShiftStart?: string;
  scheduledShiftEnd?: string;
  companySchedule?: CompanyShiftSchedule | null;
  avatarUrl?: string;
  companyName?: string;
  phone?: string;
}

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_NAMES_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const CALENDAR_DAYS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const CALENDAR_DAYS_AR = ['أح', 'إث', 'ث', 'أر', 'خم', 'جم', 'سب'];

// Feature flag: set to true when user requests to show the download sheet button in employee portal
const SHOW_DOWNLOAD_REPORT_IN_EMPLOYEE_PORTAL = false;

export function EmployeeAttendanceTimesheet({
  userId,
  userName,
  nationality = 'OMAN',
  joinDate = '2024-01-01',
  scheduledShiftStart = '08:30 AM',
  scheduledShiftEnd = '05:00 PM',
  companySchedule,
  avatarUrl,
  companyName = 'OSAN GROUP',
  phone
}: EmployeeAttendanceTimesheetProps) {
  const { t, language } = useLanguage();
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(today.getMonth());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  const [dbLogs, setDbLogs] = useState<any[]>([]);
  const [dbLeaves, setDbLeaves] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<PublicHoliday[]>(() => getPublicHolidays());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sync public holidays dynamically from Supabase database & Realtime
  useEffect(() => {
    let isMounted = true;
    syncPublicHolidaysFromDb().then(data => {
      if (isMounted && data && data.length > 0) {
        setHolidays(data);
      }
    });

    const holidayChannel = supabase
      .channel(`employee-timesheet-holidays-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'public_holidays' }, async () => {
        const live = await syncPublicHolidaysFromDb();
        if (isMounted && live && live.length > 0) {
          setHolidays(live);
        }
      })
      .subscribe();

    const handleHolidaysUpdated = (e: any) => {
      if (isMounted && e.detail && Array.isArray(e.detail)) {
        setHolidays(e.detail);
      }
    };
    window.addEventListener('osan_holidays_updated', handleHolidaysUpdated);

    return () => {
      isMounted = false;
      supabase.removeChannel(holidayChannel);
      window.removeEventListener('osan_holidays_updated', handleHolidaysUpdated);
    };
  }, []);

  // Month navigation
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
    setSelectedCalendarDate(null);
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
    setSelectedCalendarDate(null);
  };

  const handleCurrentMonth = () => {
    setSelectedYear(today.getFullYear());
    setSelectedMonth(today.getMonth());
    setSelectedCalendarDate(null);
  };

  // Fetch employee's own logs and leaves for the selected month
  useEffect(() => {
    if (!userId) return;

    let isMounted = true;
    setIsLoading(true);

    const fetchData = async () => {
      try {
        const startStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(selectedYear, selectedMonth + 1, 0).getDate();
        const endStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        // 1. Fetch user's own attendance logs
        const { data: logsData, error: logsErr } = await supabase
          .from('attendance_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('date', startStr)
          .lte('date', endStr)
          .order('date', { ascending: true });

        if (logsErr) console.error('Error fetching logs:', logsErr.message);

        // 2. Fetch user's approved leave requests
        const { data: leavesData, error: leavesErr } = await supabase
          .from('leave_requests')
          .select('*')
          .eq('user_id', userId)
          .eq('status', 'Approved');

        if (leavesErr) console.error('Error fetching leaves:', leavesErr.message);

        if (isMounted) {
          setDbLogs(logsData || []);
          setDbLeaves(leavesData || []);
        }
      } catch (err) {
        console.error('Failed to load monthly attendance data:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [userId, selectedYear, selectedMonth]);

  // Days in month calculation
  const daysInSelectedMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(selectedYear, selectedMonth, 1).getDay();

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Build daily items for the calendar & feed table
  const monthlyHeatmapData = useMemo(() => {
    return Array.from({ length: daysInSelectedMonth }).map((_, i) => {
      const dayNum = i + 1;
      const dateObj = new Date(selectedYear, selectedMonth, dayNum);
      const mStr = String(selectedMonth + 1).padStart(2, '0');
      const dStr = String(dayNum).padStart(2, '0');
      const dateStr = `${selectedYear}-${mStr}-${dStr}`;

      // Resolve Day-Aware Schedule for this specific date
      const dayResolved = getShiftScheduleForDate(dateObj, nationality, companySchedule, scheduledShiftStart, scheduledShiftEnd);
      const isWeekend = dayResolved.isOff;

      const publicHoliday = isDatePublicHoliday(dateStr, holidays);
      const isFuture = dateStr > todayStr;

      // Real attendance log
      const realLog = dbLogs.find(l => {
        if (l.date === dateStr) return true;
        if (l.clock_in_time && l.clock_in_time.startsWith(dateStr)) return true;
        return false;
      });

      // Approved leave covering this date
      const realLeave = dbLeaves.find(l => {
        const s = l.start_date || l.startDate;
        const e = l.end_date || l.endDate;
        if (s && e) {
          return dateStr >= s && dateStr <= e;
        }
        return false;
      });

      let status: 'present' | 'late' | 'absent' | 'weekend' | 'leave' | 'holiday' | 'upcoming' = 'weekend';
      let clockInText = '--:--';
      let clockOutText = '--:--';
      let shiftDurationText = '0m';
      let totalMinutesWorked = 0;
      let lateMinutes = 0;
      let halfDayLeaveLabel: string | undefined = undefined;

      // Detect whether an approved leave on this date is Full-Day or Half-Day
      const leaveNotes = (realLeave as any)?.rejection_reason || (realLeave as any)?.reason || (realLeave as any)?.notes || '';
      const halfDayPortion: 'full' | 'first_half' | 'second_half' = !realLeave
        ? 'full'
        : (realLeave as any).day_portion === 'first_half' || leaveNotes.includes('[Half Day: First Half]')
          ? 'first_half'
          : (realLeave as any).day_portion === 'second_half' || leaveNotes.includes('[Half Day: Second Half]')
            ? 'second_half'
            : Number((realLeave as any).duration_days) === 0.5
              ? 'first_half'
              : 'full';

      const isHalfDayLeave = Boolean(realLeave && halfDayPortion !== 'full');
      if (isHalfDayLeave) {
        halfDayLeaveLabel = halfDayPortion === 'first_half' ? '½ Day (1st Half)' : '½ Day (2nd Half)';
      }

      if (publicHoliday) {
        status = 'holiday';
        clockInText = 'OFF (Paid)';
        clockOutText = 'OFF (Paid)';
        shiftDurationText = 'Paid Holiday';
      } else if (realLeave && !isHalfDayLeave) {
        status = 'leave';
        const leaveLabel = realLeave.leave_type || realLeave.type || 'Approved Leave';
        clockInText = `Leave (${leaveLabel})`;
        clockOutText = `Leave (${leaveLabel})`;
        shiftDurationText = 'Approved Leave';
      } else if (realLog) {
        const rawStatus = (realLog.status || '').toLowerCase();
        const isInLate = rawStatus.includes('late');

        const [startH, startM] = (dayResolved.start || '08:30').split(':').map(Number);
        const [endH, endM] = (dayResolved.end || '18:00').split(':').map(Number);
        const startTotalMins = (startH || 8) * 60 + (startM || 30);
        const endTotalMins = (endH || 18) * 60 + (endM || 0);
        const shiftLenMins = Math.max(60, endTotalMins - startTotalMins);
        const effectiveStartMins = (isHalfDayLeave && halfDayPortion === 'first_half')
          ? startTotalMins + Math.floor(shiftLenMins / 2)
          : startTotalMins;

        if (realLog.clock_in_time) {
          const inDate = new Date(realLog.clock_in_time);
          clockInText = inDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          const scheduledStartToday = new Date(inDate);
          scheduledStartToday.setHours(Math.floor(effectiveStartMins / 60), effectiveStartMins % 60, 0, 0);

          const diffMins = Math.floor((inDate.getTime() - scheduledStartToday.getTime()) / (1000 * 60));

          // 15-Minute Grace Period:
          // Arrivals within 15 minutes of shift start (or midpoint on 1st-half leave) are excused as 'present' (On Time)
          if (diffMins > 15) {
            status = 'late';
            lateMinutes = diffMins;
          } else {
            status = 'present';
            lateMinutes = 0;
          }
        } else {
          status = (isInLate && !isHalfDayLeave) ? 'late' : 'present';
          clockInText = dayResolved.start ? `${dayResolved.start} AM` : '08:30 AM';
        }

        if (realLog.clock_out_time) {
          const outDate = new Date(realLog.clock_out_time);
          clockOutText = outDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          if (realLog.clock_in_time) {
            const diffMs = new Date(realLog.clock_out_time).getTime() - new Date(realLog.clock_in_time).getTime();
            totalMinutesWorked = Math.max(0, Math.floor(diffMs / (1000 * 60)));
            const hrs = Math.floor(totalMinutesWorked / 60);
            const mins = totalMinutesWorked % 60;
            if (hrs > 0 && mins > 0) {
              shiftDurationText = `${hrs}h ${mins}m`;
            } else if (hrs > 0) {
              shiftDurationText = `${hrs}h`;
            } else {
              shiftDurationText = `${mins}m`;
            }

            // Flexible Workday Target:
            // If totalMinutesWorked reaches the required shift hours (or half on half-day leave), confirm as 'present'
            const isAsasComp = (companyName || '').toLowerCase().includes('asas') || (companyName || '').toLowerCase().includes('sanad');
            const baseTargetMins = dayResolved.targetMinutes || (isAsasComp ? 510 : 480);
            const targetMins = isHalfDayLeave ? Math.floor(baseTargetMins / 2) : baseTargetMins;
            if (totalMinutesWorked >= targetMins) {
              status = 'present';
            }
          } else {
            const isThu = dateObj.getDay() === 4;
            const isAsasComp = (companyName || '').toLowerCase().includes('asas');
            if (isAsasComp && isThu) {
              shiftDurationText = '7h 0m';
              totalMinutesWorked = 420;
            } else {
              shiftDurationText = `${Math.floor((dayResolved.targetMinutes || 480) / 60)}h 0m`;
              totalMinutesWorked = dayResolved.targetMinutes || 480;
            }
          }
        } else {
          if (dateStr === todayStr) {
            clockOutText = 'Active Shift';
            shiftDurationText = 'In Progress';
          } else {
            clockOutText = 'Missed Punch Out';
            shiftDurationText = 'Incomplete';
          }
        }
      } else if (realLeave && isHalfDayLeave) {
        status = 'leave';
        const leaveLabel = realLeave.leave_type || realLeave.type || 'Leave';
        clockInText = `${halfDayLeaveLabel} (${leaveLabel})`;
        clockOutText = `${halfDayLeaveLabel} (${leaveLabel})`;
        shiftDurationText = 'Approved ½ Day';
      } else if (isWeekend) {
        status = 'weekend';
        clockInText = 'Weekend Off';
        clockOutText = 'Weekend Off';
        shiftDurationText = 'Off';
      } else if (!isFuture) {
        const join = joinDate || '2024-01-01';
        if (dateStr < todayStr && dateStr >= join) {
          status = 'absent';
          clockInText = 'No Punch Record';
          clockOutText = 'No Punch Record';
          shiftDurationText = '0m';
        } else if (dateStr === todayStr) {
          status = 'upcoming';
          clockInText = 'Not Checked In Yet';
          clockOutText = '--:--';
          shiftDurationText = '--:--';
        } else {
          status = 'upcoming';
          clockInText = '--:--';
          clockOutText = '--:--';
          shiftDurationText = '--:--';
        }
      } else {
        status = 'upcoming';
        clockInText = 'Scheduled Shift';
        clockOutText = 'Scheduled Shift';
        shiftDurationText = '--:--';
      }

      return {
        dayNum,
        date: dateObj,
        dateStr,
        status,
        clockInText,
        clockOutText,
        shiftDurationText,
        totalMinutesWorked,
        lateMinutes,
        halfDayLeaveLabel,
        holidayName: publicHoliday?.name,
        holidayType: publicHoliday?.type || 'National',
        holidayNotes: publicHoliday?.notes
      };
    });
  }, [selectedYear, selectedMonth, daysInSelectedMonth, nationality, todayStr, dbLogs, dbLeaves, joinDate, scheduledShiftStart, holidays]);

  // Aggregate monthly KPIs
  const monthlyStats = useMemo(() => {
    const presentDays = monthlyHeatmapData.filter(d => d.status === 'present').length;
    const lateDays = monthlyHeatmapData.filter(d => d.status === 'late').length;
    const absentDays = monthlyHeatmapData.filter(d => d.status === 'absent').length;
    const leaveDays = monthlyHeatmapData.filter(d => d.status === 'leave').length;

    const totalMinutes = monthlyHeatmapData.reduce((sum, d) => sum + d.totalMinutesWorked, 0);
    const totalHours = Math.floor(totalMinutes / 60);
    const remMinutes = totalMinutes % 60;

    return {
      presentDays,
      lateDays,
      absentDays,
      leaveDays,
      totalHours,
      remMinutes,
      totalWorkingDaysCount: presentDays + lateDays
    };
  }, [monthlyHeatmapData]);

  const getHeatmapColor = (status: string, holidayType?: string) => {
    switch (status) {
      case 'present': return 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-xs';
      case 'late': return 'bg-amber-500 hover:bg-amber-400 text-white shadow-xs';
      case 'absent': return 'bg-rose-500 hover:bg-rose-400 text-white shadow-xs';
      case 'holiday': {
        if (holidayType === 'National') {
          return 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-xs';
        }
        if (holidayType === 'Company') {
          return 'bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-xs';
        }
        // Religious
        return 'bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-xs';
      }
      case 'leave': return 'bg-blue-500 hover:bg-blue-400 text-white shadow-xs';
      case 'weekend': return 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-gray-400 border border-slate-200/60 dark:border-white/5';
      case 'upcoming': return 'bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-gray-500 border border-dashed border-slate-300/80 dark:border-white/10';
      default: return 'bg-slate-100 dark:bg-white/5';
    }
  };

  // Filter table logs: show all days or specific filtered calendar day
  const filteredFeedData = useMemo(() => {
    return monthlyHeatmapData.filter(d => {
      if (selectedCalendarDate) {
        return d.dateStr === selectedCalendarDate;
      }
      // Hide empty weekends by default to keep table compact & relevant
      return d.status !== 'weekend' || d.totalMinutesWorked > 0;
    });
  }, [monthlyHeatmapData, selectedCalendarDate]);

  const isArabic = language === 'ar';
  const currentMonthName = (isArabic ? MONTH_NAMES_AR : MONTH_NAMES_EN)[selectedMonth];
  const currentMonthShortName = isArabic ? currentMonthName : currentMonthName.substring(0, 3);
  const calendarDays = isArabic ? CALENDAR_DAYS_AR : CALENDAR_DAYS_EN;

  const formatPunchText = (txt: string) => {
    if (!txt || txt === '--:--') return '--:--';
    if (!isArabic) return txt;
    if (txt === 'No Punch Record') return t('noPunchRecord');
    if (txt.includes('Leave (Sick)')) return t('leaveSick');
    if (txt.includes('Leave')) return t('approvedLeave');
    if (txt === 'OFF (Paid)') return 'عطلة رسمية (مدفوعة)';
    if (txt === 'Weekend Off') return t('weekend');
    if (txt === 'Active Shift') return 'وردية نشطة';
    if (txt === 'Missed Punch Out') return 'لم يسجل خروج';
    if (txt === 'Scheduled Shift') return t('scheduled');
    if (txt === 'Not Checked In Yet') return 'لم يسجل دخول بعد';
    return txt;
  };

  const formatShiftDurationText = (txt: string) => {
    if (!txt || txt === '--:--') return '--:--';
    if (!isArabic) return txt;
    if (txt === '0m') return `0 ${t('minutes')}`;
    if (txt === 'Paid Holiday') return t('holiday');
    if (txt === 'Approved Leave') return t('approvedLeave');
    if (txt === 'Off') return t('off');
    if (txt === 'In Progress') return 'قيد العمل';
    if (txt === 'Incomplete') return 'غير مكتمل';
    return txt.replace('h', ` ${t('hours')} `).replace('m', ` ${t('minutes')}`);
  };

  return (
    <div className="w-full max-w-5xl space-y-6 animate-in fade-in duration-300">

      {/* Month Selector Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {currentMonthName} {selectedYear}
            </h2>
            <p className="text-xs text-slate-500 dark:text-gray-400 font-medium">
              {(companyName || '').toLowerCase().includes('asas')
                ? `${userName ? `${userName} • ` : ''}${isArabic ? 'الأحد–الأربعاء: 08:00–17:00 / 12:00–20:00 • الخميس: 08:00–15:00' : 'Sun–Wed: 08:00–17:00 / 12:00–20:00 • Thu: 08:00–15:00'}`
                : `${userName ? `${userName} • ` : ''}${t('scheduledHours')}: ${scheduledShiftStart} – ${scheduledShiftEnd}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={handleCurrentMonth}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            {t('today')}
          </button>
          <div className="flex items-center bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/10">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-slate-600 dark:text-gray-300 transition-all cursor-pointer"
              title={t('prevMonth')}
            >
              <ChevronLeft className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
            </button>
            <span className="px-2 text-xs font-bold text-slate-700 dark:text-gray-300">
              {currentMonthShortName}
            </span>
            <button
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-slate-600 dark:text-gray-300 transition-all cursor-pointer"
              title={t('nextMonth')}
            >
              <ChevronRight className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Download Sheet button hidden per user request (switch flag to true to re-enable) */}
          {SHOW_DOWNLOAD_REPORT_IN_EMPLOYEE_PORTAL && (
            <button
              type="button"
              onClick={() => {
                generateMonthlyAttendanceReport({
                  employee: {
                    id: userId,
                    name: userName || 'Employee',
                    phone: phone || '',
                    nationality,
                    join_date: joinDate,
                    avatar_url: avatarUrl,
                  },
                  companyName: companyName || 'OSAN GROUP',
                  monthIndex: selectedMonth,
                  year: selectedYear,
                  shiftStart: scheduledShiftStart,
                  shiftEnd: scheduledShiftEnd,
                  dailyLogs: monthlyHeatmapData,
                });
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              title={isArabic ? `تحميل / طباعة كشف دوام ${currentMonthName} ${selectedYear}` : `Download / Print ${MONTH_NAMES_EN[selectedMonth]} ${selectedYear} Attendance Sheet`}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isArabic ? 'تحميل الكشف' : 'Download Sheet'}</span>
              <span className="sm:hidden">PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Hours Worked */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('workedHours')}</span>
            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {monthlyStats.totalHours}{t('hours')} {monthlyStats.remMinutes > 0 ? `${monthlyStats.remMinutes}${t('minutes')}` : ''}
            </span>
          </div>
        </div>

        {/* Days Present */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('daysPresent')}</span>
            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {monthlyStats.presentDays} <span className="text-xs font-normal text-slate-400">{t('days')}</span>
            </span>
          </div>
        </div>

        {/* Late Arrivals */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('lateArrivals')}</span>
            <span className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">
              {monthlyStats.lateDays} <span className="text-xs font-normal text-slate-400">{t('times')}</span>
            </span>
          </div>
        </div>

        {/* Absences */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('absences')}</span>
            <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400">
              {monthlyStats.absentDays} <span className="text-xs font-normal text-slate-400">{t('days')}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Two Column Layout (Heatmap Grid + Attendance Feed Table) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Left Column: Monthly Heatmap Grid */}
        <div className="xl:col-span-1 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isArabic ? `${t('heatmapGrid')} — ${currentMonthName} ${selectedYear}` : `${currentMonthName} ${selectedYear} ${t('heatmapGrid')}`}
              </h3>
              {selectedCalendarDate && (
                <button
                  onClick={() => setSelectedCalendarDate(null)}
                  className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FilterX className="w-3 h-3" /> {t('clear')}
                </button>
              )}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1.5 mb-4">
              {calendarDays.map((day, idx) => (
                <div key={`${day}-${idx}`} className="text-center text-[11px] font-black text-slate-400 dark:text-gray-500 mb-1">
                  {day}
                </div>
              ))}

              {/* Offset for 1st day of month */}
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`offset-${i}`} className="aspect-square rounded-xl bg-transparent" />
              ))}

              {/* Days */}
              {monthlyHeatmapData.map((data, i) => {
                const isSelected = selectedCalendarDate === data.dateStr;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedCalendarDate(isSelected ? null : data.dateStr)}
                    title={
                      data.status === 'holiday'
                        ? `${data.dateStr}: ${data.holidayName || 'Holiday'} (${data.holidayType || 'National'} Holiday - OFF Paid)`
                        : isArabic
                          ? `${data.dateStr}: ${data.status} (اضغط للتفاصيل)`
                          : `${data.dateStr}: ${data.status.toUpperCase()} (Click to inspect day)`
                    }
                    className={`relative aspect-square rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center ${getHeatmapColor(data.status, data.holidayType)} ${isSelected ? 'ring-3 ring-primary ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105 z-10' : ''
                      }`}
                  >
                    <span>{data.dayNum}</span>
                    {data.status === 'holiday' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white/90 absolute bottom-1 shadow-xs" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Heatmap Legend */}
          <div className="pt-4 border-t border-slate-100 dark:border-white/5 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-[10px] font-bold text-slate-600 dark:text-gray-400">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" /> {t('present')}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" /> {t('late')}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" /> {t('absent')}</span>
            <span className="flex items-center gap-1.5" title="National Government Holiday"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" /> {isArabic ? 'عطلة وطنية' : 'National Holiday'}</span>
            <span className="flex items-center gap-1.5" title="Religious Holiday (Eid/Hijri)"><span className="w-2.5 h-2.5 rounded-full bg-purple-600 shrink-0" /> {isArabic ? 'عطلة دينية' : 'Religious Holiday'}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" /> {t('leave')}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" /> {t('off')}</span>
          </div>
        </div>

        {/* Right Column: Attendance Log Feed Table */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {t('attendanceLogFeed')} — {currentMonthName} {selectedYear}
              </h3>
              {selectedCalendarDate ? (
                <p className="text-xs font-bold text-primary mt-0.5">
                  {t('filteredForDate')}: {new Date(selectedCalendarDate).toLocaleDateString(isArabic ? 'ar-OM' : 'en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                  {t('showingShiftsForMonth')}
                </p>
              )}
            </div>

            {selectedCalendarDate && (
              <button
                onClick={() => setSelectedCalendarDate(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {t('clearFilter')}
              </button>
            )}
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-start border-collapse min-w-[550px]">
              <thead className="bg-slate-50/80 dark:bg-white/5 border-b border-slate-100 dark:border-white/5 text-[11px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 ltr:pl-6 rtl:pr-6 text-start">{t('dateCol')}</th>
                  <th className="py-3.5 px-4 text-start">{t('punchInCol')}</th>
                  <th className="py-3.5 px-4 text-start">{t('punchOutCol')}</th>
                  <th className="py-3.5 px-4 text-start">{t('shiftHoursCol')}</th>
                  <th className="py-3.5 px-4 ltr:pr-6 rtl:pl-6 text-end">{t('statusCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <div className="flex items-center justify-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                        <span>{t('loadingMonthlyLogs')}</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredFeedData.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                      {t('noActivityRecorded')}
                    </td>
                  </tr>
                ) : (
                  filteredFeedData.map((log) => {
                    const formattedDate = log.date.toLocaleDateString(isArabic ? 'ar-OM' : 'en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    });
                    const weekdayName = log.date.toLocaleDateString(isArabic ? 'ar-OM' : 'en-GB', { weekday: 'short' });
                    const isSelectedRow = selectedCalendarDate === log.dateStr;

                    return (
                      <tr
                        key={log.dateStr}
                        className={`hover:bg-slate-50 dark:hover:bg-white/5 transition-colors ${isSelectedRow ? 'bg-primary/5 dark:bg-primary/10' : ''
                          }`}
                      >
                        <td className="py-3.5 px-4 ltr:pl-6 rtl:pr-6 font-bold text-slate-900 dark:text-white">
                          <div>{formattedDate}</div>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {weekdayName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 dark:text-gray-300">
                          {formatPunchText(log.clockInText)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 dark:text-gray-300">
                          {formatPunchText(log.clockOutText)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-800 dark:text-gray-200">
                          {formatShiftDurationText(log.shiftDurationText)}
                        </td>
                        <td className="py-3.5 px-4 ltr:pr-6 rtl:pl-6 text-end">
                          {log.status === 'present' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {t('onTime')}
                            </span>
                          )}
                          {log.status === 'late' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              {t('lateWarning')} {log.lateMinutes > 0 ? `(${log.lateMinutes}${t('minutes')})` : ''}
                            </span>
                          )}
                          {log.halfDayLeaveLabel && log.status !== 'leave' && (
                            <span className="ml-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                              {log.halfDayLeaveLabel}
                            </span>
                          )}
                          {log.status === 'absent' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              {t('absent')}
                            </span>
                          )}
                          {log.status === 'holiday' && (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${log.holidayType === 'National'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : log.holidayType === 'Company'
                                  ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30'
                                  : 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                              }`}>
                              <Sparkles className={`w-3 h-3 ${log.holidayType === 'National' ? 'text-emerald-600 dark:text-emerald-400' :
                                  log.holidayType === 'Company' ? 'text-blue-600 dark:text-blue-400' :
                                    'text-purple-600 dark:text-purple-400'
                                }`} />
                              <span>{log.holidayName || (isArabic ? 'عطلة رسمية' : t('holiday'))}</span>
                            </span>
                          )}
                          {log.status === 'leave' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                              <Palmtree className="w-3 h-3 text-blue-500" />
                              {t('approvedLeave')}
                            </span>
                          )}
                          {log.status === 'weekend' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-gray-400">
                              {t('weekend')}
                            </span>
                          )}
                          {log.status === 'upcoming' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-gray-400 border border-slate-200/80 dark:border-white/10">
                              {t('scheduled')}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
