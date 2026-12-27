/**
 * Moteur tarifaire (CCT Module 5). Fonction pure : aucune dépendance, testable seule.
 *
 *   recommandé = MAX(min_fare, arrondi50((base + km × per_km + min × per_min) × surge))
 *   plancher   = arrondi50(recommandé × (1 − max_discount / 100))
 *   plafond    = arrondi50(recommandé × 3.0)
 */

export interface FareInput {
  baseFareAoa: number;
  perKmAoa: number;
  perMinAoa: number;
  minFareAoa: number;
  distanceKm: number;
  durationMin: number;
  surgeMultiplier?: number;
  maxDiscountPercent?: number;
}

export interface FareQuote {
  recommendedAoa: number;
  minimumBidAoa: number;
  maximumBidAoa: number;
  currency: 'AOA';
}

const roundTo50 = (value: number): number => Math.round(value / 50) * 50;

export function computeFare(input: FareInput): FareQuote {
  const surge = input.surgeMultiplier ?? 1;
  const maxDiscount = input.maxDiscountPercent ?? 20;

  const numbers = [
    input.baseFareAoa,
    input.perKmAoa,
    input.perMinAoa,
    input.minFareAoa,
    input.distanceKm,
    input.durationMin,
    surge,
    maxDiscount,
  ];
  if (numbers.some((n) => !Number.isFinite(n))) {
    throw new RangeError('Paramètre tarifaire non numérique.');
  }
  if (input.distanceKm < 0 || input.durationMin < 0 || surge <= 0) {
    throw new RangeError('Distance, durée ou majoration invalide.');
  }
  if (maxDiscount < 0 || maxDiscount > 100) {
    throw new RangeError('Remise maximale hors bornes (0 à 100).');
  }

  const raw =
    (input.baseFareAoa + input.distanceKm * input.perKmAoa + input.durationMin * input.perMinAoa) *
    surge;
  const recommendedAoa = Math.max(input.minFareAoa, roundTo50(raw));

  return {
    recommendedAoa,
    minimumBidAoa: roundTo50(recommendedAoa * (1 - maxDiscount / 100)),
    maximumBidAoa: roundTo50(recommendedAoa * 3),
    currency: 'AOA',
  };
}
