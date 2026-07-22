import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsObject,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Page margin configuration for PDF output.
 *
 * Each side accepts a CSS length string (e.g. `'10mm'`, `'0.5in'`, `'72px'`).
 */
export class PDFMarginDto {
  /** Top margin. @example '20mm' */
  @IsOptional()
  @IsString()
  top?: string;

  /** Right margin. @example '15mm' */
  @IsOptional()
  @IsString()
  right?: string;

  /** Bottom margin. @example '20mm' */
  @IsOptional()
  @IsString()
  bottom?: string;

  /** Left margin. @example '15mm' */
  @IsOptional()
  @IsString()
  left?: string;
}

/**
 * Data Transfer Object for the `POST /pdf/generate` endpoint.
 *
 * Validates and describes the full set of options available for
 * HTML-to-PDF conversion, including layout, margins, headers/footers,
 * page ranges, and scaling.
 */
export class GeneratePdfDto {
  /**
   * Raw HTML content to render into a PDF.
   *
   * @example '<html><body><h1>Invoice #1234</h1></body></html>'
   */
  @IsNotEmpty({ message: 'html content must not be empty' })
  @IsString()
  html: string;

  /**
   * Suggested filename for the `Content-Disposition` response header.
   *
   * @default 'document.pdf'
   * @example 'invoice-1234.pdf'
   */
  @IsOptional()
  @IsString()
  filename?: string;

  /**
   * Paper size format.
   *
   * Supported values: `Letter`, `Legal`, `Tabloid`, `Ledger`, `A0`–`A6`.
   * Ignored when both `width` and `height` are provided.
   *
   * @default 'A4'
   * @example 'Letter'
   */
  @IsOptional()
  @IsString()
  format?: string;

  /**
   * Set to `true` for landscape orientation.
   *
   * @default false
   */
  @IsOptional()
  @IsBoolean()
  landscape?: boolean;

  /**
   * Page margins. Each side accepts a CSS length string.
   *
   * @default { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' }
   */
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PDFMarginDto)
  margin?: PDFMarginDto;

  /**
   * Whether to print CSS background colours and images.
   *
   * @default true
   */
  @IsOptional()
  @IsBoolean()
  printBackground?: boolean;

  // ──────────────────────── Header & Footer ──────────────────────────

  /**
   * HTML template for the page header.
   *
   * Puppeteer injects the following CSS classes that can be used:
   * - `date` — formatted print date
   * - `title` — document title
   * - `url` — document URL
   * - `pageNumber` — current page number
   * - `totalPages` — total number of pages
   *
   * @example '<div style="font-size:10px; text-align:center; width:100%;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'
   */
  @IsOptional()
  @IsString()
  headerTemplate?: string;

  /**
   * HTML template for the page footer.
   *
   * Supports the same CSS classes as `headerTemplate`.
   *
   * @example '<div style="font-size:8px; text-align:center; width:100%;">Confidential</div>'
   */
  @IsOptional()
  @IsString()
  footerTemplate?: string;

  /**
   * Whether to display the header and footer.
   *
   * Automatically set to `true` when `headerTemplate` or `footerTemplate`
   * is provided, unless explicitly set to `false`.
   *
   * @default false
   */
  @IsOptional()
  @IsBoolean()
  displayHeaderFooter?: boolean;

  // ──────────────────────── Scaling & Page Range ─────────────────────

  /**
   * Scale of the webpage rendering.
   *
   * @default 1
   * @minimum 0.1
   * @maximum 2
   * @example 0.75
   */
  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(2)
  scale?: number;

  /**
   * Paper ranges to print, e.g. `'1-5, 8, 11-13'`.
   * An empty string means all pages.
   *
   * @default '' (all pages)
   * @example '1-3, 5'
   */
  @IsOptional()
  @IsString()
  pageRanges?: string;

  // ────────────────────── Custom Page Dimensions ─────────────────────

  /**
   * Custom page width as a CSS length string. Overrides `format`.
   *
   * @example '210mm'
   */
  @IsOptional()
  @IsString()
  width?: string;

  /**
   * Custom page height as a CSS length string. Overrides `format`.
   *
   * @example '297mm'
   */
  @IsOptional()
  @IsString()
  height?: string;
}
