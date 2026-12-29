import type { Payment } from '../database/entities/payment.entity';
import type { PaymentMethod } from '../database/types/enums';

export interface AllocationResponse {
  invoiceId: number;
  invoiceNumber: string | null;
  amount: string;
}

export interface PaymentResponse {
  id: number;
  clientId: number;
  paymentDate: string;
  amount: string;
  method: PaymentMethod;
  allocations: AllocationResponse[];
}

/** L'entité doit être chargée avec `allocations.invoice`. */
export function toPaymentResponse(payment: Payment): PaymentResponse {
  return {
    id: payment.id,
    clientId: payment.clientId,
    paymentDate: payment.paymentDate,
    amount: payment.amount,
    method: payment.method,
    allocations: [...payment.allocations]
      .sort((a, b) => a.invoiceId - b.invoiceId)
      .map((allocation) => ({
        invoiceId: allocation.invoiceId,
        invoiceNumber: allocation.invoice.number,
        amount: allocation.amount,
      })),
  };
}
