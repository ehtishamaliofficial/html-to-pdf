import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { StreamableFile } from '@nestjs/common';
import { Response } from 'express';
import { BrowserPoolService } from './services/browser-pool.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: AppService;

  const mockBrowserPoolService = {
    acquirePage: jest.fn(),
    releasePage: jest.fn(),
    isHealthy: jest.fn().mockReturnValue(true),
    onModuleInit: jest.fn(),
    onModuleDestroy: jest.fn(),
  };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: {
            getHello: jest
              .fn()
              .mockReturnValue('HTML to PDF Conversion Service is running.'),
            getHealthInfo: jest.fn().mockReturnValue({
              status: 'ok',
              uptime: 100,
              chrome: { connected: true },
              memory: {
                rss: '50.0 MB',
                heapUsed: '25.0 MB',
                heapTotal: '40.0 MB',
              },
              timestamp: '2026-07-22T12:00:00.000Z',
            }),
            generatePdfFromHtml: jest
              .fn()
              .mockResolvedValue(Buffer.from('fake-pdf-content')),
            generateScreenshotFromHtml: jest
              .fn()
              .mockResolvedValue(Buffer.from('fake-image')),
          },
        },
        {
          provide: BrowserPoolService,
          useValue: mockBrowserPoolService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
    appService = app.get<AppService>(AppService);
  });

  // ─────────────────────── Health Check ──────────────────────────

  describe('getHealth', () => {
    it('should return JSON health info with status ok', () => {
      const result = appController.getHealth();
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('uptime');
      expect(result).toHaveProperty('chrome');
      expect(result).toHaveProperty('memory');
      expect(result).toHaveProperty('timestamp');
    });
  });

  // ─────────────────────── PDF Generation ───────────────────────

  describe('generatePdf', () => {
    it('should return a StreamableFile and set PDF response headers', async () => {
      const mockSet = jest.fn();
      const mockRes = { set: mockSet } as unknown as Response;

      const result = await appController.generatePdf(
        { html: '<h1>Test PDF</h1>', filename: 'test.pdf' },
        mockRes,
      );

      expect(appService.generatePdfFromHtml).toHaveBeenCalledWith({
        html: '<h1>Test PDF</h1>',
        filename: 'test.pdf',
      });
      expect(mockSet).toHaveBeenCalledWith({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="test.pdf"',
        'Content-Length': '16',
      });
      expect(result).toBeInstanceOf(StreamableFile);
    });

    it('should use default filename when none provided', async () => {
      const mockSet = jest.fn();
      const mockRes = { set: mockSet } as unknown as Response;

      await appController.generatePdf({ html: '<p>Hello</p>' }, mockRes);

      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({
          'Content-Disposition': 'inline; filename="document.pdf"',
        }),
      );
    });
  });

  // ─────────────────── Screenshot Generation ────────────────────

  describe('generateScreenshot', () => {
    it('should return a StreamableFile with PNG headers by default', async () => {
      const mockSet = jest.fn();
      const mockRes = { set: mockSet } as unknown as Response;

      const result = await appController.generateScreenshot(
        { html: '<h1>Screenshot</h1>' },
        mockRes,
      );

      expect(appService.generateScreenshotFromHtml).toHaveBeenCalledWith({
        html: '<h1>Screenshot</h1>',
      });
      expect(mockSet).toHaveBeenCalledWith({
        'Content-Type': 'image/png',
        'Content-Disposition': 'inline; filename="screenshot.png"',
        'Content-Length': '10',
      });
      expect(result).toBeInstanceOf(StreamableFile);
    });

    it('should set JPEG headers when type is jpeg', async () => {
      const mockSet = jest.fn();
      const mockRes = { set: mockSet } as unknown as Response;

      await appController.generateScreenshot(
        { html: '<p>JPEG test</p>', type: 'jpeg' as any, filename: 'shot.jpg' },
        mockRes,
      );

      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({
          'Content-Type': 'image/jpeg',
          'Content-Disposition': 'inline; filename="shot.jpg"',
        }),
      );
    });
  });
});
