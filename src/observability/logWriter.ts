/**
 * Structured Log Writer
 *
 * Provides structured logging with levels, categories, and correlation IDs.
 * Logs are written to stdout/stderr with JSON format for easy parsing and analysis.
 */

export enum LogLevel {
  TRACE = "TRACE",
  DEBUG = "DEBUG",
  INFO = "INFO",
  WARN = "WARN",
  ERROR = "ERROR",
  FATAL = "FATAL",
}

export enum LogCategory {
  STARTUP = "startup",
  KERNEL = "kernel",
  COMMAND = "command",
  ROUTE = "route",
  PANEL = "panel",
  CONTRACT = "contract",
  HEALTH = "health",
  TELEMETRY = "telemetry",
  DIAGNOSTICS = "diagnostics",
  TRANSACTION = "transaction",
  SECURITY = "security",
  SERVICE = "service",
  EDS = "eds", // Extension Discovery Service
}

export interface CorrelationIds {
  startupId?: string;
  executionId?: string;
  requestId?: string;
}

export interface LogContext {
  [key: string]: unknown;
}

export interface LogError {
  code: string;
  message: string;
  stack?: string;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  category: LogCategory;
  message: string;
  correlationIds?: CorrelationIds;
  context?: LogContext;
  error?: LogError;
  metadata?: LogContext;
}

export interface LoggerConfig {
  minLevel?: LogLevel;
  includeTimestamp?: boolean;
  includeMetadata?: boolean;
  correlationIds?: CorrelationIds;
}

const LOG_LEVEL_ORDER: Record<LogLevel, number> = {
  [LogLevel.TRACE]: 0,
  [LogLevel.DEBUG]: 1,
  [LogLevel.INFO]: 2,
  [LogLevel.WARN]: 3,
  [LogLevel.ERROR]: 4,
  [LogLevel.FATAL]: 5,
};

export class LogWriter {
  private minLevel: LogLevel = LogLevel.INFO;
  private correlationIds: CorrelationIds = {};
  private includeMetadata: boolean = true;

  constructor(config?: LoggerConfig) {
    if (config?.minLevel) {
      this.minLevel = config.minLevel;
    }
    if (config?.correlationIds) {
      this.correlationIds = config.correlationIds;
    }
    if (config?.includeMetadata !== undefined) {
      this.includeMetadata = config.includeMetadata;
    }
  }

  setCorrelationIds(ids: CorrelationIds): void {
    this.correlationIds = { ...this.correlationIds, ...ids };
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVEL_ORDER[level] >= LOG_LEVEL_ORDER[this.minLevel];
  }

  private buildEntry(
    level: LogLevel,
    category: LogCategory,
    message: string,
    context?: LogContext,
    error?: LogError
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
    };

    if (Object.keys(this.correlationIds).length > 0) {
      entry.correlationIds = this.correlationIds;
    }

    if (context) {
      entry.context = context;
    }

    if (error) {
      entry.error = error;
    }

    if (this.includeMetadata) {
      entry.metadata = {
        environment: process.env.NODE_ENV || "development",
        platform: process.platform,
        nodeVersion: process.version,
      };
    }

    return entry;
  }

  private write(level: LogLevel, entry: LogEntry): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const output = JSON.stringify(entry);
    if (level === LogLevel.ERROR || level === LogLevel.FATAL) {
      console.error(output);
    } else if (level === LogLevel.WARN) {
      console.warn(output);
    } else {
      console.log(output);
    }
  }

  trace(category: LogCategory, message: string, context?: LogContext): void {
    this.write(LogLevel.TRACE, this.buildEntry(LogLevel.TRACE, category, message, context));
  }

  debug(category: LogCategory, message: string, context?: LogContext): void {
    this.write(LogLevel.DEBUG, this.buildEntry(LogLevel.DEBUG, category, message, context));
  }

  info(category: LogCategory, message: string, context?: LogContext): void {
    this.write(LogLevel.INFO, this.buildEntry(LogLevel.INFO, category, message, context));
  }

  warn(category: LogCategory, message: string, context?: LogContext): void {
    this.write(LogLevel.WARN, this.buildEntry(LogLevel.WARN, category, message, context));
  }

  error(category: LogCategory, message: string, error?: Error, context?: LogContext): void {
    const errorObj: LogError = {
      code: error?.name || "UNKNOWN_ERROR",
      message: error?.message || "Unknown error",
      stack: error?.stack,
    };
    this.write(LogLevel.ERROR, this.buildEntry(LogLevel.ERROR, category, message, context, errorObj));
  }

  fatal(category: LogCategory, message: string, error?: Error, context?: LogContext): void {
    const errorObj: LogError = {
      code: error?.name || "UNKNOWN_ERROR",
      message: error?.message || "Unknown error",
      stack: error?.stack,
    };
    this.write(LogLevel.FATAL, this.buildEntry(LogLevel.FATAL, category, message, context, errorObj));
  }
}

// Global logger instance
let globalLogger = new LogWriter();

export function setGlobalLogger(logger: LogWriter): void {
  globalLogger = logger;
}

export function getLogger(): LogWriter {
  return globalLogger;
}
