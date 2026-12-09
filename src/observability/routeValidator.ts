/**
 * Route and Navigation Validator
 *
 * Validates route registration, navigation structure, and panel registration.
 */

import { LogWriter, LogCategory, getLogger } from "./logWriter.js";

export enum ValidationStatus {
  PASSED = "passed",
  FAILED = "failed",
}

export interface ValidationIssue {
  resource: string;
  issue: string;
  reason: string;
  severity: "warn" | "error";
}

export interface ValidationSection {
  status: ValidationStatus;
  total: number;
  healthy: number;
  failed: number;
  issues: ValidationIssue[];
}

export interface ValidationResult {
  validationId: string;
  timestamp: string;
  overallStatus: ValidationStatus;
  sections: {
    routes?: ValidationSection;
    navigation?: ValidationSection;
    panels?: ValidationSection;
    features?: ValidationSection;
  };
}

export class RouteValidator {
  private validationId: string;
  private routes: Map<string, { handler?: unknown; accessible?: boolean }> = new Map();
  private navigation: Map<string, { target?: string; valid?: boolean }> = new Map();
  private panels: Map<string, { canRender?: boolean; error?: string }> = new Map();
  private features: Map<string, { enabled?: boolean; dependencies?: string[] }> = new Map();
  private logger: LogWriter;

  constructor(logger?: LogWriter) {
    this.validationId = this.generateValidationId();
    this.logger = logger || getLogger();
  }

  private generateValidationId(): string {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, "-").slice(0, -5);
    const random = Math.random().toString(36).substring(2, 8);
    return `VAL-${timestamp}-${random}`;
  }

  registerRoute(routePath: string, handler?: unknown): void {
    this.routes.set(routePath, { handler, accessible: false });
    this.logger.debug(LogCategory.ROUTE, `Route registered: ${routePath}`, { route: routePath });
  }

  validateRoute(routePath: string, accessible: boolean, issues?: string[]): void {
    const route = this.routes.get(routePath);
    if (!route) {
      this.registerRoute(routePath);
    }

    const r = this.routes.get(routePath)!;
    r.accessible = accessible;

    if (accessible) {
      this.logger.debug(LogCategory.ROUTE, `Route validated: ${routePath}`, { route: routePath, accessible });
    } else {
      this.logger.warn(LogCategory.ROUTE, `Route validation failed: ${routePath}`, {
        route: routePath,
        issues: issues?.join("; "),
      });
    }
  }

  registerNavigation(navId: string, target: string): void {
    this.navigation.set(navId, { target, valid: false });
    this.logger.debug(LogCategory.ROUTE, `Navigation registered: ${navId}`, { navId, target });
  }

  validateNavigation(navId: string, valid: boolean): void {
    const nav = this.navigation.get(navId);
    if (!nav) {
      this.logger.warn(LogCategory.ROUTE, `Navigation not found: ${navId}`, { navId });
      return;
    }

    nav.valid = valid;

    if (valid) {
      this.logger.debug(LogCategory.ROUTE, `Navigation validated: ${navId}`, { navId });
    } else {
      this.logger.warn(LogCategory.ROUTE, `Navigation validation failed: ${navId}`, {
        navId,
        target: nav.target,
      });
    }
  }

  registerPanel(panelId: string): void {
    this.panels.set(panelId, { canRender: false });
    this.logger.debug(LogCategory.PANEL, `Panel registered: ${panelId}`, { panelId });
  }

  validatePanel(panelId: string, canRender: boolean, error?: string): void {
    const panel = this.panels.get(panelId);
    if (!panel) {
      this.registerPanel(panelId);
    }

    const p = this.panels.get(panelId)!;
    p.canRender = canRender;
    p.error = error;

    if (canRender) {
      this.logger.debug(LogCategory.PANEL, `Panel validated: ${panelId}`, { panelId, canRender });
    } else {
      this.logger.warn(LogCategory.PANEL, `Panel validation failed: ${panelId}`, { panelId, error });
    }
  }

  registerFeature(featureId: string, dependencies?: string[]): void {
    this.features.set(featureId, { enabled: false, dependencies });
    this.logger.debug(LogCategory.ROUTE, `Feature registered: ${featureId}`, {
      featureId,
      dependencies: dependencies?.join(", "),
    });
  }

  enableFeature(featureId: string, enabled: boolean): void {
    const feature = this.features.get(featureId);
    if (!feature) {
      this.registerFeature(featureId);
    }

    const f = this.features.get(featureId)!;
    f.enabled = enabled;

    this.logger.debug(LogCategory.ROUTE, `Feature ${enabled ? "enabled" : "disabled"}: ${featureId}`, {
      featureId,
      enabled,
    });
  }

  validate(): ValidationResult {
    const routeIssues: ValidationIssue[] = [];
    for (const [route, data] of this.routes.entries()) {
      if (!data.handler) {
        routeIssues.push({
          resource: route,
          issue: "Missing handler",
          reason: "Route has no handler registered",
          severity: "error",
        });
      }
      if (!data.accessible) {
        routeIssues.push({
          resource: route,
          issue: "Route not accessible",
          reason: "Route failed accessibility check",
          severity: "error",
        });
      }
    }

    const navIssues: ValidationIssue[] = [];
    for (const [navId, data] of this.navigation.entries()) {
      if (!data.valid) {
        navIssues.push({
          resource: navId,
          issue: "Navigation validation failed",
          reason: `Navigation target '${data.target}' is not valid`,
          severity: "error",
        });
      }
    }

    const panelIssues: ValidationIssue[] = [];
    for (const [panelId, data] of this.panels.entries()) {
      if (!data.canRender) {
        panelIssues.push({
          resource: panelId,
          issue: "Panel cannot render",
          reason: data.error || "Unknown render error",
          severity: "error",
        });
      }
    }

    const featureIssues: ValidationIssue[] = [];
    for (const [featureId, data] of this.features.entries()) {
      if (!data.enabled) {
        featureIssues.push({
          resource: featureId,
          issue: "Feature not enabled",
          reason: "Feature is disabled",
          severity: "warn",
        });
      }
    }

    const routeSection: ValidationSection = {
      status: routeIssues.length === 0 ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      total: this.routes.size,
      healthy: this.routes.size - routeIssues.length,
      failed: routeIssues.length,
      issues: routeIssues,
    };

    const navSection: ValidationSection = {
      status: navIssues.length === 0 ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      total: this.navigation.size,
      healthy: this.navigation.size - navIssues.length,
      failed: navIssues.length,
      issues: navIssues,
    };

    const panelSection: ValidationSection = {
      status: panelIssues.length === 0 ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      total: this.panels.size,
      healthy: this.panels.size - panelIssues.length,
      failed: panelIssues.length,
      issues: panelIssues,
    };

    const featureSection: ValidationSection = {
      status: featureIssues.length === 0 ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      total: this.features.size,
      healthy: this.features.size - featureIssues.length,
      failed: featureIssues.length,
      issues: featureIssues,
    };

    const hasErrors = [routeSection, navSection, panelSection, featureSection].some((s) => s.status === ValidationStatus.FAILED);
    const overallStatus = hasErrors ? ValidationStatus.FAILED : ValidationStatus.PASSED;

    const result: ValidationResult = {
      validationId: this.validationId,
      timestamp: new Date().toISOString(),
      overallStatus,
      sections: {
        routes: this.routes.size > 0 ? routeSection : undefined,
        navigation: this.navigation.size > 0 ? navSection : undefined,
        panels: this.panels.size > 0 ? panelSection : undefined,
        features: this.features.size > 0 ? featureSection : undefined,
      },
    };

    this.logger.info(LogCategory.ROUTE, `Route validation complete: ${overallStatus}`, {
      validationId: this.validationId,
      routes: routeSection.total,
      routesFailed: routeSection.failed,
      panels: panelSection.total,
      panelsFailed: panelSection.failed,
      navigation: navSection.total,
      navigationFailed: navSection.failed,
    });

    return result;
  }

  getValidationId(): string {
    return this.validationId;
  }
}

export function createRouteValidator(logger?: LogWriter): RouteValidator {
  return new RouteValidator(logger);
}
