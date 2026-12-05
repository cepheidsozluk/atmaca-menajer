import type { Position } from '../types';

export const FORMATIONS: Array<[string, string[]]> = [
  [
    '4’lü savunma',
    [
      '4-4-2',
      '4-4-2 (Elmas / Baklava)',
      '4-4-1-1',
      '4-3-3',
      '4-3-3 (Atak)',
      '4-3-3 (Defansif)',
      '4-3-3 (Sahte 9)',
      '4-2-3-1',
      '4-2-2-2',
      '4-2-4',
      '4-1-4-1',
      '4-1-2-1-2',
      '4-1-3-2',
      '4-3-1-2',
      '4-3-2-1 (Noel Ağacı)',
      '4-5-1',
      '4-6-0',
    ],
  ],
  [
    '3’lü savunma',
    [
      '3-5-2',
      '3-4-3',
      '3-4-3 (Elmas)',
      '3-4-1-2',
      '3-4-2-1',
      '3-1-4-2',
      '3-2-4-1',
      '3-3-3-1',
      '3-3-1-3',
      '3-3-2-2',
      '3-5-1-1',
      '3-6-1',
      '3-2-5 (WM Dizilimi)',
    ],
  ],
  [
    '5’li savunma',
    ['5-3-2', '5-4-1', '5-2-3', '5-2-1-2', '5-2-2-1', '5-1-3-1', '5-1-2-2'],
  ],
  [
    'Tarihi ve klasik',
    [
      '2-3-5 (Piramit)',
      '2-3-2-3 (Metodo / WW)',
      '1-1-8',
      '1-2-7',
      '2-2-6',
      '3-2-2-3',
      '4-2-4 (Brezilya Ekolü)',
      '1-3-3-3 (Libero Sistemi)',
      '1-4-3-2',
    ],
  ],
];

const SPECIAL_LAYOUTS: Record<string, number[]> = {
  '4-4-2 (Elmas / Baklava)': [4, 1, 2, 1, 2],
  '3-4-3 (Elmas)': [3, 1, 2, 1, 3],
};

export interface FormationSlot {
  pos: Position;
  x: number;
  y: number;
}

const slotCache: Record<string, FormationSlot[]> = {};

export function getSlots(fm: string): FormationSlot[] {
  if (slotCache[fm]) return slotCache[fm];

  const matched = fm.match(/^[\d-]+/)?.[0];
  let rows = SPECIAL_LAYOUTS[fm] ?? (matched ? matched.split('-').map(Number) : [4, 3, 3]);
  let noForward = false;
  if (rows[rows.length - 1] === 0) {
    rows = rows.slice(0, -1);
    noForward = true;
  }

  const R = rows.length;
  const out: FormationSlot[] = [{ pos: 'K', x: 50, y: 90 }];

  rows.forEach((n, r) => {
    const y =
      (R === 1 ? 45 : 76 - (62 * r) / (R - 1)) +
      (/Atak/.test(fm) && r === R - 2 ? -5 : 0) +
      (/Defansif/.test(fm) && r === 1 ? 5 : 0);

    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 50 : 12 + (76 * i) / (n - 1);
      const edge = n >= 4 && (i === 0 || i === n - 1);
      const midIndex = r - 1;

      let pos: Position;
      if (r === 0) {
        pos = edge ? 'BEK' : 'STP';
      } else if (r === R - 1 && !noForward) {
        pos = n >= 4 ? (edge ? 'KNT' : 'FV') : n === 3 ? (i === 1 ? 'FV' : 'KNT') : 'FV';
      } else if (midIndex === 0) {
        pos = n >= 4 ? (edge ? 'KNT' : 'OS') : n === 3 ? (i === 1 ? 'DOS' : 'OS') : 'DOS';
      } else {
        pos = n >= 4 ? (edge ? 'KNT' : 'OS') : n === 3 ? (i === 1 ? 'OS' : 'KNT') : 'OS';
      }

      if (/Sahte 9/.test(fm) && r === R - 1 && i === (n - 1) / 2) {
        pos = 'OS';
      }

      out.push({ pos, x, y });
    }
  });

  slotCache[fm] = out;
  return out;
}
