import { TaxRate } from '../../database/entities/tax-rate.entity';

export interface TaxRateResponse {
  id: number;
  code: string;
  rate: string;
  isExempt: boolean;
}

export function toTaxRateResponse(entity: TaxRate): TaxRateResponse {
  return {
    id: entity.id,
    code: entity.code,
    rate: entity.rate, // Déjà une string "19.25" depuis la BDD
    isExempt: entity.isExempt,
  };
}
