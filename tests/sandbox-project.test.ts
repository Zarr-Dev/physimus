import { describe, expect, it } from "vitest";
import { createDefaultSandboxProject, parseSandboxProject } from "../src/sandboxProject";
import { compile, equationDimensionStatus } from "../src/PhysicsSandbox";

describe("Sandbox project persistence", () => {
  it("starts with two valid parametric equations rather than an empty editor", () => {
    const project = createDefaultSandboxProject();
    expect(project.rows).toHaveLength(2);
    expect(project.rows.every((row) => row.enabled && row.text.trim().length > 0)).toBe(true);
    expect(project.nextId).toBe(3);
    const compiled = compile(project.rows);
    expect(compiled).toHaveLength(2);
    expect(compiled.every((equation) => !equation.error)).toBe(true);
    expect(compiled.map(equationDimensionStatus)).toEqual(["valid", "valid"]);
    expect(parseSandboxProject(project)).toEqual(project);
  });

  it("round-trips a project with mechanical objects and custom variables", () => {
    const project = createDefaultSandboxProject();
    project.customVariables = { drag: 0.12, launchAngle: Math.PI / 4 };
    project.sceneObjects = [{
      id: 1, kind: "spring", x: 1.5, y: -2, mass: 2, radius: 0.6, stiffness: 35,
      angle: 0.2, length: 3, damping: 0.08, friction: 0.2, elasticity: 0.8,
      enabled: true, gravityEnabled: true, frictionEnabled: false, springEnabled: true,
      rotationEnabled: true, pinned: false, showLabel: true
    }];
    project.nextObjectId = 2;
    const restored = parseSandboxProject(JSON.parse(JSON.stringify(project)));
    expect(restored).toEqual(project);
  });

  it("rejects unknown formats, duplicate row IDs, and non-finite variables", () => {
    const project = createDefaultSandboxProject();
    expect(parseSandboxProject({ ...project, format: "other-format" })).toBeNull();
    expect(parseSandboxProject({ ...project, rows: [project.rows[0], { ...project.rows[1], id: 1 }] })).toBeNull();
    expect(parseSandboxProject({ ...project, customVariables: { bad: Number.NaN } })).toBeNull();
    expect(parseSandboxProject({ ...project, customVariables: JSON.parse('{"__proto__":1}') })).toBeNull();
  });

  it("rejects unsafe or inconsistent numerical ranges", () => {
    const project = createDefaultSandboxProject();
    expect(parseSandboxProject({ ...project, mass: -1 })).toBeNull();
    expect(parseSandboxProject({ ...project, view: { xmin: 2, xmax: 1, ymin: -1, ymax: 1 } })).toBeNull();
    expect(parseSandboxProject({ ...project, time: 20, duration: 10 })).toBeNull();
  });
});
