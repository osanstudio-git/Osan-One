import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText, Plus, Search, Building2, RefreshCw, Pencil, Trash2,
  AlertCircle, Clock, CheckCircle2, Copy, Loader2, ExternalLink
} from 'lucide-react';
import type { Company, CompanyDocument } from '../../types';
import { getCompanies } from '../../lib/databaseService';
import {
  FLEET_SQL_MIGRATION,
  deleteCompanyDocument,
  getCompanyDocuments,
  getExpiryStatus,
  renewCompanyDocumentInDb
} from '../../lib/fleetService';
import { CompanyDocumentModal } from '../../components/hr/CompanyDocumentModal';
import { DocumentRenewalModal } from '../../components/hr/DocumentRenewalModal';
import { ExpiryBadge } from '../../components/hr/ExpiryBadge';

export function HrCompanyDocuments() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [needsSqlBanner, setNeedsSqlBanner] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'expired' | 'expiring' | 'valid'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<CompanyDocument | null>(null);
  const [renewalModal, setRenewalModal] = useState<{
    title: string;
    item: { id: string; name: string; type: string; expiryDate?: string; number?: string };
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [docRes, compList] = await Promise.all([
        getCompanyDocuments(),
        getCompanies(),
      ]);
      setDocuments(docRes.documents);
      setNeedsSqlBanner(docRes.usingLocalFallback);
      setCompanies(compList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const docTypes = useMemo(() => {
    const set = new Set<string>();
    documents.forEach(d => { if (d.document_type) set.add(d.document_type); });
    return Array.from(set).sort();
  }, [documents]);

  const stats = useMemo(() => {
    let expired = 0;
    let expiring = 0;
    let valid = 0;
    documents.forEach(d => {
      const st = getExpiryStatus(d.expiry_date).state;
      if (st === 'expired') expired++;
      else if (st === 'expiring') expiring++;
      else if (st === 'valid' || st === 'none') valid++;
    });
    return { total: documents.length, valid, expiring, expired };
  }, [documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter(d => {
      if (companyFilter !== 'all' && d.company_id !== companyFilter) return false;
      if (typeFilter !== 'all' && d.document_type !== typeFilter) return false;
      if (q) {
        const hay = `${d.document_name} ${d.document_type} ${d.document_number || ''} ${d.company_name || ''} ${d.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const st = getExpiryStatus(d.expiry_date).state;
      if (expiryFilter === 'expired') return st === 'expired';
      if (expiryFilter === 'expiring') return st === 'expiring';
      if (expiryFilter === 'valid') return st === 'valid' || st === 'none';
      return true;
    });
  }, [documents, search, companyFilter, typeFilter, expiryFilter]);

  const handleRenew = async (id: string, newExpiryDate: string, newNumber?: string, fileUrl?: string) => {
    await renewCompanyDocumentInDb(id, newExpiryDate, newNumber, fileUrl);
    await loadData();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-white/5 p-5 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Company Documents & Licenses (CR)
          </h2>
          <p className="text-xs text-slate-500 dark:text-gray-400 font-semibold mt-1">
            Central registry for Commercial Registrations (CR), Municipality Licenses, Chamber Certificates, and Lease Contracts.
          </p>
        </div>

        <button
          onClick={() => { setEditingDoc(null); setModalOpen(true); }}
          className="px-4 py-2.5 rounded-xl bg-primary hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-primary/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Document
        </button>
      </div>

      {needsSqlBanner && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <strong className="font-extrabold">Cloud Sync Notice:</strong> Table <code className="font-mono">company_documents</code> is not created in Supabase yet. Documents are saved locally in this browser until you run the SQL setup.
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
          <div className="text-[11px] font-bold text-slate-500 uppercase">Total Documents</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</div>
        </div>
        <div className="bg-white dark:bg-white/5 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <div className="text-[11px] font-bold text-emerald-600 uppercase">Valid</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{stats.valid}</div>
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
            placeholder="Search CR number, license name, company..."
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
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white outline-none"
        >
          <option value="all">All Document Types</option>
          {docTypes.map(t => (
            <option key={t} value={t}>{t}</option>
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
          <option value="valid">Valid</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-primary" /> Loading company documents...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-xs font-bold text-slate-500">No company documents match your filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 uppercase font-bold">
                  <th className="p-4">Document & Type</th>
                  <th className="p-4">Company</th>
                  <th className="p-4">Reference / CR #</th>
                  <th className="p-4">Issue Date</th>
                  <th className="p-4">Expiry Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filtered.map(d => (
                  <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="p-4">
                      <div className="font-extrabold text-slate-900 dark:text-white">{d.document_name}</div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-gray-400">{d.document_type}</div>
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => navigate(`/hr/company/${d.company_id}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-primary/10 hover:text-primary font-bold text-slate-700 dark:text-gray-200 cursor-pointer"
                      >
                        <Building2 className="w-3 h-3" />
                        <span>{d.company_name || companies.find(c => c.id === d.company_id)?.name || 'Company'}</span>
                      </button>
                    </td>
                    <td className="p-4 font-mono font-bold text-slate-700 dark:text-gray-300">
                      {d.document_number || '—'}
                    </td>
                    <td className="p-4 font-semibold text-slate-600 dark:text-gray-400">
                      {d.issue_date || '—'}
                    </td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <div className="font-bold text-slate-800 dark:text-white">{d.expiry_date || 'No Expiry'}</div>
                        <ExpiryBadge expiryDate={d.expiry_date} />
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {d.expiry_date && (
                          <button
                            onClick={() => setRenewalModal({
                              title: `${d.document_name} (${d.company_name || 'Company'})`,
                              item: { id: d.id, name: d.document_name, type: d.document_type, expiryDate: d.expiry_date, number: d.document_number }
                            })}
                            className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                            title="Renew Document"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {d.file_url && (
                          <a href={d.file_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-500/10" title="View Attachment">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => { setEditingDoc(d); setModalOpen(true); }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          title="Edit Document"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => { if (window.confirm('Delete this document?')) { await deleteCompanyDocument(d.id); await loadData(); } }}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Delete Document"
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

      <CompanyDocumentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadData}
        companies={companies}
        editingDoc={editingDoc}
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
