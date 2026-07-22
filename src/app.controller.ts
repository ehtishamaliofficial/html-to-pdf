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

/**
 * Root application controller.
 *
 * Exposes the health-check endpoint and the HTML-to-PDF conversion endpoint.
 *
 * @class AppController
 */
@Controller()
export class AppController {
  /**
   * Creates an instance of AppController.
   *
   * @param {AppService} appService - The injected application service that
   *   handles PDF generation logic and Chrome/Chromium browser management.
   */
  constructor(private readonly appService: AppService) {}

  /**
   * Health-check endpoint.
   *
   * Returns a plain-text message indicating the service is running.
   * Useful for load-balancer health probes and uptime monitors.
   *
   * @route   GET /
   * @returns {string} A status message confirming the service is alive.
   *
   * @example
   * // Request
   * // GET http://localhost:3000/
   *
   * // Response — 200 OK
   * // "HTML to PDF Conversion Service is running."
   */
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /**
   * Generate a PDF document from raw HTML content.
   *
   * Accepts an HTML string (and optional formatting options) in the request body,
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
   *     `"Legal"`). Defaults to `"A4"`.
   *   - **landscape** (`boolean`, optional) — `true` for landscape orientation.
   *     Defaults to `false`.
   *   - **printBackground** (`boolean`, optional) — Whether to print CSS
   *     background colours and images. Defaults to `true`.
   *   - **margin** (`PDFMarginDto`, optional) — Page margins with `top`,
   *     `right`, `bottom`, `left` as CSS length strings (e.g. `"10mm"`,
   *     `"0.5in"`). Defaults to `10mm` on all sides.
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
   * // POST http://localhost:3000/pdf/generate
   * // Content-Type: application/json
   * //
   * // { "html": "<h1>Hello World</h1>" }
   *
   * @example
   * // Full-options request
   * // POST http://localhost:3000/pdf/generate
   * // Content-Type: application/json
   * //
   * // {
   * //   "html": "<html><body><h1>Invoice</h1></body></html>",
   * //   "filename": "invoice.pdf",
   * //   "format": "Letter",
   * //   "landscape": false,
   * //   "printBackground": true,
   * //   "margin": { "top": "20mm", "right": "15mm", "bottom": "20mm", "left": "15mm" }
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
}
