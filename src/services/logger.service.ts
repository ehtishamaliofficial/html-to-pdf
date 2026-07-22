import {
  Injectable,
  LoggerService as NestLoggerService,
  LogLevel,
} from '@nestjs/common';

/**
 * Structured JSON logger for production observability.
 *
 * Outputs one JSON object per line to stdout/stderr, making logs
 * easily parseable by log aggregators (CloudWatch, Datadog, ELK, etc.).
 *
 * @implements {NestLoggerService}
 */
@Injectable()
export class LoggerService implements NestLoggerService {
  /**
   * Emit an informational log entry.
   *
   * @param {string} message - The log message.
   * @param {string} [context] - Optional context label (e.g. class name).
   */
  log(message: string, context?: string): void {
    this.writeLog('info', message, context);
  }

  /**
   * Emit an error log entry.
   *
   * @param {string} message - The error message.
   * @param {string} [trace] - Optional stack trace.
   * @param {string} [context] - Optional context label.
   */
  error(message: string, trace?: string, context?: string): void {
    this.writeLog('error', message, context, trace);
  }

  /**
   * Emit a warning log entry.
   *
   * @param {string} message - The warning message.
   * @param {string} [context] - Optional context label.
   */
  warn(message: string, context?: string): void {
    this.writeLog('warn', message, context);
  }

  /**
   * Emit a debug log entry.
   *
   * @param {string} message - The debug message.
   * @param {string} [context] - Optional context label.
   */
  debug(message: string, context?: string): void {
    this.writeLog('debug', message, context);
  }

  /**
   * Emit a verbose log entry.
   *
   * @param {string} message - The verbose message.
   * @param {string} [context] - Optional context label.
   */
  verbose(message: string, context?: string): void {
    this.writeLog('verbose', message, context);
  }

  /**
   * Set log levels (no-op; all levels are always active in this implementation).
   *
   * @param {LogLevel[]} _levels - Unused.
   */
  setLogLevels(_levels: LogLevel[]): void {
    // All levels are always active — filtering is done at the aggregator level.
  }

  /**
   * Write a structured JSON log line to stdout (or stderr for errors).
   *
   * @param {'info' | 'warn' | 'error' | 'debug' | 'verbose'} level - Log severity.
   * @param {string} message - The log message.
   * @param {string} [context] - Optional context label.
   * @param {string} [trace] - Optional stack trace (errors only).
   */
  private writeLog(
    level: 'info' | 'warn' | 'error' | 'debug' | 'verbose',
    message: string,
    context?: string,
    trace?: string,
  ): void {
    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      ...(context ? { context } : {}),
      message,
      ...(trace ? { trace } : {}),
      pid: process.pid,
    };

    const output = JSON.stringify(entry);

    if (level === 'error') {
      process.stderr.write(output + '\n');
    } else {
      process.stdout.write(output + '\n');
    }
  }
}
