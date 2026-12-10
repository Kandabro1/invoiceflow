export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  statusCode: number;
  code: string;
  message: string;
  details?: ApiErrorDetail[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface User {
  id: number;
  email: string;
  companyName: string;
  legalForm: string | null;
  niu: string | null;
  rccm: string | null;
  vatRegime: string | null;
  defaultCurrency: "XAF";
  address: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
}

export interface UpdateUserInput {
  companyName?: string;
  legalForm?: string | null;
  niu?: string | null;
  rccm?: string | null;
  vatRegime?: string | null;
  defaultCurrency?: "XAF";
  address?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  companyName: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface RefreshResponse {
  accessToken: string;
}

export type ClientType = "PARTICULIER" | "ENTREPRISE";

export interface Client {
  id: number;
  type: ClientType;
  name: string;
  email: string | null;
  niu: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  isArchived: boolean;
}

export interface TaxRate {
  id: number;
  code: string;
  rate: string;
  isExempt: boolean;
}

export interface LineInput {
  description: string;
  quantity: string;
  unitPriceHt: string;
  taxRateId: number;
}

export interface Line {
  id: number;
  position: number;
  description: string;
  quantity: string;
  unitPriceHt: string;
  taxRateId: number;
  appliedRate: string;
  totalHt: string;
  totalVat: string;
  totalTtc: string;
}

export interface PartySnapshot {
  name: string;
  legalForm: string | null;
  niu: string | null;
  rccm: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  email: string | null;
  phone: string | null;
}

export type InvoiceStatus = "BROUILLON" | "ENVOYEE";
export type ProformaStatus = "BROUILLON" | "ENVOYEE" | "ACCEPTEE" | "REFUSEE";
export type PaymentStatus = "NON_PAYEE" | "PARTIELLEMENT_PAYEE" | "PAYEE";

export interface InvoicePaymentSummary {
  paidAmount: string;
  balance: string;
  status: PaymentStatus;
  isOverdue: boolean;
}

export interface Invoice {
  id: number;
  number: string | null;
  status: InvoiceStatus;
  client: Client | PartySnapshot;
  issuer: PartySnapshot | null;
  proformaId: number | null;
  currency: string;
  issueDate: string | null;
  dueDate: string;
  sentAt: string | null;
  notes: string | null;
  totalHt: string;
  totalVat: string;
  totalTtc: string;
  lines: Line[];
  payment: InvoicePaymentSummary | null;
}

export interface Proforma {
  id: number;
  reference: string;
  status: ProformaStatus;
  client: Client | PartySnapshot;
  currency: string;
  issueDate: string;
  validUntil: string;
  notes: string | null;
  totalHt: string;
  totalVat: string;
  totalTtc: string;
  lines: Line[];
  invoiceId: number | null;
}

export type PaymentMethod =
  "VIREMENT" | "ESPECES" | "MOBILE_MONEY" | "CHEQUE" | "AUTRE";

export interface PaymentAllocation {
  invoiceId: number;
  invoiceNumber: string;
  amount: string;
}

export interface Payment {
  id: number;
  clientId: number;
  paymentDate: string;
  amount: string;
  method: PaymentMethod;
  allocations: PaymentAllocation[];
}

export interface OverdueInvoiceSummary {
  id: number;
  number: string;
  clientName: string;
  dueDate: string;
  balance: string;
}

export interface Dashboard {
  revenueHtMonth: string;
  collectedMonth: string;
  outstandingTotal: string;
  overdueTotal: string;
  overdueCount: number;
  overdueInvoices: OverdueInvoiceSummary[];
}
