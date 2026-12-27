import { describe, expect, it } from "vitest";
import { formatPhysimusHash, parsePhysimusHash } from "../src/navigation";

describe("Physimus tab navigation", () => {
  it("starts on Discover when no route is provided", () => {
    expect(parsePhysimusHash("")).toEqual({ page: "discover", labId: "projectile" });
  });

  it("parses every top-level page", () => {
    for (const page of ["discover", "learn", "sandbox"] as const) {
      expect(parsePhysimusHash(`#/${page}`).page).toBe(page);
    }
  });

  it("restores the selected laboratory from the URL", () => {
    expect(parsePhysimusHash("#/laboratory/collision")).toEqual({ page: "laboratory", labId: "collision" });
  });

  it("falls back safely for an unknown page or laboratory", () => {
    expect(parsePhysimusHash("#/unknown")).toEqual({ page: "discover", labId: "projectile" });
    expect(parsePhysimusHash("#/laboratory/not-a-lab")).toEqual({ page: "laboratory", labId: "projectile" });
  });

  it("formats laboratory routes and other pages consistently", () => {
    expect(formatPhysimusHash({ page: "laboratory", labId: "spring" })).toBe("#/laboratory/spring");
    expect(formatPhysimusHash({ page: "learn", labId: "spring" })).toBe("#/learn");
  });
});
