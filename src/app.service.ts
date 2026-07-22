import { Injectable, InternalServerErrorException } from '@nestjs/common';
import type { PaperFormat } from 'puppeteer';
import { GeneratePdfDto } from './dto/generate-pdf.dto';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class AppService {
  getHello(): string {
    return 'HTML to PDF Conversion Service is running.';
  }

  private async loadPuppeteer() {
    // Dynamic import to handle pure ESM puppeteer package seamlessly in NestJS / CommonJS
    const puppeteerModule = await (Function('return import("puppeteer")')() as Promise<
      typeof import('puppeteer')
    >);
    return puppeteerModule.default || puppeteerModule;
  }

  /** Chrome binary names per platform */
  private get chromeBinaryNames(): string[] {
    return process.platform === 'win32'
      ? ['chrome.exe']
      : ['chrome', 'chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'];
  }

  /**
   * Resolve a working Chrome/Chromium executable path.
   * Works on both Windows and Linux.
   *
   * Priority:
   *  1. PUPPETEER_EXECUTABLE_PATH env var (Docker / CI override)
   *  2. Local project `chrome/` directory (downloaded by puppeteer postinstall)
   *  3. Common system install locations (platform-aware)
   */
  private resolveExecutablePath(): string | undefined {
    // 1. Env override
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      return process.env.PUPPETEER_EXECUTABLE_PATH;
    }

    // 2. Local project chrome dir – scan for first Chrome binary
    const localChromeDir = path.join(process.cwd(), 'chrome');
    if (fs.existsSync(localChromeDir)) {
      const found = this.findChromeBinary(localChromeDir);
      if (found) return found;
    }

    // 3. System install paths
    const candidates = this.getSystemChromeCandidates();
    return candidates.find((p) => fs.existsSync(p));
  }

  /** Build a list of candidate Chrome paths based on the current platform */
  private getSystemChromeCandidates(): string[] {
    if (process.platform === 'win32') {
      return [
        process.env.PROGRAMFILES &&
          path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        process.env['PROGRAMFILES(X86)'] &&
          path.join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
        process.env.LOCALAPPDATA &&
          path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ].filter(Boolean) as string[];
    }

    // Linux / macOS
    return [
      '/usr/bin/google-chrome-stable',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/usr/local/bin/chromium',
      '/opt/google/chrome/chrome',
      '/snap/bin/chromium',
      // macOS
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ];
  }

  /** Recursively search a directory for a Chrome/Chromium binary */
  private findChromeBinary(dir: string): string | undefined {
    const names = this.chromeBinaryNames;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const found = this.findChromeBinary(fullPath);
        if (found) return found;
      } else if (names.includes(entry.name.toLowerCase())) {
        return fullPath;
      }
    }
    return undefined;
  }

  async generatePdfFromHtml(dto: GeneratePdfDto): Promise<Buffer> {
    let browser: any = null;
    try {
      const puppeteer = await this.loadPuppeteer();

      const executablePath = this.resolveExecutablePath();
      console.log('Using Chrome executable:', executablePath);

      const launchArgs = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
      ];

      browser = await puppeteer.launch({
        headless: true,
        args: launchArgs,
        ...(executablePath ? { executablePath } : {}),
      });

      const page = await browser.newPage();

      // Set content and wait until network is idle so images & web fonts load
      await page.setContent(dto.html, {
        waitUntil: ['load', 'networkidle0'],
      });

      const pdfUint8Array = await page.pdf({
        format: (dto.format as PaperFormat) || 'A4',
        landscape: dto.landscape ?? false,
        printBackground: dto.printBackground ?? true,
        margin: dto.margin || {
          top: '10mm',
          right: '10mm',
          bottom: '10mm',
          left: '10mm',
        },
      });

      return Buffer.from(pdfUint8Array);
    } catch (error) {
      console.error('Error generating PDF:', error);
      throw new InternalServerErrorException(
        `Failed to generate PDF: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }
}
