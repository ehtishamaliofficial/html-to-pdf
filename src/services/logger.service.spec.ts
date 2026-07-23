import { LoggerService } from './logger.service';

describe('LoggerService', () => {
  let logger: LoggerService;
  let stdoutSpy: jest.SpyInstance;
  let stderrSpy: jest.SpyInstance;

  beforeEach(() => {
    logger = new LoggerService({ enableColors: true, jsonFormat: false });
    stdoutSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stderrSpy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should format info logs with ANSI colors when colors are enabled', () => {
    logger.log('Test message', 'TestContext');

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const calls = stdoutSpy.mock.calls as [string][];
    const output = calls[0][0];
    expect(output).toContain('\x1b[32m'); // Green for info
    expect(output).toContain('INFO');
    expect(output).toContain('[TestContext]');
    expect(output).toContain('Test message');
  });

  it('should format error logs to stderr with red ANSI color', () => {
    logger.error('Error occurred', 'Error stack trace', 'ErrorContext');

    expect(stderrSpy).toHaveBeenCalledTimes(1);
    const calls = stderrSpy.mock.calls as [string][];
    const output = calls[0][0];
    expect(output).toContain('\x1b[31m'); // Red for error
    expect(output).toContain('ERROR');
    expect(output).toContain('Error stack trace');
  });

  it('should format warning logs with yellow ANSI color', () => {
    logger.warn('Warning message', 'WarnContext');

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const calls = stdoutSpy.mock.calls as [string][];
    const output = calls[0][0];
    expect(output).toContain('\x1b[33m'); // Yellow for warn
    expect(output).toContain('WARN');
  });

  it('should format debug logs with magenta ANSI color', () => {
    logger.debug('Debug message', 'DebugContext');

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const calls = stdoutSpy.mock.calls as [string][];
    const output = calls[0][0];
    expect(output).toContain('\x1b[35m'); // Magenta for debug
    expect(output).toContain('DEBUG');
  });

  it('should format verbose logs with cyan ANSI color', () => {
    logger.verbose('Verbose message', 'VerboseContext');

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const calls = stdoutSpy.mock.calls as [string][];
    const output = calls[0][0];
    expect(output).toContain('\x1b[36m'); // Cyan for verbose
    expect(output).toContain('VERBOSE');
  });

  it('should output plain uncolored logs when colors are disabled', () => {
    logger.setColorsEnabled(false);
    logger.log('Uncolored message', 'PlainContext');

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const calls = stdoutSpy.mock.calls as [string][];
    const output = calls[0][0];
    expect(output).not.toContain('\x1b[');
    expect(output).toContain('INFO');
    expect(output).toContain('[PlainContext]');
    expect(output).toContain('Uncolored message');
  });

  it('should output JSON logs when json mode is enabled', () => {
    logger.setJsonFormat(true);
    logger.setColorsEnabled(false);
    logger.log('JSON message', 'JsonContext');

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const calls = stdoutSpy.mock.calls as [string][];
    const output = calls[0][0];
    const parsed = JSON.parse(output.trim()) as { level: string; message: string; context: string };
    expect(parsed.level).toBe('info');
    expect(parsed.message).toBe('JSON message');
    expect(parsed.context).toBe('JsonContext');
  });
});
