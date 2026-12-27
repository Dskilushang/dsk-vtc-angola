import { Transform } from 'class-transformer';
import { IsIn, IsString, IsUUID, Matches } from 'class-validator';

// Retire les espaces : « +244 912 345 678 » devient « +244912345678 ».
const stripSpaces = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s+/g, '') : value;

export class OtpRequestDto {
  @IsUUID()
  tenantId!: string;

  @Transform(stripSpaces)
  @Matches(/^\+2449[0-9]{8}$/, { message: 'Numéro angolais invalide (format +244 9XX XXX XXX).' })
  phone!: string;

  // Le passager et le chauffeur ont chacun leur application ; les autres rôles
  // ne se connectent pas par ce canal.
  @IsIn(['PASSENGER', 'DRIVER'])
  role!: 'PASSENGER' | 'DRIVER';
}

export class OtpVerifyDto extends OtpRequestDto {
  @Matches(/^\d{6}$/, { message: 'Le code doit comporter 6 chiffres.' })
  code!: string;
}

export class RefreshDto {
  @IsString()
  refreshToken!: string;
}
