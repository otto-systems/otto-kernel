/**
 * Failure Analysis Engine
 *
 * Classifies failures with severity, impact, and remediation guidance.
 */

import { LogWriter, LogCategory, getLogger } from "./logWriter.js";

export enum FailureClass {
  STARTUP_FAILURE = "startup-failure",
  ROUTE_FAILURE = "route-failure",
  NAVIGATION_FAILURE = "navigation-failure",
  COMMAND_ROUTING_FAILURE = "command-routing-failure",
  CONTRACT_MISMATCH = "contract-mismatch",
  PANEL_REGISTRATION_FAILURE = "panel-registration-failure",
  DEPENDENCY_FAILURE = "dependency-failure",
  UNKNOWN = "unknown",
}

export enum Severity {
  INFO = "info",
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

export interface RemediationStep {
  step: number;
  action: string;
  command?: string;
  file?: string;
  details?: string;
  expectedResult?: string;
}

export interface FailureAnalysis {
  failureId: string;
  timestamp: string;
  classification: FailureClass;
  severity: Severity;
  title: string;
  description: string;
  rootCause: {
    code: string;
    message: string;
    component?: string;
    phase?: string;
    stack?: string;
  };
  impact: {
    severity: Severity;
    affectedFeatures: string[];
    userImpact: string;
  };
  remediationSteps: RemediationStep[];
  relatedLogs: string[];
}

export class FailureAnalyzer {
  private logger: LogWriter;
  private failureId: string;

  constructor(logger?: LogWriter) {
    this.logger = logger || getLogger();
    this.failureId = this.generateFailureId();
  }

  private generateFailureId(): string {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, "-").slice(0, -5);
    const random = Math.random().toString(36).substring(2, 8);
    return `FAIL-${timestamp}-${random}`;
  }

  classifyFailure(error: Error, context?: { component?: string; phase?: string }): FailureClass {
    const message = error.message.toLowerCase();
    const code = error.name.toLowerCase();

    if (message.includes("bootstrap") || message.includes("initialization") || code.includes("bootstrapruntime")) {
      return FailureClass.STARTUP_FAILURE;
    }

    if (message.includes("route") && message.includes("not found")) {
      return FailureClass.ROUTE_FAILURE;
    }

    if (message.includes("navigation") || message.includes("nav")) {
      return FailureClass.NAVIGATION_FAILURE;
    }

    if (message.includes("command") && (message.includes("routing") || message.includes("not found"))) {
      return FailureClass.COMMAND_ROUTING_FAILURE;
    }

    if (message.includes("contract") || message.includes("schema") || message.includes("validation")) {
      return FailureClass.CONTRACT_MISMATCH;
    }

    if (message.includes("panel") && message.includes("registration")) {
      return FailureClass.PANEL_REGISTRATION_FAILURE;
    }

    if (message.includes("dependency") || message.includes("require") || message.includes("import")) {
      return FailureClass.DEPENDENCY_FAILURE;
    }

    return FailureClass.UNKNOWN;
  }

  getSeverity(classification: FailureClass): Severity {
    switch (classification) {
      case FailureClass.STARTUP_FAILURE:
        return Severity.CRITICAL;
      case FailureClass.ROUTE_FAILURE:
      case FailureClass.NAVIGATION_FAILURE:
      case FailureClass.COMMAND_ROUTING_FAILURE:
        return Severity.HIGH;
      case FailureClass.CONTRACT_MISMATCH:
      case FailureClass.PANEL_REGISTRATION_FAILURE:
        return Severity.MEDIUM;
      case FailureClass.DEPENDENCY_FAILURE:
        return Severity.HIGH;
      default:
        return Severity.MEDIUM;
    }
  }

  getAffectedFeatures(classification: FailureClass): string[] {
    switch (classification) {
      case FailureClass.STARTUP_FAILURE:
        return ["maestro-shell", "workshop", "command-execution"];
      case FailureClass.ROUTE_FAILURE:
        return ["routing", "navigation"];
      case FailureClass.NAVIGATION_FAILURE:
        return ["navigation", "ui"];
      case FailureClass.COMMAND_ROUTING_FAILURE:
        return ["command-execution", "cli", "api"];
      case FailureClass.CONTRACT_MISMATCH:
        return ["data-integrity", "api-compatibility"];
      case FailureClass.PANEL_REGISTRATION_FAILURE:
        return ["ui-rendering", "panel-system"];
      case FailureClass.DEPENDENCY_FAILURE:
        return ["module-loading", "startup"];
      default:
        return ["unknown"];
    }
  }

  getUserImpact(classification: FailureClass): string {
    switch (classification) {
      case FailureClass.STARTUP_FAILURE:
        return "Application cannot start. All features are unavailable.";
      case FailureClass.ROUTE_FAILURE:
        return "Specific route is not accessible. Users cannot navigate to this feature.";
      case FailureClass.NAVIGATION_FAILURE:
        return "Navigation system is broken. Users cannot navigate the application.";
      case FailureClass.COMMAND_ROUTING_FAILURE:
        return "Specific command cannot be executed. Feature is unavailable.";
      case FailureClass.CONTRACT_MISMATCH:
        return "Data validation failed. Potential data corruption or inconsistency.";
      case FailureClass.PANEL_REGISTRATION_FAILURE:
        return "UI panel cannot render. Feature is visually unavailable.";
      case FailureClass.DEPENDENCY_FAILURE:
        return "Required dependency is unavailable. Feature cannot function.";
      default:
        return "An unexpected error occurred.";
    }
  }

  getRemediationSteps(classification: FailureClass, error: Error, context?: { component?: string; phase?: string }): RemediationStep[] {
    const steps: RemediationStep[] = [];

    switch (classification) {
      case FailureClass.STARTUP_FAILURE:
        steps.push({
          step: 1,
          action: "Verify otto-kernel exports",
          command: "npm test -- otto-kernel",
          expectedResult: "All kernel exports are defined",
        });
        steps.push({
          step: 2,
          action: "Check initialization order",
          file: context?.component === "maestro" ? "src/kernel/kernel.ts" : "src/index.ts",
          details: `Ensure required modules are loaded before startup phase: ${context?.phase}`,
        });
        steps.push({
          step: 3,
          action: "Verify dependency versions",
          command: "npm ls",
          expectedResult: "All dependencies installed correctly",
        });
        break;

      case FailureClass.ROUTE_FAILURE:
        steps.push({
          step: 1,
          action: "Verify route registration",
          file: "src/kernel/commandRouter.ts",
          details: "Check that all routes are properly registered",
        });
        steps.push({
          step: 2,
          action: "Check route handler",
          command: "grep -r 'route' src/",
          details: "Ensure handler function is defined and exported",
        });
        steps.push({
          step: 3,
          action: "Validate route schema",
          file: "src/schemas/",
          details: "Check that route schema matches implementation",
        });
        break;

      case FailureClass.COMMAND_ROUTING_FAILURE:
        steps.push({
          step: 1,
          action: "Verify command schema",
          file: "src/schemas/",
          details: "Check that command schema is valid",
        });
        steps.push({
          step: 2,
          action: "Check command handler",
          file: "src/handlers/",
          details: "Ensure handler is properly exported and registered",
        });
        steps.push({
          step: 3,
          action: "Validate command registration",
          command: "npm run test -- command-service",
          expectedResult: "All commands successfully registered",
        });
        break;

      case FailureClass.CONTRACT_MISMATCH:
        steps.push({
          step: 1,
          action: "Validate data against schema",
          details: "Check that data matches expected schema definition",
        });
        steps.push({
          step: 2,
          action: "Check API version compatibility",
          command: "npm ls",
          details: "Ensure API versions are compatible",
        });
        steps.push({
          step: 3,
          action: "Review contract changes",
          file: "CHANGELOG.md",
          details: "Check for recent breaking changes",
        });
        break;

      case FailureClass.DEPENDENCY_FAILURE:
        steps.push({
          step: 1,
          action: "Install missing dependencies",
          command: "npm install",
          expectedResult: "All dependencies installed successfully",
        });
        steps.push({
          step: 2,
          action: "Check dependency versions",
          command: "npm ls",
          details: "Verify all dependencies are correct versions",
        });
        steps.push({
          step: 3,
          action: "Clear cache and rebuild",
          command: "npm run clean && npm run build",
          expectedResult: "Build completes without errors",
        });
        break;

      default:
        steps.push({
          step: 1,
          action: "Review error message",
          details: error.message,
        });
        steps.push({
          step: 2,
          action: "Check relevant logs",
          command: "cat logs/otto-*.json",
          details: "Review structured logs for more context",
        });
        break;
    }

    return steps;
  }

  analyze(error: Error, context?: { component?: string; phase?: string; relatedLogs?: string[] }): FailureAnalysis {
    const classification = this.classifyFailure(error, context);
    const severity = this.getSeverity(classification);
    const affectedFeatures = this.getAffectedFeatures(classification);
    const userImpact = this.getUserImpact(classification);
    const remediationSteps = this.getRemediationSteps(classification, error, context);

    const analysis: FailureAnalysis = {
      failureId: this.failureId,
      timestamp: new Date().toISOString(),
      classification,
      severity,
      title: `${classification.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}`,
      description: `Failure during ${context?.phase || "execution"} in ${context?.component || "unknown"} component`,
      rootCause: {
        code: error.name,
        message: error.message,
        component: context?.component,
        phase: context?.phase,
        stack: error.stack,
      },
      impact: {
        severity,
        affectedFeatures,
        userImpact,
      },
      remediationSteps,
      relatedLogs: context?.relatedLogs || [],
    };

    this.logger.error(LogCategory.DIAGNOSTICS, `Failure analyzed: ${classification}`, error, {
      failureId: this.failureId,
      classification,
      severity,
      component: context?.component,
      phase: context?.phase,
    });

    return analysis;
  }

  getFailureId(): string {
    return this.failureId;
  }
}

export function createFailureAnalyzer(logger?: LogWriter): FailureAnalyzer {
  return new FailureAnalyzer(logger);
}
