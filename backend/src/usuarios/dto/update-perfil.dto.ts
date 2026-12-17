import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, Min, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';
import { CategoriaCac } from '@prisma/client';

export class UpdatePerfilDto {
  @IsOptional()
  @IsString()
  nome?: string;

  @IsOptional()
  @IsString()
  crNumero?: string;

  @IsOptional()
  @IsDateString()
  crValidade?: string;

  @IsOptional()
  @IsEnum(CategoriaCac)
  categoriaCac?: CategoriaCac;

  @IsOptional()
  @IsString()
  fotoUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  metaHabitualidade?: number | null;

  /** AAAA-MM-DD; null apaga. */
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @IsDateString()
  dataNascimento?: string | null;

  @IsOptional() @IsBoolean() receberMarketing?: boolean;
  @IsOptional() @IsBoolean() alertasEmail?: boolean;
}
