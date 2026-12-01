import {
  Equals,
  IsEmail,
  IsIn,
  IsString,
  IsOptional,
  IsDateString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class ProfileDto {
  @IsString()
  fullName: string;

  @IsString()
  phone: string;

  @IsString()
  idCardNumber: string;

  // Kept for request compatibility. Avatars are set only by POST /upload/avatars.
  @IsOptional()
  @Equals(null, { message: 'avatarUrl must be uploaded by the account owner' })
  avatarUrl?: null;

  @IsOptional()
  @Equals(null, {
    message: 'avatarPublicId must be uploaded by the account owner',
  })
  avatarPublicId?: null;

  @IsOptional()
  @IsDateString()
  birthDate?: string;
}

export class CreateUserByAdminDto {
  @IsEmail()
  email: string;

  @IsIn(['admin', 'tenant'])
  role: 'admin' | 'tenant';

  @ValidateNested()
  @Type(() => ProfileDto)
  profile: ProfileDto;
}
