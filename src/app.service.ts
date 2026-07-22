import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { PaperFormat, ScreenshotOptions } from 'puppeteer';
import { GeneratePdfDto } from './dto/generate-pdf.dto';
import { GenerateScreenshotDto, ScreenshotFormat } from './dto/generate-screenshot.dto';
import { BrowserPoolService } from './services/browser-pool.service';

/** Default timeout for page rendering (ms). */
const RENDER_TIMEOUT_MS = 30_000;

/**
 * Core application service responsible for HTML-to-PDF and HTML-to-screenshot
 * conversion.
 *
 * Uses {@link BrowserPoolService} for efficient Chrome management instead of
 * launching a new browser per request.
 *
 * @class AppService
 */
@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);

  /**
   * @param {BrowserPoolService} browserPool - The injected singleton browser pool.
   */
  constructor(private readonly browserPool: BrowserPoolService) {}

  /**
   * Health-check message.
   *
   * @returns {string} A status string.
   */
  getHello(): string {
    return 'HTML to PDF Conversion Service is running.';
  }

  /**
   * Detailed health information for the `/health` endpoint.
   *
   * @returns An object containing service status, uptime, Chrome health, and memory usage.
   */
  getHealthInfo(): Record<string, unknown> {
    const mem = process.memoryUsage();
    return {
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      chrome: {
        connected: this.browserPool.isHealthy(),
      },
      memory: {
        rss: `${(mem.rss / 1024 / 1024).toFixed(1)} MB`,
        heapUsed: `${(mem.heapUsed / 1024 / 1024).toFixed(1)} MB`,
        heapTotal: `${(mem.heapTotal / 1024 / 1024).toFixed(1)} MB`,
      },
      timestamp: new Date().toISOString(),
    };
  }

  // ──────────────────────────── PDF Generation ───────────────────────────────

  /**
   * Convert raw HTML into a PDF document.
   *
   * Acquires a page from the browser pool, renders the HTML content,
   * generates a PDF with the requested options, and releases the page.
   *
   * @param {GeneratePdfDto} dto - Validated request body.
   * @returns {Promise<Buffer>} The generated PDF as a Node.js Buffer.
   * @throws {InternalServerErrorException} If Chrome fails or rendering times out.
   */
  async generatePdfFromHtml(dto: GeneratePdfDto): Promise<Buffer> {
    const page = await this.browserPool.acquirePage();
    try {
      // Set content with timeout to prevent hanging on bad HTML
      await page.setContent(dto.html, {
        waitUntil: 'load' as any,
        timeout: RENDER_TIMEOUT_MS,
      });

      // Determine if header/footer should be shown
      const displayHeaderFooter =
        dto.displayHeaderFooter ??
        Boolean(dto.headerTemplate || dto.footerTemplate);

      const pdfUint8Array = await page.pdf({
        // Page size: custom width/height takes precedence over named format
        ...(dto.width && dto.height
          ? { width: dto.width, height: dto.height }
          : { format: (dto.format as PaperFormat) || 'A4' }),

        landscape: dto.landscape ?? false,
        printBackground: dto.printBackground ?? true,
        scale: dto.scale ?? 1,
        pageRanges: dto.pageRanges ?? '',

        margin: dto.margin || {
          top: '10mm',
          right: '10mm',
          bottom: '10mm',
          left: '10mm',
        },

        // Header & footer
        displayHeaderFooter,
        ...(dto.headerTemplate ? { headerTemplate: dto.headerTemplate } : {}),
        ...(dto.footerTemplate ? { footerTemplate: dto.footerTemplate } : {}),

        timeout: RENDER_TIMEOUT_MS,
      });

      this.logger.log(`PDF generated — ${pdfUint8Array.byteLength} bytes`);
      return Buffer.from(pdfUint8Array);
    } catch (error) {
      this.logger.error(
        `PDF generation failed: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        `Failed to generate PDF: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      await this.browserPool.releasePage(page);
    }
  }

  // ────────────────────────── Screenshot Generation ──────────────────────────

  /**
   * Convert raw HTML into a screenshot image (PNG, JPEG, or WebP).
   *
   * @param {GenerateScreenshotDto} dto - Validated request body.
   * @returns {Promise<Buffer>} The screenshot image as a Buffer.
   * @throws {InternalServerErrorException} If Chrome fails or rendering times out.
   */
  async generateScreenshotFromHtml(dto: GenerateScreenshotDto): Promise<Buffer> {
    const page = await this.browserPool.acquirePage();
    try {
      const viewportWidth = dto.width ?? 1280;
      const viewportHeight = dto.height ?? 720;

      await page.setViewport({ width: viewportWidth, height: viewportHeight });

      await page.setContent(dto.html, {
        waitUntil: 'load' as any,
        timeout: RENDER_TIMEOUT_MS,
      });

      const screenshotType = dto.type ?? ScreenshotFormat.PNG;

      const screenshotOptions: ScreenshotOptions = {
        type: screenshotType,
        fullPage: dto.fullPage ?? false,
        ...(screenshotType !== ScreenshotFormat.PNG && dto.quality
          ? { quality: dto.quality }
          : {}),
      };

      const imageBuffer = await page.screenshot(screenshotOptions);

      this.logger.log(
        `Screenshot generated — ${screenshotType}, ${viewportWidth}x${viewportHeight}, ${(imageBuffer as Buffer).byteLength} bytes`,
      );
      return Buffer.from(imageBuffer as Uint8Array);
    } catch (error) {
      this.logger.error(
        `Screenshot generation failed: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        `Failed to generate screenshot: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      await this.browserPool.releasePage(page);
    }
  }
}
