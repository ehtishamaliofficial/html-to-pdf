import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('HTML to PDF Conversion Service is running.');
  });

  it('/pdf/generate (POST) - successfully generates PDF from HTML', async () => {
    const res = await request(app.getHttpServer())
      .post('/pdf/generate')
      .send({
        html: '<!DOCTYPE html><html><body><h1>Hello World PDF</h1></body></html>',
        filename: 'custom.pdf',
      })
      .expect(201)
      .expect('Content-Type', 'application/pdf');

    expect(res.headers['content-disposition']).toBe(
      'inline; filename="custom.pdf"',
    );
    expect(res.body).toBeInstanceOf(Buffer);
    expect(res.body.length).toBeGreaterThan(0);
  }, 30000);

  it('/pdf/generate (POST) - fails validation when html is missing', () => {
    return request(app.getHttpServer())
      .post('/pdf/generate')
      .send({})
      .expect(400);
  });

  afterEach(async () => {
    await app.close();
  });
});
