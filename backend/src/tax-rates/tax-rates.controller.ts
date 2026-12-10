import { Controller, Get } from '@nestjs/common';
import { TaxRateResponse } from './dto/tax-rate.dto';
import { TaxRatesService } from './tax-rates.service';

@Controller('tax-rates')
export class TaxRatesController {
  constructor(private readonly taxRates: TaxRatesService) {}

  @Get()
  async findAll(): Promise<TaxRateResponse[]> {
    return this.taxRates.findAll();
  }
}
