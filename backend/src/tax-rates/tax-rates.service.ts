import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TaxRate } from '../database/entities/tax-rate.entity';
import { TaxRateResponse, toTaxRateResponse } from './dto/tax-rate.dto';

@Injectable()
export class TaxRatesService {
  constructor(
    @InjectRepository(TaxRate)
    private readonly taxRates: Repository<TaxRate>,
  ) {}

  async findAll(): Promise<TaxRateResponse[]> {
    const rates = await this.taxRates
      .createQueryBuilder('t')
      .orderBy('t.id', 'ASC')
      .getMany();

    return rates.map(toTaxRateResponse);
  }
}
