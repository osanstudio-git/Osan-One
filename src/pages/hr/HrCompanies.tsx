import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, LayoutGrid, List, Shield, Pencil, Trash2, AlertTriangle, Activity } from 'lucide-react';
import { CompanyFormModal } from '../../components/hr/CompanyFormModal';
import { CompanyAttendanceModal } from '../../components/hr/CompanyAttendanceModal';
import type { CompanyData } from './mockData';
import { getCompanies, getCompanyStaffCounts, createCompany, deleteCompanyFromDb } from '../../lib/databaseService';
import { supabase } from '../../lib/supabase';
import type { Company } from '../../types';

interface ThemeConfig {
  bgGrad: string;
  borderColor: string;
  textColor: string;
}

export function HrCompanies() {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState<CompanyData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyData | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<CompanyData | null>(null);
  const [selectedAttendanceCompany, setSelectedAttendanceCompany] = useState<CompanyData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024 ? 'grid' : 'list';
    }
    return 'grid';
  });

  const loadCompanies = async (isInitial = false) => {
    if (isInitial) setIsLoading(true);
    try {
      // Fetch companies and lightweight staff counts in parallel (< 5KB payload)
      const [companiesData, staffCountMap] = await Promise.all([
        getCompanies(),
        getCompanyStaffCounts()
      ]);

      const mapped: CompanyData[] = companiesData.map((c: Company) => {
        const cId = (c.id || '').trim();
        const cName = (c.name || '').trim();
        const count = staffCountMap[cId] || staffCountMap[cName] || staffCountMap[cName.toLowerCase()] || 0;

        return {
          id: c.id,
          name: c.name,
          count,
          authPolicy: c.auth_policy,
          companyType: c.company_type || (c.name.toLowerCase().includes('asas') ? 'sanad' : 'standard'),
          omaniShiftStart: c.omani_shift_start,
          omaniShiftEnd: c.omani_shift_end,
          expatShiftStart: c.expat_shift_start,
          expatShiftEnd: c.expat_shift_end,
          shiftSchedule: c.shift_schedule || c.shiftSchedule,
          logoUrl: c.logo_url,
          location: c.location,
          theme: 'emerald'
        };
      });
      setCompanies(mapped);
    } catch (err) {
      console.error('Failed to load companies:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies(true);

    // Subscribe to live database changes on both users and companies tables
    const channel = supabase
      .channel('hr-companies-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        loadCompanies(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'companies' }, () => {
        loadCompanies(false);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleSaveCompany = async (companyData: Omit<CompanyData, 'count'>) => {
    await createCompany({
      id: editingCompany?.id,
      name: companyData.name,
      company_type: companyData.companyType || (companyData.name.toLowerCase().includes('asas') ? 'sanad' : 'standard'),
      auth_policy: companyData.authPolicy || 'both',
      omani_shift_start: companyData.omaniShiftStart || '08:30',
      omani_shift_end: companyData.omaniShiftEnd || '17:00',
      expat_shift_start: companyData.expatShiftStart || '08:30',
      expat_shift_end: companyData.expatShiftEnd || '18:00',
      shift_schedule: companyData.shiftSchedule,
      logo_url: companyData.logoUrl,
      location: companyData.location,
    });
    await loadCompanies();
  };

  const handleDeleteCompany = async () => {
    if (!deletingCompany) return;
    setIsDeleting(true);
    try {
      const targetIdOrName = deletingCompany.id || deletingCompany.name;
      await deleteCompanyFromDb(targetIdOrName);
      setDeletingCompany(null);
      await loadCompanies();
    } catch (err) {
      console.error('Failed to delete company:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const openAddModal = () => {
    setEditingCompany(null);
    setIsModalOpen(true);
  };

  const openEditModal = (company: CompanyData) => {
    navigate(`/hr/company/${company.id || encodeURIComponent(company.name)}`);
  };

  const getThemeConfig = (company: CompanyData): ThemeConfig => {
    const themeMap: Record<string, ThemeConfig> = {
      emerald: {
        bgGrad: 'from-emerald-500/15 via-teal-500/10 to-emerald-500/5 dark:from-emerald-500/20 dark:to-teal-500/20',
        borderColor: 'border-emerald-500',
        textColor: 'text-emerald-800 dark:text-emerald-400',
      },
      blue: {
        bgGrad: 'from-blue-500/15 via-indigo-500/10 to-cyan-500/5 dark:from-blue-500/20 dark:to-cyan-500/20',
        borderColor: 'border-blue-500',
        textColor: 'text-blue-800 dark:text-blue-400',
      },
      amber: {
        bgGrad: 'from-amber-500/15 via-orange-500/10 to-amber-500/5 dark:from-amber-500/20 dark:to-orange-500/20',
        borderColor: 'border-amber-500',
        textColor: 'text-amber-800 dark:text-amber-400',
      },
      rose: {
        bgGrad: 'from-rose-500/15 via-pink-500/10 to-rose-500/5 dark:from-rose-500/20 dark:to-pink-500/20',
        borderColor: 'border-rose-500',
        textColor: 'text-rose-800 dark:text-rose-400',
      },
      indigo: {
        bgGrad: 'from-indigo-500/15 via-purple-500/10 to-indigo-500/5 dark:from-indigo-500/20 dark:to-purple-500/20',
        borderColor: 'border-indigo-500',
        textColor: 'text-indigo-800 dark:text-indigo-400',
      },
    };

    return themeMap[company.theme || 'emerald'] || themeMap.emerald;
  };

  const getInitials = (name: string) => {
    if (!name) return 'CO';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const hasValidCustomLogo = (logoUrl?: string) => {
    return Boolean(logoUrl && !logoUrl.startsWith('blob:') && logoUrl.trim() !== '');
  };

  const getPolicyLabel = (policy?: string) => {
    if (policy === 'email') return 'Email Only';
    if (policy === 'phone') return 'Phone & PIN';
    return 'Hybrid Auth';
  };

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">Corporate Entities</h2>
          <p className="text-sm text-slate-600 dark:text-gray-400 font-medium">Manage all subsidiary companies and branch locations.</p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/10">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${viewMode === 'grid'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white'
                }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${viewMode === 'list'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white'
                }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={openAddModal}
            className="px-4 py-2.5 bg-primary hover:bg-emerald-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-primary/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Building2 className="w-4 h-4" /> Add Company
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-white/10" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-200 dark:bg-white/10 rounded-md w-3/4" />
                  <div className="h-3 bg-slate-200 dark:bg-white/10 rounded-md w-1/2" />
                </div>
              </div>
              <div className="h-8 bg-slate-100 dark:bg-white/5 rounded-xl w-full" />
              <div className="h-9 bg-slate-200 dark:bg-white/10 rounded-xl w-full" />
            </div>
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 p-12 text-center">
          <div className="flex flex-col items-center justify-center gap-3 max-w-sm mx-auto">
            <Building2 className="w-12 h-12 text-slate-400 dark:text-gray-500 opacity-40" />
            <p className="text-base font-bold text-slate-900 dark:text-white">No companies registered yet</p>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              Your multi-tenant database is empty. Click the button below to register your first organization.
            </p>
            <button
              onClick={openAddModal}
              className="mt-2 px-4 py-2.5 bg-primary hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-primary/20 cursor-pointer"
            >
              + Add First Company
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {companies.map(company => {
            const theme = getThemeConfig(company);

            return (
              <div
                key={company.id || company.name}
                className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm hover:shadow-md dark:shadow-none overflow-hidden group hover:border-slate-300 dark:hover:border-white/20 transition-all hover:-translate-y-1"
              >
                <div className={`h-16 bg-gradient-to-br ${theme.bgGrad} relative flex items-center justify-end px-3 border-b border-slate-100/60 dark:border-transparent`}>
                  <div className="flex items-center gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-lg p-1 shadow-xs border border-slate-200/80 dark:border-white/10">
                    <button
                      onClick={() => openEditModal(company)}
                      className="p-1 text-slate-600 hover:text-slate-900 dark:text-gray-300 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-white/20 transition-colors cursor-pointer"
                      title="Edit Company"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeletingCompany(company)}
                      className="p-1 text-red-500 hover:text-red-600 rounded-md hover:bg-red-500/10 transition-colors cursor-pointer"
                      title="Delete Company"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-0 relative">
                  <div className={`w-14 h-14 -mt-7 mb-3 rounded-2xl bg-white dark:bg-slate-900 border-2 ${theme.borderColor} flex items-center justify-center text-sm font-black ${theme.textColor} shadow-md overflow-hidden p-1.5`}>
                    {hasValidCustomLogo(company.logoUrl) ? (
                      <img
                        src={company.logoUrl}
                        alt={company.name}
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          (e.currentTarget.parentElement as HTMLElement).innerHTML = `<span class="${theme.textColor}">${getInitials(company.name)}</span>`;
                        }}
                      />
                    ) : (
                      <span className={theme.textColor}>{getInitials(company.name)}</span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1 truncate" title={company.name}>{company.name}</h3>
                  <div className="flex items-center gap-1.5 text-[11px] bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-2.5 py-0.5 rounded-full text-slate-700 dark:text-gray-300 w-max mb-3 font-semibold">
                    <Shield className="w-3 h-3 text-primary" />
                    <span>{getPolicyLabel(company.authPolicy)}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-gray-400 mb-4 border-b border-slate-100 dark:border-white/10 pb-3 font-medium truncate" title={company.location || 'Headquarters'}>
                    {company.location || 'Headquarters'}
                  </p>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectedAttendanceCompany(company)}
                      className="flex items-center gap-2 bg-slate-50 hover:bg-emerald-500/10 dark:bg-white/5 dark:hover:bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-slate-200/80 hover:border-emerald-500/30 dark:border-transparent transition-all cursor-pointer group/staff text-left"
                      title="View today's live attendance"
                    >
                      <Users className={`w-4 h-4 ${theme.textColor} group-hover/staff:text-emerald-600 transition-colors`} />
                      <div>
                        <div className="text-[10px] text-slate-500 dark:text-gray-400 leading-none mb-0.5 font-bold uppercase tracking-wider group-hover/staff:text-emerald-600">Staff</div>
                        <div className="font-black text-slate-900 dark:text-white text-xs leading-none group-hover/staff:text-emerald-600 flex items-center gap-1">
                          <span>{company.count}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(company)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Manage
                      </button>
                      <button
                        onClick={() => setDeletingCompany(company)}
                        className="p-1.5 text-slate-400 hover:text-red-500 rounded-xl hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="Delete Company"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Attendance View Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedAttendanceCompany(company)}
                    className="w-full mt-3 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Activity className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                    <span>View Today's Attendance</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
                  <th className="p-4 pl-6">Company Entity</th>
                  <th className="p-4">Location</th>
                  <th className="p-4">Login Policy</th>
                  <th className="p-4">Total Staff</th>
                  <th className="p-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                {companies.map(company => {
                  const theme = getThemeConfig(company);

                  return (
                    <tr key={company.id || company.name} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border-2 ${theme.borderColor} flex items-center justify-center text-xs font-black ${theme.textColor} overflow-hidden shrink-0 shadow-sm p-1`}>
                            {hasValidCustomLogo(company.logoUrl) ? (
                              <img
                                src={company.logoUrl}
                                alt={company.name}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.currentTarget.parentElement as HTMLElement).innerHTML = `<span class="${theme.textColor}">${getInitials(company.name)}</span>`;
                                }}
                              />
                            ) : (
                              <span className={theme.textColor}>{getInitials(company.name)}</span>
                            )}
                          </div>
                          <div 
                            onClick={() => setSelectedAttendanceCompany(company)}
                            className="cursor-pointer group/name"
                            title="Click to view today's attendance"
                          >
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2 group-hover/name:text-primary transition-colors">
                              <span>{company.name}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-slate-600 dark:text-gray-400 font-medium">{company.location || 'Headquarters'}</td>
                      <td className="p-4">
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-gray-300 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-2.5 py-1 rounded-full font-bold">
                          <Shield className="w-3.5 h-3.5 text-primary" />
                          {getPolicyLabel(company.authPolicy)}
                        </span>
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => setSelectedAttendanceCompany(company)}
                          className="inline-flex items-center gap-2 bg-slate-100 hover:bg-emerald-500/10 dark:bg-white/5 dark:hover:bg-emerald-500/15 border border-slate-200/80 hover:border-emerald-500/30 dark:border-white/10 px-3 py-1.5 rounded-xl transition-all cursor-pointer group"
                          title="Click to view today's active & absent staff"
                        >
                          <Users className={`w-4 h-4 ${theme.textColor} group-hover:text-emerald-600 transition-colors`} />
                          <span className="font-extrabold text-slate-900 dark:text-white text-xs group-hover:text-emerald-600">{company.count} Staff</span>
                          <span className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md font-extrabold border border-emerald-500/20 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Live Status
                          </span>
                        </button>
                      </td>
                      <td className="p-4 pr-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditModal(company)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Manage
                          </button>
                          <button
                            onClick={() => setDeletingCompany(company)}
                            className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Delete Company"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CompanyFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveCompany}
        initialData={editingCompany}
      />

      {/* Today's Live Attendance Roster Modal */}
      <CompanyAttendanceModal
        isOpen={Boolean(selectedAttendanceCompany)}
        onClose={() => setSelectedAttendanceCompany(null)}
        company={selectedAttendanceCompany}
      />

      {/* Delete Confirmation Modal */}
      {deletingCompany && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl max-w-md w-full p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4 border border-red-200 dark:border-red-500/20">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete Company Entity?</h3>
            <p className="text-xs text-slate-500 dark:text-gray-400 mb-6">
              Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">{deletingCompany.name}</strong>? This action will remove the company entity and its configuration.
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDeletingCompany(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCompany}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition-colors shadow-lg shadow-red-600/20 flex items-center justify-center gap-1.5 cursor-pointer"
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete Company'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
