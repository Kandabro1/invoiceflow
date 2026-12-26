import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule } from '../clients/clients.module';
import { Proforma } from '../database/entities/proforma.entity';
import { InvoicesModule } from '../invoices/invoices.module';
import { TaxRatesModule } from '../tax-rates/tax-rates.module';
import { ProformasController } from './proformas.controller';
import { ProformasService } from './proformas.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Proforma]),
    ClientsModule,
    TaxRatesModule,
    InvoicesModule,
  ],
  controllers: [ProformasController],
  providers: [ProformasService],
})
export class ProformasModule {}
