/**
 * Command Execution Tracer
 *
 * Traces command execution from UI through the entire stack to result.
 */

import { LogWriter, LogCategory, getLogger } from "./logWriter.js";

export interface CommandTracePhase {
  phase: string;
  duration: number;
  status: "success" | "failed" | "skipped";
  error?: {
    code: string;
    message: string;
  };
}

export interface CommandTrace {
  executionId: string;
  command: string;
  timestamp: string;
  user?: string;
  source?: string;
  phases: CommandTracePhase[];
  dependencies: string[];
  outcome: "success" | "failed" | "timeout";
  result?: unknown;
  error?: {
    code: string;
    message: string;
    stack?: string;
  };
  metadata: {
    totalDuration: number;
    phasesCompleted: number;
    phasesFailed: number;
  };
}

export class CommandTracer {
  private executionId: string;
  private command: string;
  private startTime: number = performance.now();
  private phases: Map<string, { startTime: number; endTime?: number; status?: "success" | "failed"; error?: unknown }> = new Map();
  private orderedPhases: string[] = [];
  private dependencies: Set<string> = new Set();
  private logger: LogWriter;
  private user?: string;
  private source?: string;

  constructor(command: string, executionId?: string, logger?: LogWriter) {
    this.command = command;
    this.executionId = executionId || this.generateExecutionId(command);
    this.logger = logger || getLogger();
    this.logger.setCorrelationIds({ executionId: this.executionId });
  }

  private generateExecutionId(command: string): string {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, "-").slice(0, -5);
    const commandHash = this.hashCommand(command);
    const random = Math.random().toString(36).substring(2, 8);
    return `EXEC-${timestamp}-${commandHash}-${random}`;
  }

  private hashCommand(command: string): string {
    // Simple hash for command name
    let hash = 0;
    for (let i = 0; i < command.length; i += 1) {
      const char = command.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36).substring(0, 6);
  }

  setUser(user: string): void {
    this.user = user;
  }

  setSource(source: string): void {
    this.source = source;
  }

  startPhase(phaseName: string): void {
    this.phases.set(phaseName, { startTime: performance.now() });
    this.orderedPhases.push(phaseName);

    this.logger.debug(LogCategory.COMMAND, `Command phase started: ${phaseName}`, {
      command: this.command,
      phase: phaseName,
    });
  }

  completePhase(phaseName: string): void {
    const phase = this.phases.get(phaseName);
    if (!phase) {
      return;
    }

    phase.endTime = performance.now();
    phase.status = "success";

    this.logger.debug(LogCategory.COMMAND, `Command phase completed: ${phaseName}`, {
      command: this.command,
      phase: phaseName,
      duration: phase.endTime - phase.startTime,
    });
  }

  failPhase(phaseName: string, error: Error): void {
    const phase = this.phases.get(phaseName);
    if (!phase) {
      return;
    }

    phase.endTime = performance.now();
    phase.status = "failed";
    phase.error = error;

    this.logger.warn(LogCategory.COMMAND, `Command phase failed: ${phaseName}`, {
      command: this.command,
      phase: phaseName,
      duration: phase.endTime - phase.startTime,
      error: error.message,
    });
  }

  addDependency(dependency: string): void {
    this.dependencies.add(dependency);
  }

  complete(result?: unknown): void {
    this.logger.info(LogCategory.COMMAND, `Command executed successfully: ${this.command}`, {
      command: this.command,
      executionId: this.executionId,
      totalDuration: performance.now() - this.startTime,
      phasesCompleted: Array.from(this.phases.values()).filter((p) => p.status === "success").length,
      phasesFailed: Array.from(this.phases.values()).filter((p) => p.status === "failed").length,
    });
  }

  fail(error: Error): void {
    this.logger.error(LogCategory.COMMAND, `Command execution failed: ${this.command}`, error, {
      command: this.command,
      executionId: this.executionId,
      totalDuration: performance.now() - this.startTime,
    });
  }

  getTrace(): CommandTrace {
    const totalDuration = performance.now() - this.startTime;
    const phaseTraces: CommandTracePhase[] = this.orderedPhases.map((phaseName) => {
      const phase = this.phases.get(phaseName)!;
      const duration = (phase.endTime || performance.now()) - phase.startTime;

      return {
        phase: phaseName,
        duration,
        status: phase.status || "skipped",
        error: phase.error
          ? {
              code: (phase.error as Error).name || "UNKNOWN",
              message: (phase.error as Error).message,
            }
          : undefined,
      };
    });

    const phasesFailed = phaseTraces.filter((p) => p.status === "failed").length;

    return {
      executionId: this.executionId,
      command: this.command,
      timestamp: new Date().toISOString(),
      user: this.user,
      source: this.source,
      phases: phaseTraces,
      dependencies: Array.from(this.dependencies),
      outcome: phasesFailed > 0 ? "failed" : "success",
      metadata: {
        totalDuration,
        phasesCompleted: phaseTraces.filter((p) => p.status === "success").length,
        phasesFailed,
      },
    };
  }

  getExecutionId(): string {
    return this.executionId;
  }

  formatTraceForConsole(): string {
    const trace = this.getTrace();
    const lines: string[] = [];

    lines.push(`[${trace.executionId}] ${trace.command}`);
    if (trace.user) {
      lines.push(`  User: ${trace.user}`);
    }
    if (trace.source) {
      lines.push(`  Source: ${trace.source}`);
    }

    for (const phase of trace.phases) {
      const statusSymbol = phase.status === "success" ? "✅" : phase.status === "failed" ? "❌" : "⏭️";
      lines.push(`  ${statusSymbol} ${phase.phase} (${phase.duration.toFixed(1)}ms)`);
      if (phase.error) {
        lines.push(`     Error: ${phase.error.message}`);
      }
    }

    if (trace.dependencies.length > 0) {
      lines.push(`  Dependencies: ${trace.dependencies.join(", ")}`);
    }

    lines.push(`  Total Duration: ${trace.metadata.totalDuration.toFixed(1)}ms`);
    lines.push(`  Outcome: ${trace.outcome.toUpperCase()}`);

    return lines.join("\n");
  }
}

export function createCommandTracer(command: string, logger?: LogWriter): CommandTracer {
  return new CommandTracer(command, undefined, logger);
}
