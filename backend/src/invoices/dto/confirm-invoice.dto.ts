import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ConfirmInvoiceDto {
  @IsIn(['paid', 'rejected'])
  status: 'paid' | 'rejected';

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  expectedSlipId?: string;
}
