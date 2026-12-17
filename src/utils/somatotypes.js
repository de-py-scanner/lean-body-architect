/**
 * Modular Somatotype Registry
 * v1.0 activates "meso_endomorph" (Powerhouse Hybrid Protocol from Nutrition Wiki).
 * v2.0+ profiles are structured here so switching / Heath-Carter determination can be enabled seamlessly.
 */

export const SOMATOTYPES = {
  meso_endomorph: {
    id: 'meso_endomorph',
    name: 'Powerhouse (Meso-Endomorph)',
    shortName: 'Meso-Endomorph',
    available: true,
    version: 'v1.0',
    description:
      'Hybrid aus hohem muskulärem Hypertrophie-Potenzial (Mesomorph) und effizienter Energiespeicherung (Endomorph). Nutzt Performance-based Carb- & Calorie-Cycling.',
    carbCyclingStrategy:
      'Trainingstage: High Carbs rund ums Trainingsfenster (+500 kcal Differenz). Ruhetage: Niedrigere Carbs, Fokus auf Insulinsensitivität & Regeneration.',
    proteinPerKgRange: [2.0, 2.2],
    fatPerKgRange: [0.7, 1.0],
    maxLeanBulkSurplus: 300,
    recommendedSurplusRange: [250, 300],
    trainingDayCalorieBonus: 500,
  },
  mesomorph: {
    id: 'mesomorph',
    name: 'Mesomorph (Performance & Lean Gain)',
    shortName: 'Mesomorph',
    available: false,
    version: 'v2.0 (geplant)',
    description:
      'Athletische Struktur mit effizienter Nährstoffpartitionierung. Standard-Richtwert: 30% P / 45% KH / 25% F.',
    carbCyclingStrategy: 'Moderates Kalorien-Cycling (+200 bis +400 kcal an Trainingstagen).',
    proteinPerKgRange: [2.0, 2.2],
    fatPerKgRange: [0.7, 0.9],
    maxLeanBulkSurplus: 400,
    recommendedSurplusRange: [200, 400],
    trainingDayCalorieBonus: 400,
  },
  endomorph: {
    id: 'endomorph',
    name: 'Endomorph (Metabolic Control)',
    shortName: 'Endomorph',
    available: false,
    version: 'v2.0 (geplant)',
    description:
      'Hohe Neigung zur Energiespeicherung. Fokus auf Insulin-Management, Carb-Timing ums Training und hohe Ballaststoffzufuhr.',
    carbCyclingStrategy: 'Strikte Carb-Konzentration ums Trainingsfenster, Low-Carb an Ruhetagen.',
    proteinPerKgRange: [2.2, 2.4],
    fatPerKgRange: [0.8, 1.1],
    maxLeanBulkSurplus: 200,
    recommendedSurplusRange: [100, 200],
    trainingDayCalorieBonus: 350,
  },
  ectomorph: {
    id: 'ectomorph',
    name: 'Ektomorph (High-Output Hardgainer)',
    shortName: 'Ektomorph',
    available: false,
    version: 'v2.0 (geplant)',
    description:
      'Schlanker Körperbau, hoher NEAT und schneller Stoffwechsel. Benötigt konstante hohe Kohlenhydratzufuhr.',
    carbCyclingStrategy: 'Konstanter Überschuss ohne aggressive Low-Carb-Ruhetage.',
    proteinPerKgRange: [1.8, 2.0],
    fatPerKgRange: [0.8, 1.0],
    maxLeanBulkSurplus: 500,
    recommendedSurplusRange: [300, 500],
    trainingDayCalorieBonus: 250,
  },
};

export const getSomatotype = (id = 'meso_endomorph') =>
  SOMATOTYPES[id] || SOMATOTYPES.meso_endomorph;

export const getAllSomatotypes = () => Object.values(SOMATOTYPES);
