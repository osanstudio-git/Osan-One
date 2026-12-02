import { supabase } from './supabase';
import type { CompanyVehicle, CompanyDocument } from '../types';

const VEHICLES_LS_KEY = 'osan_company_vehicles_v1';
const COMPANY_DOCS_LS_KEY = 'osan_company_documents_v1';

export const FLEET_SQL_MIGRATION = `-- Run in Supabase SQL Editor to enable cloud storage for Company Vehicles & Company Documents
CREATE TABLE IF NOT EXISTS company_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  plate_number TEXT NOT NULL,
  plate_code TEXT,
  make_model TEXT NOT NULL,
  year INT,
  color TEXT,
  chassis_number TEXT,
  assigned_employee_id UUID REFERENCES users(id) ON DELETE SET NULL,
  mulkiya_number TEXT,
  mulkiya_expiry DATE,
  insurance_provider TEXT,
  insurance_policy_number TEXT,
  insurance_type TEXT DEFAULT 'Comprehensive',
  insurance_expiry DATE,
  inspection_expiry DATE,
  next_service_date DATE,
  mileage INT,
  fuel_card_number TEXT,
  mulkiya_file_url TEXT,
  insurance_file_url TEXT,
  status TEXT DEFAULT 'Active',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS company_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  document_type TEXT NOT NULL,
  document_number TEXT,
  issue_date DATE,
  expiry_date DATE,
  file_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);`;

function isLiveSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  return Boolean(url && !url.includes('placeholder-url'));
}

function isMissingTableError(error: any): boolean {
  const msg = (error?.message || '').toLowerCase();
  return (
    error?.code === 'PGRST205' ||
    error?.code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

/** Shared helper returning integer days until expiryDate (negative = already expired). */
export function getDaysRemaining(expiryDate?: string | null): number | null {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) return null;
  exp.setHours(0, 0, 0, 0);
  return Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export type ExpiryState = 'expired' | 'expiring' | 'valid' | 'none';

/** Shared helper returning normalized expiry state & human label. */
export function getExpiryStatus(expiryDate?: string | null, warnDays = 30): {
  state: ExpiryState;
  daysRemaining: number | null;
  label: string;
} {
  const days = getDaysRemaining(expiryDate);
  if (days === null) return { state: 'none', daysRemaining: null, label: 'No Expiry' };
  if (days < 0) return { state: 'expired', daysRemaining: days, label: `Expired (${Math.abs(days)}d ago)` };
  if (days <= warnDays) return { state: 'expiring', daysRemaining: days, label: days === 0 ? 'Expires Today' : `${days}d left` };
  return { state: 'valid', daysRemaining: days, label: `Valid (${days}d)` };
}

function readLocalList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

async function fetchReferenceMaps(): Promise<{
  companyMap: Record<string, string>;
  employeeMap: Record<string, string>;
}> {
  const companyMap: Record<string, string> = {};
  const employeeMap: Record<string, string> = {};
  if (!isLiveSupabaseConfigured()) return { companyMap, employeeMap };

  const [compRes, empRes] = await Promise.all([
    supabase.from('companies').select('id, name'),
    supabase.from('users').select('id, name')
  ]);
  (compRes.data || []).forEach((c: any) => { companyMap[c.id] = c.name; });
  (empRes.data || []).forEach((u: any) => { employeeMap[u.id] = u.name; });
  return { companyMap, employeeMap };
}

export async function getCompanyVehicles(companyId?: string): Promise<{
  vehicles: CompanyVehicle[];
  usingLocalFallback: boolean;
}> {
  if (!isLiveSupabaseConfigured()) {
    const local = readLocalList<CompanyVehicle>(VEHICLES_LS_KEY);
    return {
      vehicles: companyId ? local.filter(v => v.company_id === companyId) : local,
      usingLocalFallback: true
    };
  }

  try {
    let query = supabase.from('company_vehicles').select('*').order('created_at', { ascending: false });
    if (companyId) query = query.eq('company_id', companyId);
    const { data, error } = await query;

    if (error) {
      if (isMissingTableError(error)) {
        const local = readLocalList<CompanyVehicle>(VEHICLES_LS_KEY);
        return {
          vehicles: companyId ? local.filter(v => v.company_id === companyId) : local,
          usingLocalFallback: true
        };
      }
      console.error('Error fetching company_vehicles:', error.message);
      return { vehicles: [], usingLocalFallback: false };
    }

    const { companyMap, employeeMap } = await fetchReferenceMaps();
    const mapped: CompanyVehicle[] = (data || []).map((row: any) => ({
      ...row,
      company_name: companyMap[row.company_id] || row.company_name || 'Company',
      assigned_employee_name: row.assigned_employee_id ? (employeeMap[row.assigned_employee_id] || 'Assigned Staff') : undefined
    }));
    return { vehicles: mapped, usingLocalFallback: false };
  } catch (err) {
    console.error('Failed to fetch company vehicles:', err);
    return { vehicles: [], usingLocalFallback: false };
  }
}

export async function upsertCompanyVehicle(
  vehicle: Partial<CompanyVehicle> & { company_id: string; plate_number: string; make_model: string }
): Promise<{ success: boolean; data?: CompanyVehicle; usingLocalFallback?: boolean }> {
  const payload: any = {
    company_id: vehicle.company_id,
    plate_number: vehicle.plate_number.trim(),
    plate_code: vehicle.plate_code?.trim() || null,
    make_model: vehicle.make_model.trim(),
    year: vehicle.year ? Number(vehicle.year) : null,
    color: vehicle.color?.trim() || null,
    chassis_number: vehicle.chassis_number?.trim() || null,
    assigned_employee_id: vehicle.assigned_employee_id || null,
    mulkiya_number: vehicle.mulkiya_number?.trim() || null,
    mulkiya_expiry: vehicle.mulkiya_expiry || null,
    insurance_provider: vehicle.insurance_provider?.trim() || null,
    insurance_policy_number: vehicle.insurance_policy_number?.trim() || null,
    insurance_type: vehicle.insurance_type || 'Comprehensive',
    insurance_expiry: vehicle.insurance_expiry || null,
    inspection_expiry: vehicle.inspection_expiry || null,
    next_service_date: vehicle.next_service_date || null,
    mileage: vehicle.mileage !== undefined && vehicle.mileage !== null && String(vehicle.mileage) !== '' ? Number(vehicle.mileage) : null,
    fuel_card_number: vehicle.fuel_card_number?.trim() || null,
    mulkiya_file_url: vehicle.mulkiya_file_url || null,
    insurance_file_url: vehicle.insurance_file_url || null,
    status: vehicle.status || 'Active',
    notes: vehicle.notes?.trim() || null,
  };

  const saveLocally = (): CompanyVehicle => {
    const list = readLocalList<CompanyVehicle>(VEHICLES_LS_KEY);
    const id = vehicle.id || `veh-${Date.now()}`;
    const record: CompanyVehicle = { ...payload, id, created_at: vehicle.created_at || new Date().toISOString() };
    const idx = list.findIndex(v => v.id === id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    writeLocalList(VEHICLES_LS_KEY, list);
    return record;
  };

  if (!isLiveSupabaseConfigured()) {
    return { success: true, data: saveLocally(), usingLocalFallback: true };
  }

  try {
    const res = vehicle.id
      ? await supabase.from('company_vehicles').update(payload).eq('id', vehicle.id).select().single()
      : await supabase.from('company_vehicles').insert([payload]).select().single();

    if (res.error) {
      if (isMissingTableError(res.error)) {
        return { success: true, data: saveLocally(), usingLocalFallback: true };
      }
      console.error('Error saving company vehicle:', res.error.message);
      return { success: false };
    }
    return { success: true, data: res.data as CompanyVehicle, usingLocalFallback: false };
  } catch (err) {
    console.error('Failed to save company vehicle:', err);
    return { success: false };
  }
}

export async function deleteCompanyVehicle(id: string): Promise<boolean> {
  const local = readLocalList<CompanyVehicle>(VEHICLES_LS_KEY);
  writeLocalList(VEHICLES_LS_KEY, local.filter(v => v.id !== id));

  if (!isLiveSupabaseConfigured()) return true;
  const { error } = await supabase.from('company_vehicles').delete().eq('id', id);
  if (error && !isMissingTableError(error)) {
    console.error('Error deleting vehicle:', error.message);
    return false;
  }
  return true;
}

export async function renewVehicleExpiry(
  id: string,
  field: 'mulkiya_expiry' | 'insurance_expiry' | 'inspection_expiry',
  newExpiryDate: string,
  newNumber?: string,
  fileUrl?: string
): Promise<boolean> {
  const local = readLocalList<CompanyVehicle>(VEHICLES_LS_KEY);
  const idx = local.findIndex(v => v.id === id);
  if (idx >= 0) {
    local[idx][field] = newExpiryDate;
    if (field === 'mulkiya_expiry' && newNumber) local[idx].mulkiya_number = newNumber;
    if (field === 'insurance_expiry' && newNumber) local[idx].insurance_policy_number = newNumber;
    if (field === 'mulkiya_expiry' && fileUrl) local[idx].mulkiya_file_url = fileUrl;
    if (field === 'insurance_expiry' && fileUrl) local[idx].insurance_file_url = fileUrl;
    writeLocalList(VEHICLES_LS_KEY, local);
  }

  if (!isLiveSupabaseConfigured()) return true;

  const updatePayload: any = { [field]: newExpiryDate };
  if (field === 'mulkiya_expiry' && newNumber) updatePayload.mulkiya_number = newNumber;
  if (field === 'insurance_expiry' && newNumber) updatePayload.insurance_policy_number = newNumber;
  if (field === 'mulkiya_expiry' && fileUrl) updatePayload.mulkiya_file_url = fileUrl;
  if (field === 'insurance_expiry' && fileUrl) updatePayload.insurance_file_url = fileUrl;

  const { error } = await supabase.from('company_vehicles').update(updatePayload).eq('id', id);
  if (error && !isMissingTableError(error)) {
    console.error('Error renewing vehicle document:', error.message);
    return false;
  }
  return true;
}

export async function getCompanyDocuments(companyId?: string): Promise<{
  documents: CompanyDocument[];
  usingLocalFallback: boolean;
}> {
  if (!isLiveSupabaseConfigured()) {
    const local = readLocalList<CompanyDocument>(COMPANY_DOCS_LS_KEY);
    return {
      documents: companyId ? local.filter(d => d.company_id === companyId) : local,
      usingLocalFallback: true
    };
  }

  try {
    let query = supabase.from('company_documents').select('*').order('created_at', { ascending: false });
    if (companyId) query = query.eq('company_id', companyId);
    const { data, error } = await query;

    if (error) {
      if (isMissingTableError(error)) {
        const local = readLocalList<CompanyDocument>(COMPANY_DOCS_LS_KEY);
        return {
          documents: companyId ? local.filter(d => d.company_id === companyId) : local,
          usingLocalFallback: true
        };
      }
      console.error('Error fetching company_documents:', error.message);
      return { documents: [], usingLocalFallback: false };
    }

    const { companyMap } = await fetchReferenceMaps();
    const mapped: CompanyDocument[] = (data || []).map((row: any) => ({
      ...row,
      company_name: companyMap[row.company_id] || row.company_name || 'Company'
    }));
    return { documents: mapped, usingLocalFallback: false };
  } catch (err) {
    console.error('Failed to fetch company documents:', err);
    return { documents: [], usingLocalFallback: false };
  }
}

export async function upsertCompanyDocument(
  doc: Partial<CompanyDocument> & { company_id: string; document_name: string; document_type: string }
): Promise<{ success: boolean; data?: CompanyDocument; usingLocalFallback?: boolean }> {
  const payload: any = {
    company_id: doc.company_id,
    document_name: doc.document_name.trim(),
    document_type: doc.document_type.trim(),
    document_number: doc.document_number?.trim() || null,
    issue_date: doc.issue_date || null,
    expiry_date: doc.expiry_date || null,
    file_url: doc.file_url || null,
    notes: doc.notes?.trim() || null,
  };

  const saveLocally = (): CompanyDocument => {
    const list = readLocalList<CompanyDocument>(COMPANY_DOCS_LS_KEY);
    const id = doc.id || `cdoc-${Date.now()}`;
    const record: CompanyDocument = { ...payload, id, created_at: doc.created_at || new Date().toISOString() };
    const idx = list.findIndex(d => d.id === id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    writeLocalList(COMPANY_DOCS_LS_KEY, list);
    return record;
  };

  if (!isLiveSupabaseConfigured()) {
    return { success: true, data: saveLocally(), usingLocalFallback: true };
  }

  try {
    const res = doc.id
      ? await supabase.from('company_documents').update(payload).eq('id', doc.id).select().single()
      : await supabase.from('company_documents').insert([payload]).select().single();

    if (res.error) {
      if (isMissingTableError(res.error)) {
        return { success: true, data: saveLocally(), usingLocalFallback: true };
      }
      console.error('Error saving company document:', res.error.message);
      return { success: false };
    }
    return { success: true, data: res.data as CompanyDocument, usingLocalFallback: false };
  } catch (err) {
    console.error('Failed to save company document:', err);
    return { success: false };
  }
}

export async function deleteCompanyDocument(id: string): Promise<boolean> {
  const local = readLocalList<CompanyDocument>(COMPANY_DOCS_LS_KEY);
  writeLocalList(COMPANY_DOCS_LS_KEY, local.filter(d => d.id !== id));

  if (!isLiveSupabaseConfigured()) return true;
  const { error } = await supabase.from('company_documents').delete().eq('id', id);
  if (error && !isMissingTableError(error)) {
    console.error('Error deleting company document:', error.message);
    return false;
  }
  return true;
}

export async function renewCompanyDocumentInDb(
  id: string,
  newExpiryDate: string,
  newNumber?: string,
  fileUrl?: string
): Promise<boolean> {
  const local = readLocalList<CompanyDocument>(COMPANY_DOCS_LS_KEY);
  const idx = local.findIndex(d => d.id === id);
  if (idx >= 0) {
    local[idx].expiry_date = newExpiryDate;
    if (newNumber) local[idx].document_number = newNumber;
    if (fileUrl) local[idx].file_url = fileUrl;
    writeLocalList(COMPANY_DOCS_LS_KEY, local);
  }

  if (!isLiveSupabaseConfigured()) return true;
  const payload: any = { expiry_date: newExpiryDate };
  if (newNumber) payload.document_number = newNumber;
  if (fileUrl) payload.file_url = fileUrl;

  const { error } = await supabase.from('company_documents').update(payload).eq('id', id);
  if (error && !isMissingTableError(error)) {
    console.error('Error renewing company document:', error.message);
    return false;
  }
  return true;
}

/** Shared file-to-DataURL helper (max 2MB) for Mulkiya/Insurance/CR uploads. */
export function readFileAsDataUrl(file: File, maxMb = 2): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxMb * 1024 * 1024) {
      reject(new Error(`File exceeds ${maxMb}MB limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}
