import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { StreamableFile } from '@nestjs/common';
import { Response } from 'express';

describe('AppController', () => {
  let appController: AppController;
  let appService: AppService;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: {
            getHello: jest.fn().mockReturnValue('HTML to PDF Conversion Service is running.'),
            generatePdfFromHtml: jest.fn().mockResolvedValue(Buffer.from('fake-pdf-content')),
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
    appService = app.get<AppService>(AppService);
  });

  describe('root', () => {
    it('should return service message', () => {
      expect(appController.getHello()).toBe('HTML to PDF Conversion Service is running.');
    });
  });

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
  });
});
