import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsEnum,
  Min,
  Max,
} from 'class-validator';

/**
 * Supported screenshot output formats.
 */
export enum ScreenshotFormat {
  PNG = 'png',
  JPEG = 'jpeg',
  WEBP = 'webp',
}

/**
 * Data Transfer Object for the `POST /screenshot/generate` endpoint.
 *
 * Validates and describes the request body for HTML-to-screenshot conversion.
 */
export class GenerateScreenshotDto {
  /**
   * Raw HTML content to render into a screenshot.
   *
   * @example '<h1>Hello World</h1>'
   */
  @IsNotEmpty({ message: 'html content must not be empty' })
  @IsString()
  html: string;

  /**
   * Suggested filename for the `Content-Disposition` header.
   *
   * @default 'screenshot.png'
   * @example 'dashboard-capture.png'
   */
  @IsOptional()
  @IsString()
  filename?: string;

  /**
   * Viewport width in pixels.
   *
   * @default 1280
   * @example 1920
   */
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(7680)
  width?: number;

  /**
   * Viewport height in pixels.
   *
   * @default 720
   * @example 1080
   */
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(4320)
  height?: number;

  /**
   * Output image format.
   *
   * @default 'png'
   */
  @IsOptional()
  @IsEnum(ScreenshotFormat, {
    message: `type must be one of: ${Object.values(ScreenshotFormat).join(', ')}`,
  })
  type?: ScreenshotFormat;

  /**
   * Image quality (1–100). Only applicable for `jpeg` and `webp` formats.
   * Ignored for `png`.
   *
   * @default 80
   */
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  quality?: number;

  /**
   * Whether to capture the full scrollable page instead of just the viewport.
   *
   * @default false
   */
  @IsOptional()
  @IsBoolean()
  fullPage?: boolean;
}
