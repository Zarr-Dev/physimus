export type SandboxRow = { id: number; text: string; enabled: boolean };
export type SandboxObjectKind = "box" | "circle" | "spring" | "rope" | "pulley" | "wheel" | "beam" | "ramp" | "pendulum" | "mass";
export type SandboxMechanicalObject = {
  id: number; kind: SandboxObjectKind; x: number; y: number; mass: number; radius: number;
  stiffness: number; angle: number; length: number; damping: number; friction: number;
  elasticity: number; enabled: boolean; gravityEnabled: boolean; frictionEnabled: boolean;
  springEnabled: boolean; rotationEnabled: boolean; pinned: boolean; showLabel: boolean;
};
export type SandboxView = { xmin: number; xmax: number; ymin: number; ymax: number };
export type SandboxDisplayObject = "particle" | "ball" | "cart" | "satellite" | "rocket";
export type SandboxProject = {
  format: "physimus-sandbox-v1";
  rows: SandboxRow[];
  nextId: number;
  time: number;
  duration: number;
  mass: number;
  customVariables: Record<string, number>;
  gravity: number;
  amplitude: number;
  initialSpeed: number;
  angularSpeed: number;
  stiffness: number;
  phase: number;
  showGrid: boolean;
  showAxes: boolean;
  showTrail: boolean;
  showVelocity: boolean;
  showAcceleration: boolean;
  showForce: boolean;
  showWeight: boolean;
  showMomentum: boolean;
  showEnergy: boolean;
  showLabels: boolean;
  object: SandboxDisplayObject;
  sceneObjects: SandboxMechanicalObject[];
  nextObjectId: number;
  view: SandboxView;
  scale: number;
};

const OBJECT_KINDS = new Set<SandboxObjectKind>(["box","circle","spring","rope","pulley","wheel","beam","ramp","pendulum","mass"]);
const DISPLAY_OBJECTS = new Set<SandboxDisplayObject>(["particle","ball","cart","satellite","rocket"]);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isFiniteIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isPositiveId = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

export function createDefaultSandboxProject(): SandboxProject {
  return {
    format: "physimus-sandbox-v1",
    rows: [
      { id: 1, text: "x(t)=v0*cos(theta)*t", enabled: true },
      { id: 2, text: "y(t)=v0*sin(theta)*t-0.5*g*t^2", enabled: true }
    ],
    nextId: 3,
    time: 0,
    duration: 12,
    mass: 1,
    customVariables: {},
    gravity: 9.81,
    amplitude: 2,
    initialSpeed: 5,
    angularSpeed: 1,
    stiffness: 10,
    phase: Math.PI / 4,
    showGrid: true,
    showAxes: true,
    showTrail: true,
    showVelocity: true,
    showAcceleration: true,
    showForce: false,
    showWeight: true,
    showMomentum: true,
    showEnergy: true,
    showLabels: true,
    object: "particle",
    sceneObjects: [],
    nextObjectId: 1,
    view: { xmin: -10, xmax: 10, ymin: -10, ymax: 10 },
    scale: 1
  };
}

/** Validate imported or autosaved data before allowing it to reach React state. */
export function parseSandboxProject(value: unknown): SandboxProject | null {
  if (!isRecord(value) || value.format !== "physimus-sandbox-v1") return null;

  if (!Array.isArray(value.rows) || value.rows.length < 1 || value.rows.length > 80) return null;
  const rowIds = new Set<number>();
  const rows: SandboxRow[] = [];
  for (const raw of value.rows) {
    if (!isRecord(raw) || !isPositiveId(raw.id) || rowIds.has(raw.id) ||
        typeof raw.text !== "string" || raw.text.length > 1000 || !isBoolean(raw.enabled)) return null;
    rowIds.add(raw.id);
    rows.push({ id: raw.id, text: raw.text, enabled: objectFlags.enabled });
  }
  if (!isPositiveId(value.nextId) || value.nextId <= Math.max(...rowIds)) return null;

  const scalarBounds: Record<string, [number, number]> = {
    time: [0, 120], duration: [1, 120], mass: [0.01, 10000], gravity: [0, 1000],
    amplitude: [0, 1000], initialSpeed: [-1000, 1000], angularSpeed: [-100, 100],
    stiffness: [0, 100000], phase: [-628.32, 628.32], scale: [0.2, 12]
  };
  const scalars: Record<string, number> = {};
  for (const [key, [min, max]] of Object.entries(scalarBounds)) {
    if (!isFiniteIn(value[key], min, max)) return null;
    scalars[key] = value[key];
  }
  if (scalars.time > scalars.duration) return null;

  if (!isRecord(value.customVariables) || Object.keys(value.customVariables).length > 50) return null;
  const customVariables: Record<string, number> = {};
  for (const [key, numberValue] of Object.entries(value.customVariables)) {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(key) || ["__proto__","constructor","prototype"].includes(key) || !isFiniteIn(numberValue, -1e9, 1e9)) return null;
    customVariables[key] = numberValue;
  }

  const displayFlags = ["showGrid","showAxes","showTrail","showVelocity","showAcceleration","showForce","showWeight","showMomentum","showEnergy","showLabels"] as const;
  const displayValues = {} as Record<(typeof displayFlags)[number], boolean>;
  for (const key of displayFlags) {
    if (!isBoolean(value[key])) return null;
    displayValues[key] = value[key];
  }
  if (typeof value.object !== "string" || !DISPLAY_OBJECTS.has(value.object as SandboxDisplayObject)) return null;

  if (!Array.isArray(value.sceneObjects) || value.sceneObjects.length > 100) return null;
  const objectIds = new Set<number>();
  const sceneObjects: SandboxMechanicalObject[] = [];
  for (const raw of value.sceneObjects) {
    if (!isRecord(raw) || !isPositiveId(raw.id) || objectIds.has(raw.id) ||
        typeof raw.kind !== "string" || !OBJECT_KINDS.has(raw.kind as SandboxObjectKind)) return null;
    objectIds.add(raw.id);
    const numericBounds: Record<string, [number, number]> = {
      x: [-1e4, 1e4], y: [-1e4, 1e4], mass: [0.01, 1e4], radius: [0.05, 100],
      stiffness: [0, 1e5], angle: [-Math.PI * 8, Math.PI * 8], length: [0.1, 100],
      damping: [0, 1], friction: [0, 2], elasticity: [0, 1]
    };
    const numbers: Record<string, number> = {};
    for (const [key, [min, max]] of Object.entries(numericBounds)) {
      if (!isFiniteIn(raw[key], min, max)) return null;
      numbers[key] = raw[key];
    }
    const boolKeys = ["enabled","gravityEnabled","frictionEnabled","springEnabled","rotationEnabled","pinned","showLabel"] as const;
    const objectFlags = {} as Record<(typeof boolKeys)[number], boolean>;
    for (const key of boolKeys) {
      if (!isBoolean(raw[key])) return null;
      objectFlags[key] = raw[key];
    }
    sceneObjects.push({
      id: raw.id, kind: raw.kind as SandboxObjectKind,
      x: numbers.x, y: numbers.y, mass: numbers.mass, radius: numbers.radius,
      stiffness: numbers.stiffness, angle: numbers.angle, length: numbers.length,
      damping: numbers.damping, friction: numbers.friction, elasticity: numbers.elasticity,
      enabled: objectFlags.enabled, gravityEnabled: objectFlags.gravityEnabled, frictionEnabled: objectFlags.frictionEnabled,
      springEnabled: objectFlags.springEnabled, rotationEnabled: objectFlags.rotationEnabled,
      pinned: objectFlags.pinned, showLabel: objectFlags.showLabel
    });
  }
  if (!isPositiveId(value.nextObjectId) || value.nextObjectId <= Math.max(0, ...objectIds)) return null;

  if (!isRecord(value.view) ||
      !isFiniteIn(value.view.xmin, -1e6, 1e6) || !isFiniteIn(value.view.xmax, -1e6, 1e6) ||
      !isFiniteIn(value.view.ymin, -1e6, 1e6) || !isFiniteIn(value.view.ymax, -1e6, 1e6) ||
      value.view.xmin >= value.view.xmax || value.view.ymin >= value.view.ymax) return null;

  return {
    format: "physimus-sandbox-v1", rows, nextId: value.nextId,
    time: scalars.time, duration: scalars.duration, mass: scalars.mass,
    customVariables, gravity: scalars.gravity, amplitude: scalars.amplitude,
    initialSpeed: scalars.initialSpeed, angularSpeed: scalars.angularSpeed,
    stiffness: scalars.stiffness, phase: scalars.phase,
    showGrid: displayValues.showGrid, showAxes: displayValues.showAxes, showTrail: displayValues.showTrail,
    showVelocity: displayValues.showVelocity, showAcceleration: displayValues.showAcceleration,
    showForce: displayValues.showForce, showWeight: displayValues.showWeight, showMomentum: displayValues.showMomentum,
    showEnergy: displayValues.showEnergy, showLabels: displayValues.showLabels,
    object: value.object as SandboxDisplayObject,
    sceneObjects, nextObjectId: value.nextObjectId,
    view: { xmin: value.view.xmin, xmax: value.view.xmax, ymin: value.view.ymin, ymax: value.view.ymax },
    scale: scalars.scale
  };
}
