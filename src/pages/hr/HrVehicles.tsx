import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car, Plus, Search, Building2, RefreshCw, Shield, Pencil, Trash2,
  AlertCircle, Clock, CheckCircle2, Copy, Loader2, ExternalLink
} from 'lucide-react';
import type { Company, CompanyVehicle, User } from '../../types';
import { getCompanies, getEmployees } from '../../lib/databaseService';
import {
  FLEET_SQL_MIGRATION,
  deleteCompanyVehicle,
  getCompanyVehicles,
  getExpiryStatus,
  renewVehicleExpiry
} from '../../lib/fleetService';
import { VehicleFormModal } from '../../components/hr/VehicleFormModal';
import { DocumentRenewalModal } from '../../components/hr/DocumentRenewalModal';
import { ExpiryBadge } from '../../components/hr/ExpiryBadge';

export function HrVehicles() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState<CompanyVehicle[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [needsSqlBanner, setNeedsSqlBanner] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'expired' | 'expiring'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CompanyVehicle | null>(null);
  const [renewalModal, setRenewalModal] = useState<{
    field: 'mulkiya_expiry' | 'insurance_expiry';
    title: string;
    item: { id: string; name: string; type: string; expiryDate?: string; number?: string };
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vehRes, compList, empList] = await Promise.all([
        getCompanyVehicles(),
        getCompanies(),
        getEmployees(),
      ]);
      setVehicles(vehRes.vehicles);
      setNeedsSqlBanner(vehRes.usingLocalFallback);
      setCompanies(compList);
      setEmployees(empList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    let expired = 0;
    let expiring = 0;
    vehicles.forEach(v => {
      const m = getExpiryStatus(v.mulkiya_expiry);
      const ins = getExpiryStatus(v.insurance_expiry);
      if (m.state === 'expired' || ins.state === 'expired') expired++;
      else if (m.state === 'expiring' || ins.state === 'expiring') expiring++;
    });
    return {
      total: vehicles.length,
      active: vehicles.filter(v => v.status === 'Active').length,
      expiring,
      expired,
    };
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter(v => {
      if (companyFilter !== 'all' && v.company_id !== companyFilter) return false;
      if (q) {
        const hay = `${v.plate_number} ${v.plate_code || ''} ${v.make_model} ${v.assigned_employee_name || ''} ${v.company_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const m = getExpiryStatus(v.mulkiya_expiry);
      const ins = getExpiryStatus(v.insurance_expiry);
      if (expiryFilter === 'expired') return m.state === 'expired' || ins.state === 'expired';
      if (expiryFilter === 'expiring') return m.state === 'expiring' || ins.state === 'expiring';
      return true;
    });
  }, [vehicles, search, companyFilter, expiryFilter]);

  const handleRenew = async (id: string, newExpiryDate: string, newNumber?: string, fileUrl?: string) => {
    if (!renewalModal) return;
    await renewVehicleExpiry(id, renewalModal.field, newExpiryDate, newNumber, fileUrl);
    await loadData();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-white/5 p-5 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Car className="w-5 h-5 text-primary" />
            Company Vehicles & Mulkiya Fleet
          </h2>
          <p className="text-xs text-slate-500 dark:text-gray-400 font-semibold mt-1">
            Central registry for all company cars, assigned drivers, Mulkiya renewals, and insurance policies.
          </p>
        </div>

        <button
          onClick={() => { setEditingVehicle(null); setModalOpen(true); }}
          className="px-4 py-2.5 rounded-xl bg-primary hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-primary/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Vehicle
        </button>
      </div>

      {needsSqlBanner && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <strong className="font-extrabold">Cloud Sync Notice:</strong> Table <code className="font-mono">company_vehicles</code> is not created in Supabase yet. Vehicles are saved locally in this browser until you run the SQL setup.
          </div>
          <button
            type="button"
            onClick={() => { navigator.clipboard.writeText(FLEET_SQL_MIGRATION); setCopiedSql(true); setTimeout(() => setCopiedSql(false), 2500); }}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copiedSql ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSql ? 'SQL Copied!' : 'Copy Supabase SQL'}</span>
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-white/5 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Total Fleet</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</div>
        </div>
        <div className="bg-white dark:bg-white/5 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <div className="text-[11px] font-bold text-emerald-600 uppercase">Active Cars</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{stats.active}</div>
        </div>
        <div className="bg-white dark:bg-white/5 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5">
          <div className="text-[11px] font-bold text-amber-600 uppercase flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Expiring ≤30d</div>
          <div className="text-2xl font-black text-amber-600 mt-1">{stats.expiring}</div>
        </div>
        <div className="bg-white dark:bg-white/5 p-4 rounded-2xl border border-red-500/30 bg-red-500/5">
          <div className="text-[11px] font-bold text-red-600 uppercase flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> Expired</div>
          <div className="text-2xl font-black text-red-600 mt-1">{stats.expired}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white dark:bg-white/5 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search plate number, car model, driver..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
          />
        </div>
        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white outline-none"
        >
          <option value="all">All Companies</option>
          {companies.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={expiryFilter}
          onChange={(e) => setExpiryFilter(e.target.value as any)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white outline-none"
        >
          <option value="all">All Expiry Statuses</option>
          <option value="expired">Expired Only</option>
          <option value="expiring">Expiring Within 30 Days</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-primary" /> Loading fleet...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Car className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-xs font-bold text-slate-500">No vehicles match your filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 uppercase font-bold">
                  <th className="p-4">Vehicle & Plate</th>
                  <th className="p-4">Company</th>
                  <th className="p-4">Driver</th>
                  <th className="p-4">Mulkiya Expiry</th>
                  <th className="p-4">Insurance Expiry</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filtered.map(v => (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="p-4">
                      <div className="font-extrabold text-slate-900 dark:text-white">{v.make_model} {v.year ? `(${v.year})` : ''}</div>
                      <div className="text-[11px] font-bold text-primary">Plate: {v.plate_number}{v.plate_code ? ` • ${v.plate_code}` : ''}</div>
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => navigate(`/hr/company/${v.company_id}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-primary/10 hover:text-primary font-bold text-slate-700 dark:text-gray-200 cursor-pointer"
                      >
                        <Building2 className="w-3 h-3" />
                        <span>{v.company_name || companies.find(c => c.id === v.company_id)?.name || 'Company'}</span>
                      </button>
                    </td>
                    <td className="p-4 font-semibold text-slate-700 dark:text-gray-300">
                      {v.assigned_employee_name || 'Pool / Unassigned'}
                    </td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <div className="font-bold text-slate-800 dark:text-white">{v.mulkiya_expiry || '—'}</div>
                        <ExpiryBadge expiryDate={v.mulkiya_expiry} />
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <div className="font-bold text-slate-800 dark:text-white">{v.insurance_expiry || '—'}</div>
                        <ExpiryBadge expiryDate={v.insurance_expiry} />
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setRenewalModal({
                            field: 'mulkiya_expiry',
                            title: `${v.make_model} (${v.plate_number})`,
                            item: { id: v.id, name: 'Mulkiya Registration', type: 'Mulkiya', expiryDate: v.mulkiya_expiry, number: v.mulkiya_number }
                          })}
                          className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                          title="Renew Mulkiya"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setRenewalModal({
                            field: 'insurance_expiry',
                            title: `${v.make_model} (${v.plate_number})`,
                            item: { id: v.id, name: 'Car Insurance', type: 'Insurance', expiryDate: v.insurance_expiry, number: v.insurance_policy_number }
                          })}
                          className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 cursor-pointer"
                          title="Renew Insurance"
                        >
                          <Shield className="w-3.5 h-3.5" />
                        </button>
                        {v.mulkiya_file_url && (
                          <a href={v.mulkiya_file_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" title="View Mulkiya Copy">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => { setEditingVehicle(v); setModalOpen(true); }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          title="Edit Vehicle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => { if (window.confirm('Delete this vehicle?')) { await deleteCompanyVehicle(v.id); await loadData(); } }}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Delete Vehicle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <VehicleFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadData}
        companies={companies}
        employees={employees}
        editingVehicle={editingVehicle}
      />

      <DocumentRenewalModal
        isOpen={Boolean(renewalModal)}
        onClose={() => setRenewalModal(null)}
        employeeName={renewalModal?.title || ''}
        documentItem={renewalModal?.item || null}
        onRenew={handleRenew}
      />
    </div>
  );
}
