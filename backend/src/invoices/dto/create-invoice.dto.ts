import {
  Max,
  IsNotEmpty,
  IsString,
  IsNumber,
  ValidateNested,
  IsUUID,
  Min,
  Matches,
  IsDefined,
} from 'class-validator';
import { Type } from 'class-transformer';
import { METER_MAX, MONEY_MAX } from '../../database/limits';

class MeterCurrentDto {
  @IsNumber()
  @Min(0)
  @Max(METER_MAX)
  current: number;
}

class MetersDto {
  @ValidateNested()
  @IsDefined()
  @Type(() => MeterCurrentDto)
  water: MeterCurrentDto;

  @ValidateNested()
  @IsDefined()
  @Type(() => MeterCurrentDto)
  electric: MeterCurrentDto;
}

class AmountsDto {
  @IsNumber()
  @Min(0)
  @Max(MONEY_MAX)
  rent: number;

  @IsNumber()
  @Min(0)
  @Max(MONEY_MAX)
  serviceFee: number;
}

export class CreateInvoiceDto {
  @IsNotEmpty()
  @IsUUID()
  contractId: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  billingPeriod: string;

  @ValidateNested()
  @IsDefined()
  @Type(() => MetersDto)
  meters: MetersDto;

  @ValidateNested()
  @IsDefined()
  @Type(() => AmountsDto)
  amounts: AmountsDto;
}
