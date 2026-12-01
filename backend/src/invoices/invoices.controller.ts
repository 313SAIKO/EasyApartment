import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Req,
  UseInterceptors,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { InvoicesService } from './invoices.service';
import { IMAGE_UPLOAD_LIMITS } from '../upload/upload.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { ConfirmInvoiceDto } from './dto/confirm-invoice.dto';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import type { JwtPayload } from '../auth/types/jwt-payload.type';

type AuthenticatedRequest = Request & { user: JwtPayload };

@Controller('invoices')
@UseGuards(AccessTokenGuard, RolesGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  // Admin: create monthly invoice
  @Post()
  @Roles('admin')
  async create(@Body() createInvoiceDto: CreateInvoiceDto) {
    return this.invoicesService.create(createInvoiceDto);
  }

  // Tenant: upload payment slip
  @Patch(':id/pay')
  @Roles('tenant')
  @UseInterceptors(FileInterceptor('file', { limits: IMAGE_UPLOAD_LIMITS }))
  async pay(
    @Param('id') invoiceId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PayInvoiceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invoicesService.pay(invoiceId, req.user.sub, file, dto.paidAt);
  }

  // Admin: confirm or reject payment
  @Patch(':id/confirm')
  @Roles('admin')
  async confirm(
    @Param('id') invoiceId: string,
    @Body() dto: ConfirmInvoiceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invoicesService.confirm(
      invoiceId,
      req.user.sub,
      dto.status,
      dto.expectedSlipId,
    );
  }

  @Roles('tenant')
  @Get('my')
  getMyInvoices(@Req() req: AuthenticatedRequest) {
    return this.invoicesService.getInvoicesByTenant(req.user.sub);
  }

  @Get(':id')
  @Roles('admin', 'tenant')
  async findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.invoicesService.findOne(id, req.user);
  }

  @Get(':id/review-history')
  @Roles('admin')
  reviewHistory(@Param('id') id: string) {
    return this.invoicesService.reviewHistory(id);
  }

  // Admin: list all invoices
  @Get()
  @Roles('admin')
  async findAll() {
    return this.invoicesService.findAll();
  }

  // Admin: delete invoice
  @Patch(':id/delete')
  @Roles('admin')
  async remove(@Param('id') invoiceId: string) {
    return this.invoicesService.remove(invoiceId);
  }
}
