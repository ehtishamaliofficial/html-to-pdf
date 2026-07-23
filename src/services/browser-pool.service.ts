import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';

/** Puppeteer browser & page types (avoids importing the ESM package at compile time) */
type Browser = import('puppeteer').Browser;
type Page = import('puppeteer').Page;

/**
 * Manages a singleton headless Chrome/Chromium browser instance.
 *
 * Instead of launching a new Chrome process for every request (2–4 s overhead),
 * this service keeps a single warm browser alive and hands out fresh `Page`
 * objects on demand. If the browser crashes, it is automatically relaunched.
 *
 * @example
 * ```ts
 * const page = await this.browserPool.acquirePage();
 * try {
 *   await page.setContent('<h1>Hello</h1>');
 *   const pdf = await page.pdf({ format: 'A4' });
 * } finally {
 *   await this.browserPool.releasePage(page);
 * }
 * ```
 */
@Injectable()
export class BrowserPoolService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BrowserPoolService.name);
  private browser: Browser | null = null;
  private puppeteer: typeof import('puppeteer') | null = null;

  /** Chrome launch arguments optimised for headless server environments */
  private readonly launchArgs: string[] = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-accelerated-2d-canvas',
    '--disable-gpu',
  ];

  // ──────────────────────────────── Lifecycle ────────────────────────────────

  /**
   * Called by NestJS after dependency injection is complete.
   * Eagerly loads Puppeteer and launches the browser so the first request is fast.
   */
  async onModuleInit(): Promise<void> {
    this.puppeteer = await this.loadPuppeteer();
    await this.ensureBrowser();
    this.logger.log('Browser pool initialised — Chrome is warm');
  }

  /**
   * Called by NestJS on application shutdown (`SIGTERM`, `SIGINT`).
   * Gracefully closes Chrome to prevent orphaned processes.
   */
  async onModuleDestroy(): Promise<void> {
    await this.closeBrowser();
    this.logger.log('Browser pool destroyed');
  }

  // ──────────────────────────────── Public API ───────────────────────────────

  /**
   * Acquire a fresh browser page from the warm Chrome instance.
   *
   * If the underlying browser has crashed or been disconnected, it is
   * automatically relaunched before the page is created.
   *
   * @returns {Promise<Page>} A new Puppeteer page ready for use.
   */
  async acquirePage(): Promise<Page> {
    await this.ensureBrowser();
    const page = await this.browser!.newPage();
    return page;
  }

  /**
   * Release a page back to the pool (closes it and frees memory).
   *
   * Always call this in a `finally` block to prevent page/tab leaks.
   *
   * @param {Page} page - The page to close.
   */
  async releasePage(page: Page): Promise<void> {
    try {
      if (!page.isClosed()) {
        await page.close();
      }
    } catch {
      // Page may already be closed if the browser crashed — safe to ignore.
    }
  }

  /**
   * Returns `true` if the browser is running and connected.
   * Used by the health-check endpoint.
   */
  isHealthy(): boolean {
    return this.browser !== null && this.browser.connected;
  }

  // ──────────────────────────────── Internals ────────────────────────────────

  /**
   * Dynamically import the Puppeteer ESM package from a CommonJS context.
   * Uses `Function('return import(...)')` to bypass the static-analysis
   * restriction on `import()` in CommonJS modules compiled by NestJS.
   */
  private async loadPuppeteer(): Promise<any> {
    const mod = await (Function(
      'return import("puppeteer")',
    )() as Promise<any>);
    return mod.default || mod;
  }

  /**
   * Ensure a healthy browser instance exists. If the current one is
   * disconnected or null, launch a new one.
   */
  private async ensureBrowser(): Promise<void> {
    if (this.browser?.connected) return;

    // Clean up stale reference
    await this.closeBrowser();

    const executablePath = this.resolveExecutablePath();
    this.logger.log(`Launching Chrome: ${executablePath ?? 'bundled default'}`);

    this.browser = await this.puppeteer!.launch({
      headless: true,
      args: this.launchArgs,
      ...(executablePath ? { executablePath } : {}),
    });

    // Auto-relaunch if Chrome crashes unexpectedly
    this.browser.on('disconnected', () => {
      this.logger.warn('Chrome disconnected — will relaunch on next request');
      this.browser = null;
    });
  }

  /** Close the browser if it exists */
  private async closeBrowser(): Promise<void> {
    if (this.browser) {
      try {
        await this.browser.close();
      } catch {
        // Already dead — ignore.
      }
      this.browser = null;
    }
  }

  // ──────────────────── Chrome executable resolution ─────────────────────────

  /** Chrome binary names per platform */
  private get chromeBinaryNames(): string[] {
    return process.platform === 'win32'
      ? ['chrome.exe']
      : [
          'chrome',
          'chromium',
          'chromium-browser',
          'google-chrome',
          'google-chrome-stable',
        ];
  }

  /**
   * Resolve a Chrome/Chromium executable path.
   *
   * Priority:
   *  1. `PUPPETEER_EXECUTABLE_PATH` env var
   *  2. Local project `chrome/` directory
   *  3. Common system install locations (platform-aware)
   */
  private resolveExecutablePath(): string | undefined {
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      return process.env.PUPPETEER_EXECUTABLE_PATH;
    }

    const localChromeDir = path.join(process.cwd(), 'chrome');
    if (fs.existsSync(localChromeDir)) {
      const found = this.findChromeBinary(localChromeDir);
      if (found) return found;
    }

    const candidates = this.getSystemChromeCandidates();
    return candidates.find((p) => fs.existsSync(p));
  }

  /** Platform-specific system Chrome install paths */
  private getSystemChromeCandidates(): string[] {
    if (process.platform === 'win32') {
      return [
        process.env.PROGRAMFILES &&
          path.join(
            process.env.PROGRAMFILES,
            'Google',
            'Chrome',
            'Application',
            'chrome.exe',
          ),
        process.env['PROGRAMFILES(X86)'] &&
          path.join(
            process.env['PROGRAMFILES(X86)'],
            'Google',
            'Chrome',
            'Application',
            'chrome.exe',
          ),
        process.env.LOCALAPPDATA &&
          path.join(
            process.env.LOCALAPPDATA,
            'Google',
            'Chrome',
            'Application',
            'chrome.exe',
          ),
      ].filter(Boolean) as string[];
    }

    return [
      '/usr/bin/google-chrome-stable',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/usr/local/bin/chromium',
      '/opt/google/chrome/chrome',
      '/snap/bin/chromium',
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
}
