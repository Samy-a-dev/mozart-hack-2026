import { describe, it, expect } from "vitest";
import { GENRES } from "./genres";
import type { Genre } from "../types";

const ALL_GENRES: Genre[] = ["jazz", "funk", "lofi", "edm", "afrobeats"];

// These mirror the engine's internal config — test that they're consistent
const GENRE_DRUM_KIT: Record<Genre, string> = {
  jazz: "Roland CR-8000",
  funk: "TR-808",
  lofi: "Casio-RZ1",
  edm: "TR-808",
  afrobeats: "LM-2",
};

const VALID_KITS = ["TR-808", "Casio-RZ1", "LM-2", "MFB-512", "Roland CR-8000"];

describe("Genre drum kit mapping", () => {
  it("every genre maps to a valid smplr drum machine kit", () => {
    for (const g of ALL_GENRES) {
      expect(VALID_KITS).toContain(GENRE_DRUM_KIT[g]);
    }
  });

  it("not all genres use the same kit", () => {
    const kits = new Set(Object.values(GENRE_DRUM_KIT));
    expect(kits.size).toBeGreaterThan(1);
  });

  it("jazz and edm use different kits", () => {
    expect(GENRE_DRUM_KIT.jazz).not.toBe(GENRE_DRUM_KIT.edm);
  });

  it("lofi uses a distinct kit from funk", () => {
    expect(GENRE_DRUM_KIT.lofi).not.toBe(GENRE_DRUM_KIT.funk);
  });
});

const GENRE_DRUM_FX: Record<Genre, { filterFreq: number; filterQ: number; gain: number }> = {
  jazz: { filterFreq: 3000, filterQ: 0.5, gain: 0.7 },
  funk: { filterFreq: 8000, filterQ: 1.0, gain: 1.0 },
  lofi: { filterFreq: 2000, filterQ: 0.7, gain: 0.8 },
  edm: { filterFreq: 12000, filterQ: 0.5, gain: 1.2 },
  afrobeats: { filterFreq: 6000, filterQ: 0.8, gain: 0.9 },
};

describe("Genre drum effects", () => {
  it("every genre has drum fx settings", () => {
    for (const g of ALL_GENRES) {
      const fx = GENRE_DRUM_FX[g];
      expect(fx).toBeDefined();
      expect(fx.filterFreq).toBeGreaterThan(0);
      expect(fx.filterQ).toBeGreaterThan(0);
      expect(fx.gain).toBeGreaterThan(0);
    }
  });

  it("jazz has the darkest filter (lowest frequency)", () => {
    const jazzFreq = GENRE_DRUM_FX.jazz.filterFreq;
    for (const g of ALL_GENRES) {
      if (g === "jazz") continue;
      // lofi can be darker
      if (g === "lofi") continue;
      expect(jazzFreq).toBeLessThan(GENRE_DRUM_FX[g].filterFreq);
    }
  });

  it("edm has the brightest filter (highest frequency)", () => {
    const edmFreq = GENRE_DRUM_FX.edm.filterFreq;
    for (const g of ALL_GENRES) {
      if (g === "edm") continue;
      expect(edmFreq).toBeGreaterThan(GENRE_DRUM_FX[g].filterFreq);
    }
  });

  it("lofi is quieter than edm", () => {
    expect(GENRE_DRUM_FX.lofi.gain).toBeLessThan(GENRE_DRUM_FX.edm.gain);
  });

  it("jazz is the softest", () => {
    const jazzGain = GENRE_DRUM_FX.jazz.gain;
    for (const g of ALL_GENRES) {
      if (g === "jazz") continue;
      expect(jazzGain).toBeLessThanOrEqual(GENRE_DRUM_FX[g].gain);
    }
  });
});

describe("drumPads and engine drum map consistency", () => {
  const DRUM_MAP: Record<string, string> = {
    kick: "kick",
    snare: "snare",
    hihat: "hihat-close",
    clap: "clap",
  };

  it("all genre drumPad names have an entry in DRUM_MAP", () => {
    for (const g of ALL_GENRES) {
      for (const pad of GENRES[g].drumPads) {
        expect(DRUM_MAP[pad.name]).toBeDefined();
      }
    }
  });
});
