import { useState, useRef, useEffect } from 'react';
import { X, Building2, Upload, MapPin, Mail, Palette, Shield, Clock, Loader2 } from 'lucide-react';
import type { CompanyData } from '../../pages/hr/mockData';
import type { AuthPolicy, CompanyShiftSchedule } from '../../types';

interface CompanyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (company: Omit<CompanyData, 'count'>) => Promise<void>;
  initialData?: CompanyData | null;
}

const THEMES = [
  { name: 'emerald', color: 'bg-emerald-500', border: 'border-emerald-500' },
  { name: 'blue', color: 'bg-blue-500', border: 'border-blue-500' },
  { name: 'amber', color: 'bg-amber-500', border: 'border-amber-500' },
  { name: 'rose', color: 'bg-rose-500', border: 'border-rose-500' },
  { name: 'indigo', color: 'bg-indigo-500', border: 'border-indigo-500' },
];

export function CompanyFormModal({ isOpen, onClose, onSave, initialData }: CompanyFormModalProps) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [theme, setTheme] = useState('emerald');
  const [logoUrl, setLogoUrl] = useState('');
  const [authPolicy, setAuthPolicy] = useState<AuthPolicy>('both');
  const [companyType, setCompanyType] = useState<'standard' | 'sanad'>('standard');
  
  // Nationality Shift Bounds
  const [omaniShiftStart, setOmaniShiftStart] = useState('08:30');
  const [omaniShiftEnd, setOmaniShiftEnd] = useState('17:00');
  const [expatShiftStart, setExpatShiftStart] = useState('08:30');
  const [expatShiftEnd, setExpatShiftEnd] = useState('18:00');

  // Day-by-Day Shift Schedule State & Toggle
  const [customScheduleEnabled, setCustomScheduleEnabled] = useState(true);
  const [scheduleTab, setScheduleTab] = useState<'expat' | 'omani'>('expat');

  // Expat Day-Wise Times
  const [expatSunWedStart, setExpatSunWedStart] = useState('08:30');
  const [expatSunWedEnd, setExpatSunWedEnd] = useState('18:00');
  const [expatThuStart, setExpatThuStart] = useState('08:30');
  const [expatThuEnd, setExpatThuEnd] = useState('17:00');
  const [expatSatStart, setExpatSatStart] = useState('10:00');
  const [expatSatEnd, setExpatSatEnd] = useState('17:00');

  // Omani Day-Wise Times
  const [omaniSunWedStart, setOmaniSunWedStart] = useState('08:30');
  const [omaniSunWedEnd, setOmaniSunWedEnd] = useState('17:00');
  const [omaniThuStart, setOmaniThuStart] = useState('08:30');
  const [omaniThuEnd, setOmaniThuEnd] = useState('16:00');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setName(initialData.name);
        setLocation(initialData.location || '');
        setContactEmail(initialData.contactEmail || '');
        setTheme(initialData.theme || 'emerald');
        const validLogo = initialData.logoUrl && !initialData.logoUrl.startsWith('blob:') ? initialData.logoUrl : '';
        setLogoUrl(validLogo);
        setAuthPolicy(initialData.authPolicy || 'both');
        setCompanyType(initialData.companyType || (initialData.name.toLowerCase().includes('asas') ? 'sanad' : 'standard'));
        setOmaniShiftStart(initialData.omaniShiftStart || '08:30');
        setOmaniShiftEnd(initialData.omaniShiftEnd || '17:00');
        setExpatShiftStart(initialData.expatShiftStart || '08:30');
        setExpatShiftEnd(initialData.expatShiftEnd || '18:00');

        const sched = initialData.shiftSchedule;
        if (sched) {
          setCustomScheduleEnabled(sched.enabled !== false);
          setExpatSunWedStart(sched.expat?.sun_wed?.start || initialData.expatShiftStart || '08:30');
          setExpatSunWedEnd(sched.expat?.sun_wed?.end || initialData.expatShiftEnd || '18:00');
          setExpatThuStart(sched.expat?.thu?.start || '08:30');
          setExpatThuEnd(sched.expat?.thu?.end || '17:00');
          setExpatSatStart(sched.expat?.sat?.start || '10:00');
          setExpatSatEnd(sched.expat?.sat?.end || '17:00');

          setOmaniSunWedStart(sched.omani?.sun_wed?.start || initialData.omaniShiftStart || '08:30');
          setOmaniSunWedEnd(sched.omani?.sun_wed?.end || initialData.omaniShiftEnd || '17:00');
          setOmaniThuStart(sched.omani?.thu?.start || '08:30');
          setOmaniThuEnd(sched.omani?.thu?.end || '16:00');
        } else {
          setCustomScheduleEnabled(true);
          setExpatSunWedStart(initialData.expatShiftStart || '08:30');
          setExpatSunWedEnd(initialData.expatShiftEnd || '18:00');
          setExpatThuStart('08:30');
          setExpatThuEnd('17:00');
          setExpatSatStart('10:00');
          setExpatSatEnd('17:00');

          setOmaniSunWedStart(initialData.omaniShiftStart || '08:30');
          setOmaniSunWedEnd(initialData.omaniShiftEnd || '17:00');
          setOmaniThuStart('08:30');
          setOmaniThuEnd('16:00');
        }
      } else {
        setName('');
        setLocation('');
        setContactEmail('');
        setTheme('emerald');
        setLogoUrl('');
        setAuthPolicy('both');
        setCompanyType('standard');
        setOmaniShiftStart('08:30');
        setOmaniShiftEnd('17:00');
        setExpatShiftStart('08:30');
        setExpatShiftEnd('18:00');

        setCustomScheduleEnabled(true);
        setExpatSunWedStart('08:30');
        setExpatSunWedEnd('18:00');
        setExpatThuStart('08:30');
        setExpatThuEnd('17:00');
        setExpatSatStart('10:00');
        setExpatSatEnd('17:00');

        setOmaniSunWedStart('08:30');
        setOmaniSunWedEnd('17:00');
        setOmaniThuStart('08:30');
        setOmaniThuEnd('16:00');
      }
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const extractThemeFromLogo = (dataUrl: string) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 30;
        canvas.height = 30;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 30, 30);
        const imgData = ctx.getImageData(0, 0, 30, 30).data;

        let rAcc = 0, gAcc = 0, bAcc = 0, count = 0;
        for (let i = 0; i < imgData.length; i += 4) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          const alpha = imgData[i + 3];
          if (alpha > 128 && !(r > 240 && g > 240 && b > 240) && !(r < 20 && g < 20 && b < 20)) {
            rAcc += r;
            gAcc += g;
            bAcc += b;
            count++;
          }
        }

        if (count === 0) return;
        const rAvg = rAcc / count;
        const gAvg = gAcc / count;
        const bAvg = bAcc / count;

        const max = Math.max(rAvg, gAvg, bAvg);
        const min = Math.min(rAvg, gAvg, bAvg);
        let h = 0;
        if (max !== min) {
          const d = max - min;
          if (max === rAvg) h = (gAvg - bAvg) / d + (gAvg < bAvg ? 6 : 0);
          else if (max === gAvg) h = (bAvg - rAvg) / d + 2;
          else h = (rAvg - gAvg) / d + 4;
          h /= 6;
        }
        const hueDeg = Math.round(h * 360);

        if (hueDeg >= 120 && hueDeg <= 180) setTheme('emerald');
        else if (hueDeg > 180 && hueDeg <= 245) setTheme('blue');
        else if (hueDeg >= 25 && hueDeg < 120) setTheme('amber');
        else if (hueDeg >= 245 && hueDeg <= 315) setTheme('indigo');
        else setTheme('rose');
      } catch (e) {
        console.warn('Could not extract theme color:', e);
      }
    };
    img.src = dataUrl;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const resultStr = reader.result as string;
        setLogoUrl(resultStr);
        extractThemeFromLogo(resultStr);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      const shiftSchedule: CompanyShiftSchedule = {
        enabled: customScheduleEnabled,
        expat: {
          sun_wed: { start: expatSunWedStart, end: expatSunWedEnd, is_off: false },
          thu: { start: expatThuStart, end: expatThuEnd, is_off: false },
          fri: { is_off: true },
          sat: { start: expatSatStart, end: expatSatEnd, is_off: false },
        },
        omani: {
          sun_wed: { start: omaniSunWedStart, end: omaniSunWedEnd, is_off: false },
          thu: { start: omaniThuStart, end: omaniThuEnd, is_off: false },
          fri: { is_off: true },
          sat: { is_off: true },
        }
      };

      await onSave({
        name: name.trim(),
        location: location.trim(),
        contactEmail: contactEmail.trim(),
        theme,
        logoUrl,
        authPolicy,
        companyType,
        omaniShiftStart: companyType === 'sanad' ? '08:00' : (customScheduleEnabled ? omaniSunWedStart : omaniShiftStart),
        omaniShiftEnd: companyType === 'sanad' ? '17:00' : (customScheduleEnabled ? omaniSunWedEnd : omaniShiftEnd),
        expatShiftStart: companyType === 'sanad' ? '08:00' : (customScheduleEnabled ? expatSunWedStart : expatShiftStart),
        expatShiftEnd: companyType === 'sanad' ? '17:00' : (customScheduleEnabled ? expatSunWedEnd : expatShiftEnd),
        shiftSchedule
      });
      onClose();
    } catch (error) {
      console.error(error);
      alert('Failed to save company. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEditing = !!initialData;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="absolute inset-0 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white dark:bg-slate-900 w-full max-w-3xl p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-y-auto max-h-[92vh]">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 dark:bg-primary/20 rounded-xl">
              <Building2 className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{isEditing ? 'Edit Company' : 'Add New Company'}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition-colors text-slate-400 hover:text-slate-700 dark:text-gray-400 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          {/* Logo Upload */}
          <div className="flex items-center gap-4 bg-slate-50 dark:bg-white/5 p-3 rounded-2xl border border-slate-200 dark:border-white/10">
            <div
              className={`w-14 h-14 rounded-xl border-2 border-dashed flex items-center justify-center bg-white dark:bg-slate-900 cursor-pointer transition-all overflow-hidden shrink-0 shadow-sm ${
                logoUrl ? 'border-primary/60' : 'border-slate-300 dark:border-white/20 hover:border-primary/50'
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              {logoUrl ? (
                <img 
                  src={logoUrl} 
                  alt="Logo preview" 
                  className="w-full h-full object-contain p-1" 
                  onError={() => setLogoUrl('')}
                />
              ) : (
                <Upload className="w-5 h-5 text-slate-400 dark:text-gray-500" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <label className="block text-xs font-bold text-slate-900 dark:text-white mb-1">Company Logo</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-primary hover:bg-emerald-600 text-white rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> {logoUrl ? 'Change Image' : 'Upload Image'}
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="px-2.5 py-1.5 text-red-500 hover:bg-red-500/10 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <input
              type="file"
              accept="image/*"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-gray-400 mb-1.5">Company Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Osan Studio"
                className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-xs outline-none focus:border-primary placeholder:text-slate-400 dark:placeholder:text-gray-600 transition-all font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-gray-400 mb-1.5 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Muscat, Oman"
                className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-xs outline-none focus:border-primary placeholder:text-slate-400 dark:placeholder:text-gray-600 transition-all font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-gray-400 mb-1.5 flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Contact Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="hr@osan.com"
                className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-xs outline-none focus:border-primary placeholder:text-slate-400 dark:placeholder:text-gray-600 transition-all font-semibold"
              />
            </div>
          </div>

          {/* Authentication Policy & Company Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-gray-400 mb-1.5 flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" /> Authentication Policy
              </label>
              <select
                value={authPolicy}
                onChange={(e) => setAuthPolicy(e.target.value as AuthPolicy)}
                className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-xs outline-none appearance-none transition-all font-semibold"
              >
                <option value="both" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Allow Both (Email & Phone Number)</option>
                <option value="email" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Email & Google Auth Only</option>
                <option value="phone" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Phone Number & PIN Only</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-gray-400 mb-1.5 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Company Schedule Type
              </label>
              <select
                value={companyType}
                onChange={(e) => {
                  const val = e.target.value as 'standard' | 'sanad';
                  setCompanyType(val);
                  if (val === 'sanad') {
                    setOmaniShiftStart('08:00');
                    setOmaniShiftEnd('17:00');
                    setExpatShiftStart('08:00');
                    setExpatShiftEnd('17:00');
                  }
                }}
                className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-xs outline-none appearance-none transition-all font-semibold"
              >
                <option value="standard" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Standard Corporate Office (Day-Wise Hours)</option>
                <option value="sanad" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Sanad Service Center (ASAS Dual Rotating Shifts)</option>
              </select>
            </div>
          </div>

          {/* Shift configuration bounds per nationality / model */}
          {companyType === 'sanad' ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
              <div className="flex items-center justify-between text-xs font-black text-emerald-800 dark:text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Sanad Center Automated Schedule (ASAS)
                </span>
                <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-bold">Dual Shift Active</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-semibold text-slate-700 dark:text-gray-300">
                <div className="bg-white dark:bg-slate-800/80 p-2.5 rounded-lg border border-emerald-500/20 space-y-1">
                  <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Sun – Wed (2 Shifts Daily)</span>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">☀️ Morning: 08:00 AM – 05:00 PM</div>
                  <div className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">🌙 Evening: 12:00 PM – 08:00 PM</div>
                </div>
                <div className="bg-white dark:bg-slate-800/80 p-2.5 rounded-lg border border-emerald-500/20 space-y-1">
                  <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Thursday (Single Shift Only)</span>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">☀️ Morning: 08:00 AM – 03:00 PM</div>
                  <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">* No Evening Shift on Thursday</div>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-gray-400 leading-relaxed font-medium">
                * Friday & Saturday: Weekend Off. Employees select Morning or Evening shift from their portal before punching in.
              </p>
            </div>
          ) : (
            <div className="space-y-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
                <div>
                  <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Shift Configurations & Daily Working Hours
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-gray-400 mt-0.5">
                    Configure day-by-day shift hours for Sun–Wed, Thursday, and Saturday
                  </p>
                </div>

                {/* Day-by-day toggle */}
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-gray-300">
                    Day-Wise Schedule
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomScheduleEnabled(!customScheduleEnabled)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      customScheduleEnabled ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        customScheduleEnabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {customScheduleEnabled ? (
                <div className="space-y-4">
                  {/* Nationality Sub-Tabs */}
                  <div className="flex items-center gap-2 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setScheduleTab('expat')}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        scheduleTab === 'expat'
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                          : 'text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>🌍 Expat Staff Schedule</span>
                      <span className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">6 Days / Wk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleTab('omani')}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        scheduleTab === 'omani'
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                          : 'text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>🇴🇲 Omani Staff Schedule</span>
                      <span className="text-[10px] bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full font-bold">5 Days / Wk</span>
                    </button>
                  </div>

                  {/* Expat Schedule Details */}
                  {scheduleTab === 'expat' && (
                    <div className="space-y-3">
                      {/* Sun - Wed */}
                      <div className="p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-[140px]">
                          <span className="font-extrabold text-slate-900 dark:text-white text-xs block">Sunday – Wednesday</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Regular Shift</span>
                        </div>
                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                          <input
                            type="time"
                            value={expatSunWedStart}
                            onChange={(e) => setExpatSunWedStart(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                          <span className="text-slate-400 font-bold">to</span>
                          <input
                            type="time"
                            value={expatSunWedEnd}
                            onChange={(e) => setExpatSunWedEnd(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                        </div>
                        <span className="text-[10px] bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-gray-300 px-2.5 py-1 rounded-md font-bold shrink-0 text-center">
                          9.5h Workday
                        </span>
                      </div>

                      {/* Thursday */}
                      <div className="p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-[140px]">
                          <span className="font-extrabold text-slate-900 dark:text-white text-xs block">Thursday</span>
                          <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">Early Weekend Exit</span>
                        </div>
                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                          <input
                            type="time"
                            value={expatThuStart}
                            onChange={(e) => setExpatThuStart(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                          <span className="text-slate-400 font-bold">to</span>
                          <input
                            type="time"
                            value={expatThuEnd}
                            onChange={(e) => setExpatThuEnd(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                        </div>
                        <span className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-1 rounded-md font-bold shrink-0 text-center">
                          8.5h Workday
                        </span>
                      </div>

                      {/* Friday */}
                      <div className="p-3 bg-slate-100/80 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-300 dark:border-white/10 flex items-center justify-between">
                        <div>
                          <span className="font-extrabold text-slate-700 dark:text-gray-300 text-xs block">Friday</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Weekly Rest Day</span>
                        </div>
                        <span className="text-xs bg-rose-500/15 text-rose-700 dark:text-rose-300 px-3 py-1 rounded-full font-black border border-rose-500/20">
                          🏖️ Leave (Weekend OFF)
                        </span>
                      </div>

                      {/* Saturday */}
                      <div className="p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-[140px]">
                          <span className="font-extrabold text-slate-900 dark:text-white text-xs block">Saturday</span>
                          <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Late Morning Start</span>
                        </div>
                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                          <input
                            type="time"
                            value={expatSatStart}
                            onChange={(e) => setExpatSatStart(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                          <span className="text-slate-400 font-bold">to</span>
                          <input
                            type="time"
                            value={expatSatEnd}
                            onChange={(e) => setExpatSatEnd(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                        </div>
                        <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-md font-bold shrink-0 text-center">
                          7.0h Workday
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Omani Schedule Details */}
                  {scheduleTab === 'omani' && (
                    <div className="space-y-3">
                      {/* Sun - Wed */}
                      <div className="p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-[140px]">
                          <span className="font-extrabold text-slate-900 dark:text-white text-xs block">Sunday – Wednesday</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Regular Shift</span>
                        </div>
                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                          <input
                            type="time"
                            value={omaniSunWedStart}
                            onChange={(e) => setOmaniSunWedStart(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                          <span className="text-slate-400 font-bold">to</span>
                          <input
                            type="time"
                            value={omaniSunWedEnd}
                            onChange={(e) => setOmaniSunWedEnd(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                        </div>
                        <span className="text-[10px] bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-gray-300 px-2.5 py-1 rounded-md font-bold shrink-0 text-center">
                          8.5h Workday
                        </span>
                      </div>

                      {/* Thursday */}
                      <div className="p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-[140px]">
                          <span className="font-extrabold text-slate-900 dark:text-white text-xs block">Thursday</span>
                          <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">Early Weekend Exit</span>
                        </div>
                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                          <input
                            type="time"
                            value={omaniThuStart}
                            onChange={(e) => setOmaniThuStart(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                          <span className="text-slate-400 font-bold">to</span>
                          <input
                            type="time"
                            value={omaniThuEnd}
                            onChange={(e) => setOmaniThuEnd(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono font-bold"
                          />
                        </div>
                        <span className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-1 rounded-md font-bold shrink-0 text-center">
                          7.5h Workday
                        </span>
                      </div>

                      {/* Friday */}
                      <div className="p-3 bg-slate-100/80 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-300 dark:border-white/10 flex items-center justify-between">
                        <div>
                          <span className="font-extrabold text-slate-700 dark:text-gray-300 text-xs block">Friday</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Weekly Rest Day</span>
                        </div>
                        <span className="text-xs bg-rose-500/15 text-rose-700 dark:text-rose-300 px-3 py-1 rounded-full font-black border border-rose-500/20">
                          🏖️ Leave (Weekend OFF)
                        </span>
                      </div>

                      {/* Saturday */}
                      <div className="p-3 bg-slate-100/80 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-300 dark:border-white/10 flex items-center justify-between">
                        <div>
                          <span className="font-extrabold text-slate-700 dark:text-gray-300 text-xs block">Saturday</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Weekly Rest Day</span>
                        </div>
                        <span className="text-xs bg-rose-500/15 text-rose-700 dark:text-rose-300 px-3 py-1 rounded-full font-black border border-rose-500/20">
                          🏖️ Leave (Weekend OFF)
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Fallback single-time view */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-gray-400">Omani Shift Start</label>
                    <input
                      type="time"
                      value={omaniShiftStart}
                      onChange={(e) => setOmaniShiftStart(e.target.value)}
                      className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-gray-400">Omani Shift End</label>
                    <input
                      type="time"
                      value={omaniShiftEnd}
                      onChange={(e) => setOmaniShiftEnd(e.target.value)}
                      className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs outline-none focus:border-primary font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-gray-400">Expat Shift Start</label>
                    <input
                      type="time"
                      value={expatShiftStart}
                      onChange={(e) => setExpatShiftStart(e.target.value)}
                      className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-gray-400">Expat Shift End</label>
                    <input
                      type="time"
                      value={expatShiftEnd}
                      onChange={(e) => setExpatShiftEnd(e.target.value)}
                      className="w-full bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs outline-none focus:border-primary font-bold"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Theme Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-gray-400 mb-2 flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" /> Brand Theme
            </label>
            <div className="flex gap-3">
              {THEMES.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setTheme(t.name)}
                  className={`w-8 h-8 rounded-full ${t.color} transition-all duration-200 flex items-center justify-center ${theme === t.name ? `ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 ${t.border} scale-110` : 'hover:scale-110 opacity-70 hover:opacity-100'
                    }`}
                  aria-label={`Select ${t.name} theme`}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-3 justify-end pt-4 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-gray-300 dark:hover:text-white dark:bg-white/5 dark:hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-emerald-600 rounded-xl font-bold text-white shadow-lg shadow-primary/20 transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
