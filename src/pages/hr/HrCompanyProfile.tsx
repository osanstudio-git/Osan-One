import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Building2, Users, FileText, Car, MapPin, Shield, Plus, Pencil, Trash2,
  RefreshCw, Save, Loader2, ExternalLink, Calendar, Copy, CheckCircle2
} from 'lucide-react';
import type { Company, CompanyDocument, CompanyShiftSchedule, CompanyVehicle, User } from '../../types';
import { getCompanies, getEmployees, createCompany } from '../../lib/databaseService';
import {
  FLEET_SQL_MIGRATION,
  deleteCompanyDocument,
  deleteCompanyVehicle,
  getCompanyDocuments,
  getCompanyVehicles,
  renewCompanyDocumentInDb,
  renewVehicleExpiry
} from '../../lib/fleetService';
import { VehicleFormModal } from '../../components/hr/VehicleFormModal';
import { CompanyDocumentModal } from '../../components/hr/CompanyDocumentModal';
import { DocumentRenewalModal } from '../../components/hr/DocumentRenewalModal';
import { ExpiryBadge } from '../../components/hr/ExpiryBadge';

type TabKey = 'overview' | 'staff' | 'documents' | 'vehicles';

const DEFAULT_SCHEDULE: CompanyShiftSchedule = {
  enabled: false,
  expat: {
    sun_wed: { start: '08:30', end: '18:00', is_off: false },
    thu: { start: '08:30', end: '17:00', is_off: false },
    fri: { start: '', end: '', is_off: true },
    sat: { start: '10:00', end: '17:00', is_off: false },
  },
  omani: {
    sun_wed: { start: '08:30', end: '17:00', is_off: false },
    thu: { start: '08:30', end: '16:00', is_off: false },
    fri: { start: '', end: '', is_off: true },
    sat: { start: '', end: '', is_off: true },
  }
};

export function HrCompanyProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [allCompanies, setAllCompanies] = useState<Company[]>([]);
  const [allEmployees, setAllEmployees] = useState<User[]>([]);
  const [vehicles, setVehicles] = useState<CompanyVehicle[]>([]);
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [needsSqlBanner, setNeedsSqlBanner] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Overview edit state
  const [savingOverview, setSavingOverview] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [authPolicy, setAuthPolicy] = useState<'email' | 'phone' | 'both'>('both');
  const [omaniStart, setOmaniStart] = useState('08:30');
  const [omaniEnd, setOmaniEnd] = useState('17:00');
  const [expatStart, setExpatStart] = useState('08:30');
  const [expatEnd, setExpatEnd] = useState('18:00');
  const [shiftSchedule, setShiftSchedule] = useState<CompanyShiftSchedule>(DEFAULT_SCHEDULE);
  const [schedTab, setSchedTab] = useState<'expat' | 'omani'>('expat');

  // Modals
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CompanyVehicle | null>(null);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<CompanyDocument | null>(null);
  const [renewalModal, setRenewalModal] = useState<{
    kind: 'vehicle-mulkiya' | 'vehicle-insurance' | 'company-doc';
    title: string;
    item: { id: string; name: string; type: string; expiryDate?: string; number?: string };
  } | null>(null);

  const loadAll = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [comps, emps, vehRes, docRes] = await Promise.all([
        getCompanies(true),
        getEmployees(false),
        getCompanyVehicles(id),
        getCompanyDocuments(id),
      ]);
      setAllCompanies(comps);
      setAllEmployees(emps);
      setVehicles(vehRes.vehicles);
      setDocuments(docRes.documents);
      setNeedsSqlBanner(vehRes.usingLocalFallback || docRes.usingLocalFallback);

      const found = comps.find(c => c.id === id || c.name === id) || null;
      setCompany(found);
      if (found) {
        setName(found.name || '');
        setLocation(found.location || '');
        setAuthPolicy(found.auth_policy || 'both');
        setOmaniStart(found.omani_shift_start || '08:30');
        setOmaniEnd(found.omani_shift_end || '17:00');
        setExpatStart(found.expat_shift_start || '08:30');
        setExpatEnd(found.expat_shift_end || '18:00');
        const sched = found.shift_schedule || found.shiftSchedule;
        setShiftSchedule(sched ? {
          enabled: !!sched.enabled,
          expat: { ...DEFAULT_SCHEDULE.expat, ...(sched.expat || {}) },
          omani: { ...DEFAULT_SCHEDULE.omani, ...(sched.omani || {}) },
        } : DEFAULT_SCHEDULE);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const companyStaff = allEmployees.filter(
    e => company && (e.company_id === company.id || e.company?.toLowerCase() === company.name.toLowerCase())
  );

  const handleSaveOverview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    setSavingOverview(true);
    try {
      await createCompany({
        id: company.id,
        name: name.trim() || company.name,
        location: location.trim(),
        auth_policy: authPolicy,
        omani_shift_start: omaniStart,
        omani_shift_end: omaniEnd,
        expat_shift_start: expatStart,
        expat_shift_end: expatEnd,
        shift_schedule: shiftSchedule,
        logo_url: company.logo_url,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
      await loadAll();
    } finally {
      setSavingOverview(false);
    }
  };

  const updateDayTiming = (
    nat: 'expat' | 'omani',
    dayKey: 'sun_wed' | 'thu' | 'fri' | 'sat',
    field: 'start' | 'end' | 'is_off',
    val: string | boolean
  ) => {
    setShiftSchedule(prev => ({
      ...prev,
      [nat]: {
        ...(prev[nat] || {}),
        [dayKey]: {
          ...((prev[nat] as any)?.[dayKey] || {}),
          [field]: val
        }
      }
    }));
  };

  const handleRenewSubmit = async (docId: string, newExpiryDate: string, newNumber?: string, attachedFile?: string) => {
    if (!renewalModal) return;
    if (renewalModal.kind === 'vehicle-mulkiya') {
      await renewVehicleExpiry(docId, 'mulkiya_expiry', newExpiryDate, newNumber, attachedFile);
    } else if (renewalModal.kind === 'vehicle-insurance') {
      await renewVehicleExpiry(docId, 'insurance_expiry', newExpiryDate, newNumber, attachedFile);
    } else {
      await renewCompanyDocumentInDb(docId, newExpiryDate, newNumber, attachedFile);
    }
    await loadAll();
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(FLEET_SQL_MIGRATION);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center gap-2 text-slate-500 text-xs font-bold">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        Loading Company Profile...
      </div>
    );
  }

  if (!company) {
    return (
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-10 text-center space-y-3">
        <Building2 className="w-10 h-10 mx-auto text-slate-400" />
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Company Not Found</h3>
        <button
          onClick={() => navigate('/hr/companies')}
          className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold cursor-pointer"
        >
          Back to Companies
        </button>
      </div>
    );
  }

  const tabs: { key: TabKey; label: string; count?: number; icon: any }[] = [
    { key: 'overview', label: 'Overview & Shifts', icon: Building2 },
    { key: 'staff', label: 'Staff List', count: companyStaff.length, icon: Users },
    { key: 'documents', label: 'Company Docs', count: documents.length, icon: FileText },
    { key: 'vehicles', label: 'Vehicles & Mulkiya', count: vehicles.length, icon: Car },
  ];

  const dayRows: { key: 'sun_wed' | 'thu' | 'fri' | 'sat'; label: string }[] = [
    { key: 'sun_wed', label: 'Sun – Wed' },
    { key: 'thu', label: 'Thursday' },
    { key: 'fri', label: 'Friday' },
    { key: 'sat', label: 'Saturday' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-white/5 p-5 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/hr/companies')}
            className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-white cursor-pointer"
            title="Back to Companies"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-black text-base overflow-hidden shrink-0">
            {company.logo_url && !company.logo_url.includes('placeholder') ? (
              <img src={company.logo_url} alt={company.name} className="w-full h-full object-contain p-1" />
            ) : (
              company.name.slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">{company.name}</h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-gray-400 font-semibold mt-0.5">
              <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-primary" /> {company.location || 'Headquarters'}</span>
              <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-blue-500" /> {companyStaff.length} Staff</span>
              <span className="flex items-center gap-1"><Car className="w-3.5 h-3.5 text-emerald-500" /> {vehicles.length} Vehicles</span>
            </div>
          </div>
        </div>

        <button
          onClick={() => navigate('/hr/office')}
          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-xs font-bold text-slate-700 dark:text-white flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <MapPin className="w-3.5 h-3.5 text-primary" />
          <span>Office GPS & Wi-Fi</span>
        </button>
      </div>

      {/* Optional SQL Table Setup Banner when running on local fallback */}
      {needsSqlBanner && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <strong className="font-extrabold">Cloud Sync Notice:</strong> Tables <code className="font-mono">company_vehicles</code> / <code className="font-mono">company_documents</code> are not created in Supabase yet. Data is saved locally in this browser until you run the SQL setup.
          </div>
          <button
            type="button"
            onClick={handleCopySql}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copiedSql ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSql ? 'SQL Copied!' : 'Copy Supabase SQL'}</span>
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-white/5 p-2 rounded-2xl border border-slate-200 dark:border-white/10">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-primary text-white shadow-md shadow-primary/20'
                  : 'text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-gray-300'}`}>
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & SHIFTS */}
      {activeTab === 'overview' && (
        <form onSubmit={handleSaveOverview} className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">Company Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-primary"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">Location / Branch</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">Login Policy</label>
              <select
                value={authPolicy}
                onChange={(e) => setAuthPolicy(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-primary"
              >
                <option value="both">Hybrid Auth (Email & Phone)</option>
                <option value="email">Email & PIN Only</option>
                <option value="phone">Phone & PIN Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
            <div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-white mb-2">Expat Default Shift</div>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={expatStart} onChange={(e) => setExpatStart(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold" />
                <input type="time" value={expatEnd} onChange={(e) => setExpatEnd(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold" />
              </div>
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-white mb-2">Omani Default Shift</div>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={omaniStart} onChange={(e) => setOmaniStart(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold" />
                <input type="time" value={omaniEnd} onChange={(e) => setOmaniEnd(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-bold" />
              </div>
            </div>
          </div>

          {/* Day-Wise Schedule */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!shiftSchedule.enabled}
                  onChange={(e) => setShiftSchedule(prev => ({ ...prev, enabled: e.target.checked }))}
                  className="w-4 h-4 rounded accent-primary"
                />
                <Calendar className="w-4 h-4 text-primary" />
                <span>Enable Day-Wise Shift Schedule</span>
              </label>

              {shiftSchedule.enabled && (
                <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
                  <button type="button" onClick={() => setSchedTab('expat')} className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${schedTab === 'expat' ? 'bg-white dark:bg-slate-700 text-primary shadow-xs' : 'text-slate-500'}`}>Expat</button>
                  <button type="button" onClick={() => setSchedTab('omani')} className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${schedTab === 'omani' ? 'bg-white dark:bg-slate-700 text-primary shadow-xs' : 'text-slate-500'}`}>Omani</button>
                </div>
              )}
            </div>

            {shiftSchedule.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {dayRows.map(r => {
                  const cfg = (shiftSchedule[schedTab] as any)?.[r.key] || {};
                  return (
                    <div key={r.key} className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-white">{r.label}</span>
                        <label className="flex items-center gap-1 text-[11px] font-bold text-slate-500 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!cfg.is_off}
                            onChange={(e) => updateDayTiming(schedTab, r.key, 'is_off', e.target.checked)}
                          />
                          Off
                        </label>
                      </div>
                      {!cfg.is_off && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <input type="time" value={cfg.start || ''} onChange={(e) => updateDayTiming(schedTab, r.key, 'start', e.target.value)} className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-[11px] font-bold" />
                          <input type="time" value={cfg.end || ''} onChange={(e) => updateDayTiming(schedTab, r.key, 'end', e.target.value)} className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-[11px] font-bold" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            {savedNotice && <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Saved ✓</span>}
            <button
              type="submit"
              disabled={savingOverview}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-primary/20 cursor-pointer disabled:opacity-50"
            >
              {savingOverview ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Company Settings</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: STAFF LIST */}
      {activeTab === 'staff' && (
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden">
          {companyStaff.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No employees assigned to this company yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 uppercase font-bold">
                    <th className="p-4">Employee</th>
                    <th className="p-4">Designation</th>
                    <th className="p-4">Nationality</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {companyStaff.map(emp => (
                    <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                      <td className="p-4 font-bold text-slate-900 dark:text-white">{emp.name}</td>
                      <td className="p-4 text-slate-600 dark:text-gray-300">{emp.job_title || 'Staff'}</td>
                      <td className="p-4 text-slate-600 dark:text-gray-300">{emp.nationality}</td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${emp.status === 'Active' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 text-slate-600'}`}>
                          {emp.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => navigate(`/hr/employee/${emp.id}`)}
                          className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white font-bold transition-colors cursor-pointer"
                        >
                          Manage →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: COMPANY DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Licenses, CR & Company Contracts</h3>
            <button
              onClick={() => { setEditingDoc(null); setDocModalOpen(true); }}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-primary/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Document
            </button>
          </div>

          {documents.length === 0 ? (
            <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-10 text-center space-y-2">
              <FileText className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-xs font-bold text-slate-600 dark:text-gray-400">No company documents added yet (CR, Municipality License, Lease, etc.).</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.map(doc => (
                <div key={doc.id} className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">{doc.document_name}</div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-gray-400">{doc.document_type}</div>
                    </div>
                    <ExpiryBadge expiryDate={doc.expiry_date} />
                  </div>
                  <div className="text-xs text-slate-600 dark:text-gray-300 space-y-1">
                    {doc.document_number && <div>Ref #: <strong className="text-slate-900 dark:text-white">{doc.document_number}</strong></div>}
                    {doc.expiry_date && <div>Expiry: <strong className="text-slate-900 dark:text-white">{doc.expiry_date}</strong></div>}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/10">
                    <div className="flex items-center gap-1.5">
                      {doc.expiry_date && (
                        <button
                          onClick={() => setRenewalModal({
                            kind: 'company-doc',
                            title: company.name,
                            item: { id: doc.id, name: doc.document_name, type: doc.document_type, expiryDate: doc.expiry_date, number: doc.document_number }
                          })}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> Renew
                        </button>
                      )}
                      {doc.file_url && (
                        <a href={doc.file_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 text-[11px] font-bold flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" /> View
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setEditingDoc(doc); setDocModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={async () => { if (window.confirm('Delete this document?')) { await deleteCompanyDocument(doc.id); await loadAll(); } }} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: VEHICLES & MULKIYA */}
      {activeTab === 'vehicles' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Company Vehicles & Mulkiya Tracking</h3>
            <button
              onClick={() => { setEditingVehicle(null); setVehicleModalOpen(true); }}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-primary/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Vehicle
            </button>
          </div>

          {vehicles.length === 0 ? (
            <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-10 text-center space-y-2">
              <Car className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-xs font-bold text-slate-600 dark:text-gray-400">No vehicles registered under {company.name} yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {vehicles.map(v => (
                <div key={v.id} className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900 dark:text-white">{v.make_model}</span>
                        {v.year && <span className="text-[11px] font-bold text-slate-400">({v.year})</span>}
                      </div>
                      <div className="text-xs font-extrabold text-primary mt-0.5">
                        Plate: {v.plate_number}{v.plate_code ? ` • ${v.plate_code}` : ''}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${v.status === 'Active' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700'}`}>
                      {v.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-50 dark:bg-white/5 p-3 rounded-xl border border-slate-100 dark:border-white/10">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Mulkiya Expiry</div>
                      <div className="font-bold text-slate-800 dark:text-white mb-1">{v.mulkiya_expiry || 'Not set'}</div>
                      <ExpiryBadge expiryDate={v.mulkiya_expiry} />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Insurance Expiry</div>
                      <div className="font-bold text-slate-800 dark:text-white mb-1">{v.insurance_expiry || 'Not set'}</div>
                      <ExpiryBadge expiryDate={v.insurance_expiry} />
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-gray-400 flex flex-wrap gap-x-4 gap-y-1">
                    <span>Driver: <strong className="text-slate-800 dark:text-gray-200">{v.assigned_employee_name || 'Pool / Unassigned'}</strong></span>
                    {v.insurance_provider && <span>Insurer: <strong className="text-slate-800 dark:text-gray-200">{v.insurance_provider}</strong></span>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setRenewalModal({
                          kind: 'vehicle-mulkiya',
                          title: `${v.make_model} (${v.plate_number})`,
                          item: { id: v.id, name: 'Mulkiya Registration', type: 'Vehicle Mulkiya', expiryDate: v.mulkiya_expiry, number: v.mulkiya_number }
                        })}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> Renew Mulkiya
                      </button>
                      <button
                        onClick={() => setRenewalModal({
                          kind: 'vehicle-insurance',
                          title: `${v.make_model} (${v.plate_number})`,
                          item: { id: v.id, name: 'Car Insurance', type: v.insurance_type || 'Insurance', expiryDate: v.insurance_expiry, number: v.insurance_policy_number }
                        })}
                        className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Shield className="w-3 h-3" /> Renew Insurance
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setEditingVehicle(v); setVehicleModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={async () => { if (window.confirm('Delete this vehicle?')) { await deleteCompanyVehicle(v.id); await loadAll(); } }} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <VehicleFormModal
        isOpen={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        onSaved={loadAll}
        companies={allCompanies}
        employees={allEmployees}
        lockedCompanyId={company.id}
        editingVehicle={editingVehicle}
      />

      <CompanyDocumentModal
        isOpen={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        onSaved={loadAll}
        companyId={company.id}
        editingDoc={editingDoc}
      />

      <DocumentRenewalModal
        isOpen={Boolean(renewalModal)}
        onClose={() => setRenewalModal(null)}
        employeeName={renewalModal?.title || ''}
        documentItem={renewalModal?.item || null}
        onRenew={handleRenewSubmit}
      />
    </div>
  );
}
