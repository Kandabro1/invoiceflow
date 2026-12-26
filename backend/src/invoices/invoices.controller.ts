import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import {
  CreateInvoiceDto,
  LineInputDto,
  QueryInvoicesDto,
  UpdateInvoiceDto,
  UpdateLineDto,
} from './dto/invoice.dto';
import type { InvoiceResponse } from './invoice.mapper';
import { InvoicesService } from './invoices.service';
import type { InvoicePage, SendResult } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryInvoicesDto,
  ): Promise<InvoicePage> {
    return this.invoices.lister(user.id, query);
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInvoiceDto,
  ): Promise<InvoiceResponse> {
    return this.invoices.creer(user.id, dto);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InvoiceResponse> {
    return this.invoices.detail(user.id, id);
  }

  @Get(':id/pdf')
  async pdf(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<StreamableFile> {
    const file = await this.invoices.genererPdf(user.id, id);
    return new StreamableFile(file.content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
  ): Promise<InvoiceResponse> {
    return this.invoices.modifier(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.invoices.supprimer(user.id, id);
  }

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  async send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<SendResult> {
    return this.invoices.envoyerFacture(user.id, id);
  }

  @Post(':id/lines')
  async addLine(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LineInputDto,
  ): Promise<InvoiceResponse> {
    return this.invoices.enregistrerLigne(user.id, id, dto);
  }

  @Patch(':id/lines/:lineId')
  async updateLine(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('lineId', ParseIntPipe) lineId: number,
    @Body() dto: UpdateLineDto,
  ): Promise<InvoiceResponse> {
    return this.invoices.enregistrerLigne(user.id, id, dto, lineId);
  }

  @Delete(':id/lines/:lineId')
  async removeLine(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('lineId', ParseIntPipe) lineId: number,
  ): Promise<InvoiceResponse> {
    return this.invoices.supprimerLigne(user.id, id, lineId);
  }
}
