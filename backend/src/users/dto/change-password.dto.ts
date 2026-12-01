import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MaxLength(256)
  oldPassword: string;

  @IsString()
  @MinLength(8, { message: 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร' })
  @MaxLength(256)
  newPassword: string;

  @IsString()
  @MaxLength(256)
  confirmNewpassword: string;
}
