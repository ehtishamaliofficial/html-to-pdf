import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Global exception filter that ensures every error response follows a
 * consistent JSON shape, regardless of whether the exception is a known
 * `HttpException` or an unexpected runtime error.
 *
 * Response format:
 * ```json
 * {
 *   "statusCode": 500,
 *   "error": "Internal Server Error",
 *   "message": "Something went wrong",
 *   "timestamp": "2026-07-22T12:00:00.000Z",
 *   "path": "/api/v1/pdf/generate"
 * }
 * ```
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  /**
   * Handle an exception thrown during request processing.
   *
   * @param {unknown} exception - The thrown exception (HttpException or Error).
   * @param {ArgumentsHost} host - NestJS arguments host for accessing the response.
   */
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<{ url: string }>();

    let statusCode: number;
    let message: string;
    let error: string;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : ((exceptionResponse as any).message ?? exception.message);
      error =
        (exceptionResponse as any).error ?? HttpStatus[statusCode] ?? 'Error';
    } else {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      message =
        exception instanceof Error
          ? exception.message
          : 'An unexpected error occurred';
      error = 'Internal Server Error';

      // Log unexpected errors with full stack trace
      this.logger.error(
        `Unhandled exception on ${request.url}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
