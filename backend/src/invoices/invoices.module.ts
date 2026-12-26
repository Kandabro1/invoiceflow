import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule } from '../clients/clients.module';
import { Invoice } from '../database/entities/invoice.entity';
import { TaxRatesModule } from '../tax-rates/tax-rates.module';
import { InvoiceCalculatorService } from './invoice-calculator.service';
import { InvoiceNumberingService } from './invoice-numbering.service';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import {
  InvoicePdfPort,
  MailPort,
  UnavailableMail,
  UnavailablePdf,
} from './ports/document-ports';

@Module({
  imports: [TypeOrmModule.forFeature([Invoice]), ClientsModule, TaxRatesModule],
  controllers: [InvoicesController],
  providers: [
    InvoicesService,
    InvoiceCalculatorService,
    InvoiceNumberingService,
    // PROVISOIRE (D3)
    { provide: InvoicePdfPort, useClass: UnavailablePdf },
    { provide: MailPort, useClass: UnavailableMail },
  ],
  exports: [InvoicesService, InvoiceCalculatorService, MailPort],
})
export class InvoicesModule {}
