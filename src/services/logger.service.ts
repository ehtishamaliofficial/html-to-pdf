import {
  Injectable,
  LoggerService as NestLoggerService,
  LogLevel,
  Optional,
} from '@nestjs/common';

export interface LoggerOptions {
  enableColors?: boolean;
  jsonFormat?: boolean;
}

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

const LEVEL_COLORS: Record<string, string> = {
  info: ANSI.green,
  warn: ANSI.yellow,
  error: ANSI.red,
  debug: ANSI.magenta,
  verbose: ANSI.cyan,
};

/**
 * Enhanced logger service with ANSI color support for terminal observability.
 *
 * @implements {NestLoggerService}
 */
@Injectable()
export class LoggerService implements NestLoggerService {
  private isColorEnabled: boolean;
  private isJsonFormat: boolean;

  constructor(@Optional() options?: LoggerOptions) {
    this.isColorEnabled =
      options?.enableColors ??
      (process.env.NO_COLOR === undefined && process.stdout.isTTY !== false);
    this.isJsonFormat =
      options?.jsonFormat ?? process.env.LOG_FORMAT === 'json';
  }

  /**
   * Enable or disable colorized output dynamically.
   */
  setColorsEnabled(enabled: boolean): void {
    this.isColorEnabled = enabled;
  }

  /**
   * Toggle between pretty formatted text logs and structured JSON logs.
   */
  setJsonFormat(json: boolean): void {
    this.isJsonFormat = json;
  }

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
   * Set log levels.
   */
  setLogLevels(): void {
    // All levels are active
  }

  /**
   * Dispatch log line based on formatting options.
   */
  private writeLog(
    level: 'info' | 'warn' | 'error' | 'debug' | 'verbose',
    message: string,
    context?: string,
    trace?: string,
  ): void {
    if (this.isJsonFormat) {
      this.writeJsonLog(level, message, context, trace);
    } else {
      this.writeFormattedLog(level, message, context, trace);
    }
  }

  /**
   * Write formatted colored text log output.
   */
  private writeFormattedLog(
    level: 'info' | 'warn' | 'error' | 'debug' | 'verbose',
    message: string,
    context?: string,
    trace?: string,
  ): void {
    const timestamp = new Date().toISOString();
    const pid = process.pid;
    const levelUpper = level.toUpperCase().padEnd(7);

    let output: string;

    if (this.isColorEnabled) {
      const color = LEVEL_COLORS[level] || ANSI.reset;
      const formattedTimestamp = `${ANSI.gray}${timestamp}${ANSI.reset}`;
      const formattedPid = `${ANSI.gray}[PID:${pid}]${ANSI.reset}`;
      const formattedLevel = `${color}${ANSI.bold}${levelUpper}${ANSI.reset}`;
      const formattedContext = context
        ? ` ${ANSI.yellow}[${context}]${ANSI.reset}`
        : '';
      const formattedMessage = `${color}${message}${ANSI.reset}`;

      output = `${formattedTimestamp} ${formattedPid} ${formattedLevel}${formattedContext} ${formattedMessage}`;

      if (trace) {
        output += `\n${ANSI.red}${trace}${ANSI.reset}`;
      }
    } else {
      const formattedContext = context ? ` [${context}]` : '';
      output = `${timestamp} [PID:${pid}] ${levelUpper}${formattedContext} ${message}`;
      if (trace) {
        output += `\n${trace}`;
      }
    }

    if (level === 'error') {
      process.stderr.write(output + '\n');
    } else {
      process.stdout.write(output + '\n');
    }
  }

  /**
   * Write JSON log output.
   */
  private writeJsonLog(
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

    let output = JSON.stringify(entry);

    if (this.isColorEnabled) {
      const color = LEVEL_COLORS[level] || ANSI.reset;
      output = `${color}${output}${ANSI.reset}`;
    }

    if (level === 'error') {
      process.stderr.write(output + '\n');
    } else {
      process.stdout.write(output + '\n');
    }
  }
}
