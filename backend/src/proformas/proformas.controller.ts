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
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { ProformaStatus } from '../database/types/enums';
import type { InvoiceResponse } from '../invoices/invoice.mapper';
import {
  CreateProformaDto,
  QueryProformasDto,
  UpdateProformaDto,
} from './dto/proforma.dto';
import type { ProformaResponse } from './proforma.mapper';
import { ProformasService } from './proformas.service';
import type { ProformaPage, ProformaSendResult } from './proformas.service';

@Controller('proformas')
export class ProformasController {
  constructor(private readonly proformas: ProformasService) {}

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryProformasDto,
  ): Promise<ProformaPage> {
    return this.proformas.lister(user.id, query);
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProformaDto,
  ): Promise<ProformaResponse> {
    return this.proformas.creer(user.id, dto);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProformaResponse> {
    return this.proformas.detail(user.id, id);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProformaDto,
  ): Promise<ProformaResponse> {
    return this.proformas.modifier(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.proformas.supprimer(user.id, id);
  }

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  async send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProformaSendResult> {
    return this.proformas.envoyer(user.id, id);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  async accept(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProformaResponse> {
    return this.proformas.repondre(user.id, id, ProformaStatus.ACCEPTEE);
  }

  @Post(':id/refuse')
  @HttpCode(HttpStatus.OK)
  async refuse(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProformaResponse> {
    return this.proformas.repondre(user.id, id, ProformaStatus.REFUSEE);
  }

  @Post(':id/convert')
  async convert(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InvoiceResponse> {
    return this.proformas.convertir(user.id, id);
  }
}
