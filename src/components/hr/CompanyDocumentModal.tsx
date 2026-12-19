import { useState, useEffect } from 'react';
import { X, FileCheck, Upload, Loader2 } from 'lucide-react';
import type { Company, CompanyDocument } from '../../types';
import { readFileAsDataUrl, upsertCompanyDocument } from '../../lib/fleetService';

interface CompanyDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  companyId?: string;
  companies?: Company[];
  editingDoc?: CompanyDocument | null;
}

const DOC_TYPES = [
  'Commercial Registration (CR)',
  'Municipality License (Baladiya)',
  'Chamber of Commerce (Oman)',
  'Tenancy / Lease Contract',
  'Tax / VAT Registration',
  'Ministry of Labor Certificate',
  'Civil Defense Certificate',
  'Other License / Permit',
];

export function CompanyDocumentModal({
  isOpen,
  onClose,
  onSaved,
  companyId,
  companies = [],
  editingDoc
}: CompanyDocumentModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customType, setCustomType] = useState('');
  const [form, setForm] = useState({
    company_id: '',
    document_name: '',
    document_type: DOC_TYPES[0],
    document_number: '',
    issue_date: '',
    expiry_date: '',
    file_url: '',
    notes: '',
  });

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingDoc) {
      const isPreset = DOC_TYPES.includes(editingDoc.document_type);
      setCustomType(isPreset ? '' : (editingDoc.document_type || ''));
      setForm({
        company_id: editingDoc.company_id || companyId || companies[0]?.id || '',
        document_name: editingDoc.document_name || '',
        document_type: isPreset ? editingDoc.document_type : '__custom__',
        document_number: editingDoc.document_number || '',
        issue_date: editingDoc.issue_date ? editingDoc.issue_date.split('T')[0] : '',
        expiry_date: editingDoc.expiry_date ? editingDoc.expiry_date.split('T')[0] : '',
        file_url: editingDoc.file_url || '',
        notes: editingDoc.notes || '',
      });
    } else {
      setCustomType('');
      setForm({
        company_id: companyId || companies[0]?.id || '',
        document_name: '',
        document_type: DOC_TYPES[0],
        document_number: '',
        issue_date: '',
        expiry_date: '',
        file_url: '',
        notes: '',
      });
    }
  }, [isOpen, editingDoc, companyId, companies]);

  if (!isOpen) return null;

  const handleFileUpload = async (file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file, 2);
      setForm(prev => ({ ...prev, file_url: dataUrl }));
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'File upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveCompanyId = companyId || form.company_id;
    const effectiveType = form.document_type === '__custom__' ? customType.trim() : form.document_type;
    const docName = form.document_name.trim() || effectiveType;
    if (!effectiveCompanyId || !effectiveType || !docName) {
      setError('Company, document type, and document name are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await upsertCompanyDocument({
        id: editingDoc?.id,
        company_id: effectiveCompanyId,
        document_name: docName,
        document_type: effectiveType,
        document_number: form.document_number,
        issue_date: form.issue_date || undefined,
        expiry_date: form.expiry_date || undefined,
        file_url: form.file_url || undefined,
        notes: form.notes,
      });
      if (!res.success) {
        setError('Could not save company document.');
        return;
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editingDoc ? 'Edit Company Document' : 'Add Company Document / License'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-gray-400">
                Track CR, Municipality License, Chamber, and Lease expiry dates.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-bold text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {!companyId && companies.length > 0 && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Company Entity *
              </label>
              <select
                value={form.company_id}
                onChange={(e) => setForm({ ...form, company_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                required
              >
                <option value="">Select Company</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
              Document Type *
            </label>
            <select
              value={form.document_type}
              onChange={(e) => setForm({ ...form, document_type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
            >
              {DOC_TYPES.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
              <option value="__custom__">+ Custom Document Type...</option>
            </select>
          </div>

          {form.document_type === '__custom__' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Custom Document Type *
              </label>
              <input
                type="text"
                placeholder="e.g. Signboard Permit, ISO Certificate..."
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Document Name
              </label>
              <input
                type="text"
                placeholder="e.g. Main Branch CR"
                value={form.document_name}
                onChange={(e) => setForm({ ...form, document_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Reference / CR Number
              </label>
              <input
                type="text"
                placeholder="e.g. 1294810"
                value={form.document_number}
                onChange={(e) => setForm({ ...form, document_number: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Issue Date
              </label>
              <input
                type="date"
                value={form.issue_date}
                onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Expiry Date
              </label>
              <input
                type="date"
                value={form.expiry_date}
                onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
              Attachment (PDF / Image)
            </label>
            <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-gray-300 hover:border-primary cursor-pointer">
              <Upload className="w-4 h-4 text-primary" />
              <span>{form.file_url ? 'Document Uploaded ✓ (Click to replace)' : 'Upload Scan / PDF'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
              Notes
            </label>
            <input
              type="text"
              placeholder="Optional notes..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-gray-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-extrabold text-white bg-primary hover:bg-emerald-600 shadow-lg shadow-primary/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingDoc ? 'Save Changes' : 'Add Document'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
