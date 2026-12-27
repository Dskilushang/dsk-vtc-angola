import { computeFare } from './fare';

describe('computeFare (moteur tarifaire, CCT Module 5)', () => {
  // Catégorie « Económico » du seed : base 900, 380/km, 45/min, min 1800, remise 20 %
  const economico = {
    baseFareAoa: 900,
    perKmAoa: 380,
    perMinAoa: 45,
    minFareAoa: 1800,
    maxDiscountPercent: 20,
  };

  it('arrondit le tarif recommandé à 50 Kz (3 340 → 3 350)', () => {
    const q = computeFare({ ...economico, distanceKm: 5, durationMin: 12 });
    expect(q.recommendedAoa).toBe(3350);
  });

  it('calcule le plancher de négociation (-20 %) arrondi à 50 Kz', () => {
    const q = computeFare({ ...economico, distanceKm: 5, durationMin: 12 });
    expect(q.minimumBidAoa).toBe(2700);
  });

  it('calcule le plafond anti-erreur (x3)', () => {
    const q = computeFare({ ...economico, distanceKm: 5, durationMin: 12 });
    expect(q.maximumBidAoa).toBe(10050);
  });

  it("applique le tarif minimum sur une course très courte", () => {
    const q = computeFare({
      baseFareAoa: 400,
      perKmAoa: 220,
      perMinAoa: 25,
      minFareAoa: 800,
      distanceKm: 0.5,
      durationMin: 3,
    });
    expect(q.recommendedAoa).toBe(800);
  });

  it('applique la majoration de zone', () => {
    const q = computeFare({ ...economico, distanceKm: 5, durationMin: 12, surgeMultiplier: 1.5 });
    expect(q.recommendedAoa).toBe(5000);
  });

  it('refuse une valeur non numérique', () => {
    expect(() =>
      computeFare({ ...economico, baseFareAoa: NaN, distanceKm: 1, durationMin: 1 }),
    ).toThrow(RangeError);
  });

  it('refuse une distance négative', () => {
    expect(() => computeFare({ ...economico, distanceKm: -1, durationMin: 1 })).toThrow(RangeError);
  });
});
