/**
 * Otto Observability Module
 *
 * Core observability components for structured logging, tracing, and diagnostics.
 */

export {
  LogLevel,
  LogCategory,
  LogWriter,
  LogEntry,
  LogContext,
  LogError,
  LoggerConfig,
  CorrelationIds,
  setGlobalLogger,
  getLogger,
} from "./logWriter.js";

export { StartupTracer, createStartupTracer, type StartupTrace, type StartupPhase, type StartupPhaseCheckResult } from "./startupTracer.js";

export { CommandTracer, createCommandTracer, type CommandTrace, type CommandTracePhase } from "./commandTracer.js";

export { RouteValidator, createRouteValidator, type ValidationResult, type ValidationSection, type ValidationIssue, ValidationStatus } from "./routeValidator.js";

export {
  FailureAnalyzer,
  createFailureAnalyzer,
  type FailureAnalysis,
  type RemediationStep,
  FailureClass,
  Severity,
} from "./failureAnalyzer.js";
