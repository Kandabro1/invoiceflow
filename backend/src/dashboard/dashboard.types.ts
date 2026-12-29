export interface OverdueInvoice {
  id: number;
  number: string;
  clientName: string;
  dueDate: string;
  balance: string;
}

export interface DashboardResponse {
  revenueHtMonth: string;
  collectedMonth: string;
  outstandingTotal: string;
  overdueTotal: string;
  overdueCount: number;
  overdueInvoices: OverdueInvoice[];
}
