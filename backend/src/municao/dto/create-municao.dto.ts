import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsPositive, IsString, Min } from 'class-validator';

export class CreateMunicaoDto {
  @IsString()
  calibre: string;

  @IsIn(['COMPRA', 'USO'])
  tipoMovimento: 'COMPRA' | 'USO';

  @IsInt()
  @IsPositive()
  quantidade: number;

  @IsString()
  armaId: string;

  @IsOptional()
  @IsString()
  lote?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  valor?: number;

  @IsDateString()
  data: string;

  @IsOptional()
  @IsString()
  observacoes?: string;
}
