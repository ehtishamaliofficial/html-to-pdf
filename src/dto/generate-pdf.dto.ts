import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class PDFMarginDto {
  @IsOptional()
  @IsString()
  top?: string;

  @IsOptional()
  @IsString()
  right?: string;

  @IsOptional()
  @IsString()
  bottom?: string;

  @IsOptional()
  @IsString()
  left?: string;
}

export class GeneratePdfDto {
  @IsNotEmpty({ message: 'html content must not be empty' })
  @IsString()
  html: string;

  @IsOptional()
  @IsString()
  filename?: string;

  @IsOptional()
  @IsString()
  format?: string; // e.g., 'A4', 'Letter', 'Legal'

  @IsOptional()
  @IsBoolean()
  landscape?: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PDFMarginDto)
  margin?: PDFMarginDto;

  @IsOptional()
  @IsBoolean()
  printBackground?: boolean;
}
