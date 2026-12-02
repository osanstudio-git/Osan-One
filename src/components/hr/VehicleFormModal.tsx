import { useState, useEffect } from 'react';
import { X, Car, Shield, FileText, Upload, Loader2 } from 'lucide-react';
import type { Company, CompanyVehicle, User, VehicleStatus } from '../../types';
import { readFileAsDataUrl, upsertCompanyVehicle } from '../../lib/fleetService';

interface VehicleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  companies: Company[];
  employees: User[];
  lockedCompanyId?: string;
  editingVehicle?: CompanyVehicle | null;
}

export function VehicleFormModal({
  isOpen,
  onClose,
  onSaved,
  companies,
  employees,
  lockedCompanyId,
  editingVehicle
}: VehicleFormModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    company_id: '',
    plate_number: '',
    plate_code: '',
    make_model: '',
    year: '',
    color: '',
    chassis_number: '',
    assigned_employee_id: '',
    mulkiya_number: '',
    mulkiya_expiry: '',
    insurance_provider: '',
    insurance_policy_number: '',
    insurance_type: 'Comprehensive',
    insurance_expiry: '',
    inspection_expiry: '',
    next_service_date: '',
    mileage: '',
    fuel_card_number: '',
    mulkiya_file_url: '',
    insurance_file_url: '',
    status: 'Active' as VehicleStatus,
    notes: '',
  });

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingVehicle) {
      setForm({
        company_id: editingVehicle.company_id || lockedCompanyId || '',
        plate_number: editingVehicle.plate_number || '',
        plate_code: editingVehicle.plate_code || '',
        make_model: editingVehicle.make_model || '',
        year: editingVehicle.year ? String(editingVehicle.year) : '',
        color: editingVehicle.color || '',
        chassis_number: editingVehicle.chassis_number || '',
        assigned_employee_id: editingVehicle.assigned_employee_id || '',
        mulkiya_number: editingVehicle.mulkiya_number || '',
        mulkiya_expiry: editingVehicle.mulkiya_expiry ? editingVehicle.mulkiya_expiry.split('T')[0] : '',
        insurance_provider: editingVehicle.insurance_provider || '',
        insurance_policy_number: editingVehicle.insurance_policy_number || '',
        insurance_type: editingVehicle.insurance_type || 'Comprehensive',
        insurance_expiry: editingVehicle.insurance_expiry ? editingVehicle.insurance_expiry.split('T')[0] : '',
        inspection_expiry: editingVehicle.inspection_expiry ? editingVehicle.inspection_expiry.split('T')[0] : '',
        next_service_date: editingVehicle.next_service_date ? editingVehicle.next_service_date.split('T')[0] : '',
        mileage: editingVehicle.mileage !== undefined && editingVehicle.mileage !== null ? String(editingVehicle.mileage) : '',
        fuel_card_number: editingVehicle.fuel_card_number || '',
        mulkiya_file_url: editingVehicle.mulkiya_file_url || '',
        insurance_file_url: editingVehicle.insurance_file_url || '',
        status: editingVehicle.status || 'Active',
        notes: editingVehicle.notes || '',
      });
    } else {
      setForm({
        company_id: lockedCompanyId || companies[0]?.id || '',
        plate_number: '',
        plate_code: '',
        make_model: '',
        year: String(new Date().getFullYear()),
        color: '',
        chassis_number: '',
        assigned_employee_id: '',
        mulkiya_number: '',
        mulkiya_expiry: '',
        insurance_provider: '',
        insurance_policy_number: '',
        insurance_type: 'Comprehensive',
        insurance_expiry: '',
        inspection_expiry: '',
        next_service_date: '',
        mileage: '',
        fuel_card_number: '',
        mulkiya_file_url: '',
        insurance_file_url: '',
        status: 'Active',
        notes: '',
      });
    }
  }, [isOpen, editingVehicle, lockedCompanyId, companies]);

  if (!isOpen) return null;

  const handleFileUpload = async (file: File | undefined, target: 'mulkiya_file_url' | 'insurance_file_url') => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file, 2);
      setForm(prev => ({ ...prev, [target]: dataUrl }));
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'File upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_id || !form.plate_number.trim() || !form.make_model.trim()) {
      setError('Please enter Company, Plate Number, and Vehicle Make/Model.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await upsertCompanyVehicle({
        id: editingVehicle?.id,
        company_id: form.company_id,
        plate_number: form.plate_number,
        plate_code: form.plate_code,
        make_model: form.make_model,
        year: form.year ? Number(form.year) : undefined,
        color: form.color,
        chassis_number: form.chassis_number,
        assigned_employee_id: form.assigned_employee_id || null,
        mulkiya_number: form.mulkiya_number,
        mulkiya_expiry: form.mulkiya_expiry || undefined,
        insurance_provider: form.insurance_provider,
        insurance_policy_number: form.insurance_policy_number,
        insurance_type: form.insurance_type,
        insurance_expiry: form.insurance_expiry || undefined,
        inspection_expiry: form.inspection_expiry || undefined,
        next_service_date: form.next_service_date || undefined,
        mileage: form.mileage ? Number(form.mileage) : undefined,
        fuel_card_number: form.fuel_card_number,
        mulkiya_file_url: form.mulkiya_file_url || undefined,
        insurance_file_url: form.insurance_file_url || undefined,
        status: form.status,
        notes: form.notes,
      });
      if (!res.success) {
        setError('Could not save vehicle. Please try again.');
        return;
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const filteredEmployees = employees.filter(
    e => e.status !== 'Inactive' && (!form.company_id || e.company_id === form.company_id || e.company === form.company_id)
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editingVehicle ? 'Edit Company Vehicle' : 'Add Company Vehicle'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-gray-400">
                Track plate details, assigned driver, Mulkiya expiry, and car insurance.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-bold text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Core Vehicle Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Company Entity *
              </label>
              <select
                value={form.company_id}
                disabled={Boolean(lockedCompanyId)}
                onChange={(e) => setForm({ ...form, company_id: e.target.value, assigned_employee_id: '' })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary disabled:opacity-70"
                required
              >
                <option value="">Select Company</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Make & Model *
              </label>
              <input
                type="text"
                placeholder="e.g. Toyota Hilux"
                value={form.make_model}
                onChange={(e) => setForm({ ...form, make_model: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                  Plate No. *
                </label>
                <input
                  type="text"
                  placeholder="e.g. 48291"
                  value={form.plate_number}
                  onChange={(e) => setForm({ ...form, plate_number: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                  Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. A"
                  value={form.plate_code}
                  onChange={(e) => setForm({ ...form, plate_code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Model Year & Color
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="2024"
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
                <input
                  type="text"
                  placeholder="White"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Chassis / VIN Number
              </label>
              <input
                type="text"
                placeholder="Optional VIN"
                value={form.chassis_number}
                onChange={(e) => setForm({ ...form, chassis_number: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Assigned Driver / Staff
              </label>
              <select
                value={form.assigned_employee_id}
                onChange={(e) => setForm({ ...form, assigned_employee_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              >
                <option value="">Pool / Unassigned</option>
                {(filteredEmployees.length > 0 ? filteredEmployees : employees).map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Mulkiya Section */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-white">
              <FileText className="w-4 h-4 text-primary" />
              <span>Mulkiya (Vehicle Registration)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Mulkiya Number</label>
                <input
                  type="text"
                  placeholder="Registration No."
                  value={form.mulkiya_number}
                  onChange={(e) => setForm({ ...form, mulkiya_number: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Mulkiya Expiry Date</label>
                <input
                  type="date"
                  value={form.mulkiya_expiry}
                  onChange={(e) => setForm({ ...form, mulkiya_expiry: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Mulkiya Copy (Image/PDF)</label>
                <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-gray-300 hover:border-primary cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-primary" />
                  <span>{form.mulkiya_file_url ? 'Uploaded ✓' : 'Upload Copy'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'mulkiya_file_url')}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Insurance Section */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-white">
              <Shield className="w-4 h-4 text-blue-500" />
              <span>Car Insurance & Safety</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Insurance Company</label>
                <input
                  type="text"
                  placeholder="e.g. Liva / Oman Insurance"
                  value={form.insurance_provider}
                  onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Policy Number</label>
                <input
                  type="text"
                  placeholder="Policy #"
                  value={form.insurance_policy_number}
                  onChange={(e) => setForm({ ...form, insurance_policy_number: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Coverage Type</label>
                <select
                  value={form.insurance_type}
                  onChange={(e) => setForm({ ...form, insurance_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                >
                  <option value="Comprehensive">Comprehensive</option>
                  <option value="Third Party">Third Party</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Insurance Expiry</label>
                <input
                  type="date"
                  value={form.insurance_expiry}
                  onChange={(e) => setForm({ ...form, insurance_expiry: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">ROP Inspection Expiry</label>
                <input
                  type="date"
                  value={form.inspection_expiry}
                  onChange={(e) => setForm({ ...form, inspection_expiry: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Next Service Date</label>
                <input
                  type="date"
                  value={form.next_service_date}
                  onChange={(e) => setForm({ ...form, next_service_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Current KM / Fuel Card</label>
                <input
                  type="number"
                  placeholder="Mileage (km)"
                  value={form.mileage}
                  onChange={(e) => setForm({ ...form, mileage: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-gray-400 mb-1">Insurance Copy</label>
                <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-gray-300 hover:border-primary cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-blue-500" />
                  <span>{form.insurance_file_url ? 'Uploaded ✓' : 'Upload Policy'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'insurance_file_url')}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Vehicle Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as VehicleStatus })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              >
                <option value="Active">Active</option>
                <option value="In Maintenance">In Maintenance</option>
                <option value="Inactive">Sold / Inactive</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">
                Notes / Fuel Card
              </label>
              <input
                type="text"
                placeholder="Any notes, fuel card #, or remarks..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>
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
              <span>{editingVehicle ? 'Save Vehicle Changes' : 'Add Vehicle'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
