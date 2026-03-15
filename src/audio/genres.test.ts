import { describe, it, expect } from "vitest";
import { GENRES, DEFAULT_GENRE } from "./genres";
import type { Genre } from "../types";

const ALL_GENRES: Genre[] = ["jazz", "funk", "lofi", "edm", "afrobeats"];

describe("Genre configs", () => {
  it("has all 5 genres defined", () => {
    expect(Object.keys(GENRES)).toHaveLength(5);
    for (const g of ALL_GENRES) {
      expect(GENRES[g]).toBeDefined();
    }
  });

  it("default genre is jazz", () => {
    expect(DEFAULT_GENRE.genre).toBe("jazz");
  });
});

describe("drumPads per genre", () => {
  it("every genre has exactly 4 drum pads", () => {
    for (const g of ALL_GENRES) {
      expect(GENRES[g].drumPads).toHaveLength(4);
    }
  });

  it("every drum pad has name, label, and color", () => {
    for (const g of ALL_GENRES) {
      for (const pad of GENRES[g].drumPads) {
        expect(pad.name).toBeTruthy();
        expect(pad.label).toBeTruthy();
        expect(pad.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it("drum pad names map to valid drum machine sounds", () => {
    const validDrumNames = ["kick", "snare", "hihat", "clap"];
    for (const g of ALL_GENRES) {
      for (const pad of GENRES[g].drumPads) {
        expect(validDrumNames).toContain(pad.name);
      }
    }
  });

  it("genres have different drum pad labels", () => {
    const labelSets = ALL_GENRES.map((g) =>
      GENRES[g].drumPads.map((p) => p.label).sort().join(",")
    );
    // Not all genres should have identical labels
    const unique = new Set(labelSets);
    expect(unique.size).toBeGreaterThan(1);
  });

  it("jazz has genre-appropriate pad labels", () => {
    const labels = GENRES.jazz.drumPads.map((p) => p.label);
    expect(labels).toContain("BRUSH");
    expect(labels).toContain("RIDE");
  });

  it("edm has genre-appropriate pad labels", () => {
    const labels = GENRES.edm.drumPads.map((p) => p.label);
    expect(labels).toContain("OPEN HAT");
  });

  it("lofi has genre-appropriate pad labels", () => {
    const labels = GENRES.lofi.drumPads.map((p) => p.label);
    expect(labels).toContain("THUMP");
    expect(labels).toContain("SHAKER");
  });

  it("afrobeats has genre-appropriate pad labels", () => {
    const labels = GENRES.afrobeats.drumPads.map((p) => p.label);
    expect(labels).toContain("CLAVE");
  });
});

describe("synthDefaults per genre", () => {
  it("every genre has synthDefaults with all 4 controls", () => {
    for (const g of ALL_GENRES) {
      const d = GENRES[g].synthDefaults;
      expect(d).toBeDefined();
      expect(typeof d.filter).toBe("number");
      expect(typeof d.reverb).toBe("number");
      expect(typeof d.attack).toBe("number");
      expect(typeof d.delay).toBe("number");
    }
  });

  it("all synth default values are in 0-127 range", () => {
    for (const g of ALL_GENRES) {
      const d = GENRES[g].synthDefaults;
      for (const val of [d.filter, d.reverb, d.attack, d.delay]) {
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(127);
      }
    }
  });

  it("genres have different synth default profiles", () => {
    const profiles = ALL_GENRES.map((g) => {
      const d = GENRES[g].synthDefaults;
      return `${d.filter},${d.reverb},${d.attack},${d.delay}`;
    });
    const unique = new Set(profiles);
    expect(unique.size).toBe(5);
  });

  it("lofi has high reverb and dark filter", () => {
    const d = GENRES.lofi.synthDefaults;
    expect(d.reverb).toBeGreaterThanOrEqual(80);
    expect(d.filter).toBeLessThanOrEqual(50);
  });

  it("edm has bright filter and zero attack", () => {
    const d = GENRES.edm.synthDefaults;
    expect(d.filter).toBeGreaterThanOrEqual(100);
    expect(d.attack).toBeLessThanOrEqual(5);
  });

  it("jazz has warm reverb", () => {
    const d = GENRES.jazz.synthDefaults;
    expect(d.reverb).toBeGreaterThanOrEqual(60);
  });
});

describe("existing genre fields still intact", () => {
  it("every genre has valid bpm, key, scale, chords, scaleNotes", () => {
    for (const g of ALL_GENRES) {
      const config = GENRES[g];
      expect(config.bpm).toBeGreaterThan(0);
      expect(config.key).toBeTruthy();
      expect(config.scale).toBeTruthy();
      expect(config.chords.length).toBeGreaterThanOrEqual(3);
      expect(config.scaleNotes.length).toBeGreaterThanOrEqual(7);
      expect(config.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("every genre has instrument sound names", () => {
    for (const g of ALL_GENRES) {
      const config = GENRES[g];
      expect(config.bassSound).toBeTruthy();
      expect(config.synthSound).toBeTruthy();
      expect(config.guitarSound).toBeTruthy();
      expect(config.drumKit).toBeTruthy();
    }
  });
});
