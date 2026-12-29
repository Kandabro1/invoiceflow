import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule } from '../clients/clients.module';
import { Invoice } from '../database/entities/invoice.entity';
import { MailModule } from '../mail/mail.module';
import { MailService } from '../mail/mail.service';
import { PdfModule } from '../pdf/pdf.module';
import { PdfService } from '../pdf/pdf.service';
import { TaxRatesModule } from '../tax-rates/tax-rates.module';
import { InvoiceCalculatorService } from './invoice-calculator.service';
import { InvoiceNumberingService } from './invoice-numbering.service';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { InvoicePdfPort, MailPort } from './ports/document-ports';

@Module({
  imports: [
    TypeOrmModule.forFeature([Invoice]),
    ClientsModule,
    TaxRatesModule,
    PdfModule,
    MailModule,
  ],
  controllers: [InvoicesController],
  providers: [
    InvoicesService,
    InvoiceCalculatorService,
    InvoiceNumberingService,
    { provide: InvoicePdfPort, useExisting: PdfService },
    { provide: MailPort, useExisting: MailService },
  ],
  exports: [InvoicesService, InvoiceCalculatorService, MailPort],
})
export class InvoicesModule {}
