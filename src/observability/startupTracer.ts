/**
 * Startup Tracer
 *
 * Traces application startup through distinct phases and captures failures.
 */

import { LogWriter, LogCategory, getLogger } from "./logWriter.js";

export interface StartupPhaseCheckResult {
  name: string;
  status: "success" | "failed";
  details?: string;
}

export interface StartupPhase {
  name: string;
  status: "pending" | "running" | "success" | "failed";
  startTime?: number;
  endTime?: number;
  duration?: number;
  checks?: StartupPhaseCheckResult[];
  error?: {
    code: string;
    message: string;
    phase: string;
    component: string;
    stack?: string;
  };
  impact?: string;
  severity?: "info" | "warn" | "error" | "critical";
}

export interface StartupTrace {
  startupId: string;
  timestamp: string;
  platform: string;
  nodeVersion: string;
  phases: StartupPhase[];
  summary: {
    totalDuration: number;
    phasesCompleted: number;
    phasesFailed: number;
    overallStatus: "success" | "failed" | "partial";
    readyForInteraction: boolean;
  };
}

export class StartupTracer {
  private startupId: string;
  private startTime: number = Date.now();
  private phases: Map<string, StartupPhase> = new Map();
  private orderedPhases: string[] = [];
  private logger: LogWriter;

  constructor(startupId?: string, logger?: LogWriter) {
    this.startupId = startupId || this.generateStartupId();
    this.logger = logger || getLogger();
    this.logger.setCorrelationIds({ startupId: this.startupId });
  }

  private generateStartupId(): string {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, "-").slice(0, -5);
    const random = Math.random().toString(36).substring(2, 8);
    return `STARTUP-${timestamp}-${random}`;
  }

  startPhase(phaseName: string): void {
    const phase: StartupPhase = {
      name: phaseName,
      status: "running",
      startTime: performance.now(),
      checks: [],
    };

    this.phases.set(phaseName, phase);
    this.orderedPhases.push(phaseName);

    this.logger.debug(LogCategory.STARTUP, `Starting phase: ${phaseName}`, {
      phase: phaseName,
    });
  }

  completePhase(phaseName: string): void {
    const phase = this.phases.get(phaseName);
    if (!phase) {
      return;
    }

    phase.endTime = performance.now();
    phase.duration = phase.endTime - (phase.startTime || 0);
    phase.status = "success";

    this.logger.info(LogCategory.STARTUP, `Completed phase: ${phaseName}`, {
      phase: phaseName,
      duration: phase.duration,
    });
  }

  failPhase(
    phaseName: string,
    error: Error,
    component: string,
    impact: string,
    severity: "info" | "warn" | "error" | "critical" = "error"
  ): void {
    const phase = this.phases.get(phaseName);
    if (!phase) {
      return;
    }

    phase.endTime = performance.now();
    phase.duration = phase.endTime - (phase.startTime || 0);
    phase.status = "failed";
    phase.error = {
      code: error.name || "UNKNOWN_ERROR",
      message: error.message,
      phase: phaseName,
      component,
      stack: error.stack,
    };
    phase.impact = impact;
    phase.severity = severity;

    this.logger.error(LogCategory.STARTUP, `Failed phase: ${phaseName}`, error, {
      phase: phaseName,
      duration: phase.duration,
      component,
      impact,
      severity,
    });
  }

  addCheck(phaseName: string, check: StartupPhaseCheckResult): void {
    const phase = this.phases.get(phaseName);
    if (!phase || !phase.checks) {
      return;
    }

    phase.checks.push(check);

    this.logger.debug(LogCategory.STARTUP, `Check result: ${check.name}`, {
      phase: phaseName,
      check: check.name,
      status: check.status,
      details: check.details,
    });
  }

  getTrace(): StartupTrace {
    const totalDuration = Date.now() - this.startTime;
    const phases = this.orderedPhases.map((name) => this.phases.get(name)!);

    const phasesCompleted = phases.filter((p) => p.status === "success").length;
    const phasesFailed = phases.filter((p) => p.status === "failed").length;
    const overallStatus = phasesFailed === 0 ? "success" : phasesFailed === phases.length ? "failed" : "partial";

    return {
      startupId: this.startupId,
      timestamp: new Date().toISOString(),
      platform: process.platform,
      nodeVersion: process.version,
      phases,
      summary: {
        totalDuration,
        phasesCompleted,
        phasesFailed,
        overallStatus,
        readyForInteraction: overallStatus === "success",
      },
    };
  }

  getPhase(phaseName: string): StartupPhase | undefined {
    return this.phases.get(phaseName);
  }

  getStartupId(): string {
    return this.startupId;
  }

  hasFailures(): boolean {
    return Array.from(this.phases.values()).some((p) => p.status === "failed");
  }

  formatTraceForConsole(): string {
    const trace = this.getTrace();
    const lines: string[] = [];

    lines.push(`[${trace.startupId}] Starting Otto application`);

    for (const phase of trace.phases) {
      const statusSymbol = phase.status === "success" ? "✅" : phase.status === "failed" ? "❌" : "⏳";
      const durationStr = phase.duration ? `(${phase.duration.toFixed(0)}ms)` : "";

      if (phase.status === "failed" && phase.error) {
        lines.push(`${statusSymbol} ${phase.name} ${durationStr}`);
        lines.push(`│  └─ Error: ${phase.error.message}`);
        if (phase.impact) {
          lines.push(`│     Impact: ${phase.impact}`);
        }
        if (phase.severity) {
          lines.push(`│     Severity: ${phase.severity.toUpperCase()}`);
        }
      } else {
        lines.push(`${statusSymbol} ${phase.name} ${durationStr}`);
      }
    }

    lines.push(`\nSummary: ${trace.summary.phasesCompleted}/${trace.phases.length} phases completed`);
    lines.push(`Overall Status: ${trace.summary.overallStatus.toUpperCase()}`);
    lines.push(`Ready for Interaction: ${trace.summary.readyForInteraction}`);

    return lines.join("\n");
  }
}

export function createStartupTracer(logger?: LogWriter): StartupTracer {
  return new StartupTracer(undefined, logger);
}
