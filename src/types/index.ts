export type Role = 'HR' | 'CEO' | 'Accountant' | 'Employee';
export type Nationality = 'OMAN' | 'Omani' | 'Expat' | (string & {});
export type UserStatus = 'Active' | 'Inactive';
export type AttendanceStatus = 'Present' | 'Late' | 'On-Time' | 'Overtime' | 'Absent';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';
export type LeaveType = 
  | 'Yearly' 
  | 'Sick' 
  | 'Maternity' 
  | 'Paternity' 
  | 'Marriage' 
  | 'Bereavement_Immediate' 
  | 'Bereavement_Extended' 
  | 'Bereavement_Spouse'
  | 'Mourning_Muslim' 
  | 'Mourning_NonMuslim' 
  | 'Hajj' 
  | 'Exam' 
  | 'Unpaid';

export type CompanyName = string;
export type AuthPolicy = 'email' | 'phone' | 'both';
export type CompanyType = 'standard' | 'sanad';
export type ShiftType = 'morning' | 'evening';

export interface DayShiftTiming {
  start?: string; // HH:mm
  end?: string;   // HH:mm
  is_off?: boolean;
}

export interface NationalitySchedule {
  sun_wed?: DayShiftTiming;
  thu?: DayShiftTiming;
  fri?: DayShiftTiming;
  sat?: DayShiftTiming;
}

export interface CompanyShiftSchedule {
  enabled?: boolean;
  expat?: NationalitySchedule;
  omani?: NationalitySchedule;
}

export interface Company {
  id: string;
  name: CompanyName;
  created_at: string;
  auth_policy: AuthPolicy;
  company_type?: CompanyType;
  omani_shift_start: string;
  omani_shift_end: string;
  expat_shift_start: string;
  expat_shift_end: string;
  shift_schedule?: CompanyShiftSchedule;
  shiftSchedule?: CompanyShiftSchedule;
  logo_url?: string;
  location?: string;
}

export interface LeaveBalances {
  yearly: number;
  sick: number;
  sickUsed?: number;
  pregnancy: number; // maternity balance
}

export interface User {
  id: string; // matches auth.users.id
  name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  role: Role;
  company_id: string;
  company?: string;
  nationality: Nationality;
  gender: 'Male' | 'Female';
  religion?: 'Muslim' | 'Non-Muslim';
  status: UserStatus;
  leave_balances: LeaveBalances;
  
  pin?: string;
  job_title?: string;
  department?: string;
  date_of_birth?: string; // YYYY-MM-DD
  join_date: string; // YYYY-MM-DD
  supervisor_name?: string;
  base_salary: number;
  allowances: number;
  qualifications: Array<{ degree: string; school: string; year: string }>;
  experience: Array<{ company: string; role: string; period: string }>;
  family_members: Array<{ name: string; relation: string; dob: string }>;
  emergency_contacts: Array<{ name: string; relation: string; phone: string }>;
  promotions: Array<{ date: string; from: string; to: string }>;
  disciplinary: Array<{ date: string; violation: string; action: string }>;
  bonuses: Array<{ date: string; amount: number; reason: string }>;
  transfers: Array<{ date: string; from_dept: string; to_dept: string }>;
  housing_status?: 'Lives with Family' | 'Company Accommodation' | 'Private Rental';
  accommodation_details?: {
    building_name?: string;
    building_address?: string;
    room_number?: string;
    occupancy_count?: number;
  };
  bank_name?: string;
  account_number?: string;
  iban?: string;
  swift_code?: string;
  branch_name?: string;
  documents: Array<{ id: string; name: string; type: string; expiryDate?: string; number?: string; visaType?: 'Work Visa' | 'Visit Visa'; attachedFile?: string }>;
  allow_remote_checkout?: boolean;
}

export interface AttendanceLog {
  id: string;
  user_id: string;
  company_id: string;
  date: string; // YYYY-MM-DD
  clock_in_time: string | null;
  clock_out_time: string | null;
  break_start_time: string | null;
  break_end_time: string | null;
  exceptions: any[];
  ip_address: string | null;
  status: AttendanceStatus;
  shift_type?: ShiftType;
}

export type DayPortion = 'full' | 'first_half' | 'second_half';

export interface LeaveRequest {
  id: string;
  user_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  duration_days?: number;
  day_portion?: DayPortion;
  status: LeaveStatus;
  document_url?: string;
}

export type VehicleStatus = 'Active' | 'In Maintenance' | 'Inactive';

export interface CompanyVehicle {
  id: string;
  company_id: string;
  company_name?: string;
  plate_number: string;
  plate_code?: string;
  make_model: string;
  year?: number;
  color?: string;
  chassis_number?: string;
  assigned_employee_id?: string | null;
  assigned_employee_name?: string;
  mulkiya_number?: string;
  mulkiya_expiry?: string; // YYYY-MM-DD
  insurance_provider?: string;
  insurance_policy_number?: string;
  insurance_type?: string;
  insurance_expiry?: string; // YYYY-MM-DD
  inspection_expiry?: string; // YYYY-MM-DD
  next_service_date?: string; // YYYY-MM-DD
  mileage?: number;
  fuel_card_number?: string;
  mulkiya_file_url?: string;
  insurance_file_url?: string;
  status: VehicleStatus;
  notes?: string;
  created_at?: string;
}

export interface CompanyDocument {
  id: string;
  company_id: string;
  company_name?: string;
  document_name: string;
  document_type: string;
  document_number?: string;
  issue_date?: string;
  expiry_date?: string;
  file_url?: string;
  notes?: string;
  created_at?: string;
}
