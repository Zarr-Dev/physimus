export type PhysimusPage = "discover" | "laboratory" | "learn" | "sandbox";
export type PhysimusLabId = "projectile" | "mru" | "mrua" | "circular" | "energy" | "incline" | "collision" | "spring";
export type PhysimusRoute = { page: PhysimusPage; labId: PhysimusLabId };

const DEFAULT_ROUTE: PhysimusRoute = { page: "discover", labId: "projectile" };
const LAB_IDS = new Set<PhysimusLabId>(["projectile","mru","mrua","circular","energy","incline","collision","spring"]);
const PAGES = new Set<PhysimusPage>(["discover","laboratory","learn","sandbox"]);

export function parsePhysimusHash(hash: string): PhysimusRoute {
  const path = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const page = path[0] as PhysimusPage | undefined;
  if (!page || !PAGES.has(page)) return DEFAULT_ROUTE;
  if (page === "laboratory") {
    const labId = path[1] as PhysimusLabId | undefined;
    return { page, labId: labId && LAB_IDS.has(labId) ? labId : DEFAULT_ROUTE.labId };
  }
  return { page, labId: DEFAULT_ROUTE.labId };
}

export function formatPhysimusHash(route: PhysimusRoute): string {
  return route.page === "laboratory"
    ? `#/laboratory/${route.labId}`
    : `#/${route.page}`;
}
