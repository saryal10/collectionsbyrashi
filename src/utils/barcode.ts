import { Category } from '../types';

/**
 * ISO/IEC 15417 Code 128B encoding table (values 0..106).
 * Each string is 6 alternating bar/space module widths (except 106 Stop = 7).
 */
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

const START_CODE_B = 104;
const START_CODE_C = 105;
const STOP_CODE = 106;

export interface EncodedBarcode {
  value: string;
  checksum: number;
  bars: Array<{ x: number; width: number }>;
  totalModules: number;
}

function buildBarsFromSymbols(symbolValues: number[]): {
  bars: Array<{ x: number; width: number }>;
  totalModules: number;
} {
  const quietZoneModules = 10;
  let cursor = quietZoneModules;
  const bars: Array<{ x: number; width: number }> = [];

  for (const symbol of symbolValues) {
    const pattern = CODE128_PATTERNS[symbol];
    for (let j = 0; j < pattern.length; j++) {
      const moduleWidth = Number(pattern[j]);
      // Even index in pattern is a bar (black), odd is a space (white)
      if (j % 2 === 0) {
        bars.push({ x: cursor, width: moduleWidth });
      }
      cursor += moduleWidth;
    }
  }

  return {
    bars,
    totalModules: cursor + quietZoneModules,
  };
}

/**
 * Encodes an ASCII string (char codes 32..126) into Code 128B bars with quiet zones.
 */
export function encodeCode128B(rawValue: string): EncodedBarcode {
  const sanitized = rawValue.replace(/[^\x20-\x7E]/g, '').trim() || 'CBR-0000';
  const symbolValues: number[] = [START_CODE_B];
  let weightedSum = START_CODE_B;

  for (let i = 0; i < sanitized.length; i++) {
    const code = sanitized.charCodeAt(i) - 32;
    symbolValues.push(code);
    weightedSum += code * (i + 1);
  }

  const checksum = weightedSum % 103;
  symbolValues.push(checksum);
  symbolValues.push(STOP_CODE);

  const { bars, totalModules } = buildBarsFromSymbols(symbolValues);
  return {
    value: sanitized,
    checksum,
    bars,
    totalModules,
  };
}

/**
 * Uses compact Code 128C (2 digits per symbol) for even-length numeric barcodes (>= 4 digits)
 * and falls back to Code 128B for alphanumeric codes. Produces wider, more camera-scannable bars.
 */
export function encodeCode128Optimal(rawValue: string): EncodedBarcode {
  const sanitized = rawValue.replace(/[^\x20-\x7E]/g, '').trim() || 'CBR-0000';
  if (/^\d{4,}$/.test(sanitized) && sanitized.length % 2 === 0) {
    const symbolValues: number[] = [START_CODE_C];
    let weightedSum = START_CODE_C;
    let position = 1;

    for (let i = 0; i < sanitized.length; i += 2) {
      const pairCode = Number(sanitized.slice(i, i + 2));
      symbolValues.push(pairCode);
      weightedSum += pairCode * position;
      position += 1;
    }

    const checksum = weightedSum % 103;
    symbolValues.push(checksum);
    symbolValues.push(STOP_CODE);

    const { bars, totalModules } = buildBarsFromSymbols(symbolValues);
    return {
      value: sanitized,
      checksum,
      bars,
      totalModules,
    };
  }

  return encodeCode128B(sanitized);
}

const DEFAULT_CATEGORY_PREFIX: Record<string, string> = {
  'Nepali Clothing': 'NCL',
  'Pashmina & Shawls': 'PSH',
  Handicrafts: 'HND',
  'Singing Bowls': 'SGB',
  Jewelry: 'JWL',
};

export function getCategoryPrefix(category: Category): string {
  const known = DEFAULT_CATEGORY_PREFIX[category];
  if (known) return known;
  const letters = category.replace(/[^A-Za-z]/g, '').toUpperCase();
  if (letters.length >= 3) return letters.slice(0, 3);
  return (letters + 'CBR').slice(0, 3);
}

export function generateUniqueSku(category: Category, existingSkus: string[]): string {
  const prefix = getCategoryPrefix(category);
  const existingSet = new Set(existingSkus.map((s) => s.toUpperCase()));
  let seq = 101;
  while (existingSet.has(`CBR-${prefix}-${seq}`)) {
    seq += 1;
  }
  return `CBR-${prefix}-${seq}`;
}

export function generateUniqueBarcode(existingBarcodes: string[]): string {
  const existingSet = new Set(existingBarcodes);
  // Deterministic prefix 890128 (Nepal/Boutique range style) + 6 digits
  let counter = 100101 + existingBarcodes.length * 7;
  while (existingSet.has(`890128${counter}`)) {
    counter += 1;
  }
  return `890128${counter}`;
}
