import {
  Controller,
  Get,
  Post,
  Body,
  Res,
  StreamableFile,
  Header,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service';
import { GeneratePdfDto } from './dto/generate-pdf.dto';
import {
  GenerateScreenshotDto,
  ScreenshotFormat,
} from './dto/generate-screenshot.dto';

/**
 * Root application controller.
 *
 * Exposes:
 * - `GET  /health`              — JSON health check
 * - `POST /pdf/generate`        — HTML → PDF conversion
 * - `POST /screenshot/generate` — HTML → screenshot conversion
 *
 * All routes are prefixed with the global API prefix set in `main.ts`
 * (e.g. `/api/v1`).
 *
 * @class AppController
 */
@Controller()
export class AppController {
  /**
   * Creates an instance of AppController.
   *
   * @param {AppService} appService - The injected application service handling
   *   PDF/screenshot generation and health information.
   */
  constructor(private readonly appService: AppService) {}

  // ─────────────────────────── Health Check ───────────────────────────────

  /**
   * Health-check endpoint returning detailed service status.
   *
   * Returns a JSON object with uptime, Chrome connection status,
   * memory usage, and timestamp. Designed for load-balancer probes,
   * monitoring dashboards, and ops tooling.
   *
   * @route   GET /health
   * @returns {Record<string, unknown>} Service health information.
   *
   * @example
   * // Request
   * // GET /api/v1/health
   *
   * // Response — 200 OK
   * // {
   * //   "status": "ok",
   * //   "uptime": 3600,
   * //   "chrome": { "connected": true },
   * //   "memory": { "rss": "85.2 MB", "heapUsed": "42.1 MB", "heapTotal": "65.0 MB" },
   * //   "timestamp": "2026-07-22T19:00:00.000Z"
   * // }
   */
  @Get('health')
  getHealth(): Record<string, unknown> {
    return this.appService.getHealthInfo();
  }

  // ──────────────────────────── PDF Generation ───────────────────────────

  /**
   * Generate a PDF document from raw HTML content.
   *
   * Accepts an HTML string and optional formatting options in the request body,
   * renders it in a headless Chromium browser via Puppeteer, and streams the
   * resulting PDF back to the client.
   *
   * @route   POST /pdf/generate
   *
   * @param {GeneratePdfDto} dto - The validated request body containing:
   *   - **html** (`string`, required) — Raw HTML content to render.
   *   - **filename** (`string`, optional) — Suggested download filename.
   *     Defaults to `"document.pdf"`.
   *   - **format** (`string`, optional) — Paper size (e.g. `"A4"`, `"Letter"`,
   *     `"Legal"`). Defaults to `"A4"`. Ignored when both `width` and `height`
   *     are provided.
   *   - **landscape** (`boolean`, optional) — `true` for landscape orientation.
   *     Defaults to `false`.
   *   - **printBackground** (`boolean`, optional) — Whether to print CSS
   *     background colours and images. Defaults to `true`.
   *   - **margin** (`PDFMarginDto`, optional) — Page margins with `top`,
   *     `right`, `bottom`, `left` as CSS length strings (e.g. `"10mm"`,
   *     `"0.5in"`). Defaults to `10mm` on all sides.
   *   - **headerTemplate** (`string`, optional) — HTML template for page headers.
   *   - **footerTemplate** (`string`, optional) — HTML template for page footers.
   *   - **displayHeaderFooter** (`boolean`, optional) — Auto-enabled when a
   *     template is provided.
   *   - **scale** (`number`, optional) — Page scale factor (0.1–2.0). Defaults to `1`.
   *   - **pageRanges** (`string`, optional) — Pages to print (e.g. `"1-3, 5"`).
   *   - **width** / **height** (`string`, optional) — Custom page dimensions.
   *
   * @param {Response} res - The Express response object (passthrough mode).
   *   Used to set `Content-Type`, `Content-Disposition`, and `Content-Length`
   *   headers before the stream is sent.
   *
   * @returns {Promise<StreamableFile>} A streamable file wrapping the generated
   *   PDF buffer. NestJS pipes this directly to the HTTP response.
   *
   * @throws {BadRequestException} If the `html` field is missing or empty
   *   (enforced by class-validator via the global `ValidationPipe`).
   * @throws {InternalServerErrorException} If Chrome fails to launch or the
   *   HTML cannot be rendered to PDF.
   *
   * @example
   * // Minimal request
   * // POST /api/v1/pdf/generate
   * // Content-Type: application/json
   * //
   * // { "html": "<h1>Hello World</h1>" }
   *
   * @example
   * // Full-options request
   * // POST /api/v1/pdf/generate
   * // Content-Type: application/json
   * //
   * // {
   * //   "html": "<html><body><h1>Invoice</h1></body></html>",
   * //   "filename": "invoice.pdf",
   * //   "format": "Letter",
   * //   "landscape": false,
   * //   "printBackground": true,
   * //   "margin": { "top": "20mm", "right": "15mm", "bottom": "20mm", "left": "15mm" },
   * //   "headerTemplate": "<div style='font-size:10px;width:100%;text-align:center;'><span class='pageNumber'></span>/<span class='totalPages'></span></div>",
   * //   "footerTemplate": "<div style='font-size:8px;width:100%;text-align:center;'>Confidential</div>",
   * //   "scale": 0.9,
   * //   "pageRanges": "1-3"
   * // }
   */
  @Post('pdf/generate')
  @Header('Content-Type', 'application/pdf')
  async generatePdf(
    @Body() dto: GeneratePdfDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const pdfBuffer = await this.appService.generatePdfFromHtml(dto);
    const filename = dto.filename || 'document.pdf';

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length': pdfBuffer.length.toString(),
    });

    return new StreamableFile(pdfBuffer);
  }

  // ────────────────────────── Screenshot Generation ──────────────────────

  /**
   * Generate a screenshot image from raw HTML content.
   *
   * Renders the provided HTML in a headless browser and captures a screenshot
   * in the requested format (PNG, JPEG, or WebP).
   *
   * @route   POST /screenshot/generate
   *
   * @param {GenerateScreenshotDto} dto - The validated request body containing:
   *   - **html** (`string`, required) — Raw HTML content to render.
   *   - **filename** (`string`, optional) — Suggested download filename.
   *     Defaults to `"screenshot.png"`.
   *   - **width** (`number`, optional) — Viewport width in pixels. Defaults to `1280`.
   *   - **height** (`number`, optional) — Viewport height in pixels. Defaults to `720`.
   *   - **type** (`'png' | 'jpeg' | 'webp'`, optional) — Output format.
   *     Defaults to `'png'`.
   *   - **quality** (`number`, optional) — Image quality (1–100). Only for
   *     JPEG/WebP. Defaults to `80`.
   *   - **fullPage** (`boolean`, optional) — Capture the full scrollable page.
   *     Defaults to `false`.
   *
   * @param {Response} res - The Express response object (passthrough mode).
   *
   * @returns {Promise<StreamableFile>} A streamable file wrapping the screenshot buffer.
   *
   * @throws {BadRequestException} If the `html` field is missing or empty.
   * @throws {InternalServerErrorException} If Chrome fails or rendering times out.
   *
   * @example
   * // PNG screenshot
   * // POST /api/v1/screenshot/generate
   * // Content-Type: application/json
   * //
   * // { "html": "<h1>Hello World</h1>", "width": 1920, "height": 1080 }
   *
   * @example
   * // JPEG full-page screenshot
   * // POST /api/v1/screenshot/generate
   * // Content-Type: application/json
   * //
   * // {
   * //   "html": "<html><body style='height:3000px'>Tall page</body></html>",
   * //   "type": "jpeg",
   * //   "quality": 90,
   * //   "fullPage": true,
   * //   "filename": "full-page.jpg"
   * // }
   */
  @Post('screenshot/generate')
  async generateScreenshot(
    @Body() dto: GenerateScreenshotDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const imageBuffer = await this.appService.generateScreenshotFromHtml(dto);

    const format = dto.type ?? ScreenshotFormat.PNG;
    const mimeType = `image/${format}`;
    const extension = format === ScreenshotFormat.JPEG ? 'jpg' : format;
    const filename = dto.filename || `screenshot.${extension}`;

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length': imageBuffer.length.toString(),
    });

    return new StreamableFile(imageBuffer);
  }
}
