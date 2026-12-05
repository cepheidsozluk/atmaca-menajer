import type { CardDef, Position, RarityName } from '../types';

export interface OutfieldStats {
  pac: number;
  sho: number;
  pas: number;
  dri: number;
  def: number;
  phy: number;
}

export interface GoalkeeperStats {
  div: number;
  han: number;
  kic: number;
  ref: number;
  spd: number;
  pos: number;
}

export type CardStatsInput = OutfieldStats | GoalkeeperStats;

export interface CardInput {
  id: number;
  name: string;
  pos: Position;
  rarity: RarityName;
  img?: string | null;
  stats: CardStatsInput;
  extraStats?: Record<string, number>;
  meta?: {
    number?: number;
    trait?: string;
    bio?: string;
  };
}

export const RARITY_NAMES = ['N', 'R', 'SR', 'SSR', 'UR'] as const;

export const RARITY_TO_INDEX: Record<RarityName, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
};

const BUNDLED_IMAGE_URLS = import.meta.glob<string>(
  '/src/assets/images/*.{png,jpg,jpeg,webp,avif}',
  { eager: true, import: 'default' },
);

const BUNDLED_BY_BASENAME: Record<string, string> = Object.fromEntries(
  Object.entries(BUNDLED_IMAGE_URLS).map(([fullPath, url]) => [
    fullPath.split('/').pop() || fullPath,
    url,
  ]),
);

export function resolveCardImage(img?: string | null): string | null {
  if (!img) return null;
  const trimmed = img.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return BUNDLED_BY_BASENAME[trimmed] ?? `/cards/${trimmed}`;
}

function normalizeStats(
  stats: CardStatsInput,
): [number, number, number, number, number, number] {
  if ('div' in stats) {
    return [stats.div, stats.han, stats.kic, stats.ref, stats.spd, stats.pos];
  }
  return [stats.pac, stats.sho, stats.pas, stats.dri, stats.def, stats.phy];
}

export function createCard(input: CardInput): CardDef {
  return {
    id: input.id,
    n: input.name,
    p: input.pos,
    r: RARITY_TO_INDEX[input.rarity],
    s: normalizeStats(input.stats),
    img: resolveCardImage(input.img),
    extraStats: input.extraStats,
    meta: input.meta,
  };
}

/**
 * Çaykur Rizespor Kart Kataloğu:
 * - UR / SSR / SR: Kulüp tarihinin efsaneleri, taraftar sevgilileri ve beğenilen yıldızlar.
 * - R / N: Rotasyon, genç akademi ve çok konuşulmayan Rizespor oyuncuları.
 */
export const CARD_CATALOG: CardInput[] = [
  // ========================
  // UR (6) — RİZESPOR EFSANELERİ
  // ========================
  {
    id: 19,
    name: 'Vedat Muriqi',
    pos: 'FV',
    rarity: 'UR',
    stats: { pac: 82, sho: 92, pas: 78, dri: 84, def: 46, phy: 93 },
    extraStats: { 'Kafa Vuruşu': 94, Bitiricilik: 92 },
    meta: { number: 94, trait: 'Hava Hakimiyeti', bio: 'Rize formasıyla Süper Lig gol krallığına yürüyen gol makinesi.' },
  },
  {
    id: 20,
    name: 'Joel Pohjanpalo',
    pos: 'FV',
    rarity: 'UR',
    stats: { pac: 83, sho: 91, pas: 76, dri: 84, def: 42, phy: 86 },
    extraStats: { CezaSahası: 93, Soğukkanlılık: 91 },
    meta: { number: 10, trait: '4 Gollü Gece', bio: 'Tek maçta 4 gol atarak Rize tarihine adını kazıyan Fin golcü.' },
  },
  {
    id: 21,
    name: 'Ali Adnan Kadhim',
    pos: 'BEK',
    rarity: 'UR',
    stats: { pac: 88, sho: 84, pas: 87, dri: 86, def: 82, phy: 85 },
    extraStats: { Frikik: 92, Orta: 89 },
    meta: { number: 53, trait: 'Füzeci Sol Bek', bio: 'Ölümcül frikikleri ve bindirmeleriyle Rize’den Avrupa’ya uzanan ikon.' },
  },
  {
    id: 22,
    name: 'Braian Samudio',
    pos: 'KNT',
    rarity: 'UR',
    stats: { pac: 90, sho: 86, pas: 81, dri: 88, def: 52, phy: 84 },
    extraStats: { Çalışkanlık: 92, Plase: 87 },
    meta: { number: 18, trait: 'Karadeniz Savaşçısı', bio: 'Uzun yıllar Rizespor hücumunun dinamosu olmuş taraftar sevgilisi.' },
  },
  {
    id: 38,
    name: 'Milan Škoda',
    pos: 'FV',
    rarity: 'UR',
    stats: { pac: 79, sho: 91, pas: 75, dri: 81, def: 45, phy: 91 },
    extraStats: { 'Kafa Vuruşu': 93, Penaltı: 90 },
    meta: { number: 29, trait: 'Ceza Sahası Kralı', bio: 'Süper Lig’de Rizespor’u sırtlayan unutulmaz Çek golcü.' },
  },
  {
    id: 39,
    name: 'Gedson Fernandes',
    pos: 'OS',
    rarity: 'UR',
    stats: { pac: 86, sho: 79, pas: 87, dri: 91, def: 78, phy: 83 },
    extraStats: { Baskı: 91, Dribling: 91 },
    meta: { number: 83, trait: 'Dinamo Maestro', bio: 'Kiralık döneminde Rize orta sahasına sınıf atlatan Portekizli yıldız.' },
  },

  // ========================
  // SSR (13) — TARAFTARIN SEVGİLİSİ & İZ BIRAKANLAR
  // ========================
  {
    id: 23,
    name: 'Fernando Boldrin',
    pos: 'OS',
    rarity: 'SSR',
    stats: { pac: 80, sho: 82, pas: 88, dri: 89, def: 58, phy: 72 },
    extraStats: { Falso: 88, Vizyon: 89 },
    meta: { number: 10, trait: 'Maestro', bio: 'Teknik becerisi ve kilit paslarıyla Rizespor’a sınıf atlatan oyun kurucu.' },
  },
  {
    id: 2,
    name: 'Ibrahim Olawoyin',
    pos: 'OS',
    rarity: 'SSR',
    stats: { pac: 86, sho: 79, pas: 85, dri: 88, def: 64, phy: 78 },
    extraStats: { Çalım: 89, Denge: 87 },
    meta: { number: 10, trait: 'Bilek Ustası', bio: 'Hızı ve driblingleriyle tribünleri ayağa kaldıran orta saha yıldızı.' },
  },
  {
    id: 24,
    name: 'Leonard Kweuke',
    pos: 'FV',
    rarity: 'SSR',
    stats: { pac: 79, sho: 87, pas: 70, dri: 78, def: 44, phy: 94 },
    extraStats: { ŞutGücü: 92, Denge: 90 },
    meta: { number: 9, trait: 'Demir Tank', bio: 'Fiziksel gücü ve Rize sevgisiyle hafızalara kazınan unutulmaz forvet.' },
  },
  {
    id: 25,
    name: 'Emirhan Topçu',
    pos: 'STP',
    rarity: 'SSR',
    stats: { pac: 78, sho: 52, pas: 76, dri: 72, def: 86, phy: 84 },
    extraStats: { Müdahale: 87, Liderlik: 85 },
    meta: { number: 53, trait: 'Altyapı Gururu', bio: 'Rizespor altyapısından yetişip kaptanlığa yükselen sol ayaklı stoper.' },
  },
  {
    id: 26,
    name: 'Muhammed Abarhun',
    pos: 'STP',
    rarity: 'SSR',
    stats: { pac: 74, sho: 46, pas: 70, dri: 66, def: 87, phy: 86 },
    extraStats: { Markaj: 88, Cesaret: 95 },
    meta: { number: 24, trait: 'Unutulmaz Yürek', bio: 'Mücadelesi ve karakteriyle Rizespor taraftarının kalbinde yaşayan stoper.' },
  },
  {
    id: 27,
    name: 'Yahia Fofana',
    pos: 'K',
    rarity: 'SSR',
    stats: { div: 85, han: 83, kic: 78, ref: 86, spd: 58, pos: 84 },
    extraStats: { PenaltıRefleksi: 86 },
    meta: { number: 1, trait: 'Kedi Refleks', bio: 'Kritik kurtarışlarıyla kaleye güven veren duvar.' },
  },
  {
    id: 28,
    name: 'Hasan Vezir',
    pos: 'KNT',
    rarity: 'SSR',
    stats: { pac: 87, sho: 85, pas: 80, dri: 86, def: 42, phy: 78 },
    extraStats: { Vole: 88 },
    meta: { number: 11, trait: 'Rizeli Efsane', bio: 'Rize’nin yetiştirdiği ve Rizespor forması giymiş efsane hücumcu.' },
  },
  {
    id: 40,
    name: 'Deniz Kadah',
    pos: 'FV',
    rarity: 'SSR',
    stats: { pac: 81, sho: 86, pas: 74, dri: 81, def: 42, phy: 83 },
    extraStats: { Bitiricilik: 87, Çalışkanlık: 85 },
    meta: { number: 9, trait: 'El Kurdo', bio: 'Süper Lig’deki kritik golleriyle Rize taraftarının kalbinde yer eden forvet.' },
  },
  {
    id: 41,
    name: 'Loïc Rémy',
    pos: 'FV',
    rarity: 'SSR',
    stats: { pac: 84, sho: 86, pas: 76, dri: 83, def: 40, phy: 78 },
    extraStats: { Plase: 88, Tecrübe: 90 },
    meta: { number: 7, trait: 'Klas Bitirici', bio: 'Kariyerindeki yıldız tecrübesini Rize formasında gollerle süsleyen Fransız.' },
  },
  {
    id: 42,
    name: 'Gökhan Gönül',
    pos: 'BEK',
    rarity: 'SSR',
    stats: { pac: 77, sho: 64, pas: 83, dri: 80, def: 83, phy: 79 },
    extraStats: { Liderlik: 91, Dayanıklılık: 86 },
    meta: { number: 77, trait: 'Tecrübeli Kaptan', bio: 'Türk futbolunun efsane sağ beki; kaptanlık yaptığı Rize’de kariyerini taçlandırdı.' },
  },
  {
    id: 43,
    name: 'Florin Cernat',
    pos: 'OS',
    rarity: 'SSR',
    stats: { pac: 75, sho: 81, pas: 87, dri: 85, def: 52, phy: 68 },
    extraStats: { DuranTop: 89, AraPas: 88 },
    meta: { number: 10, trait: 'İnce Bilek', bio: 'Süper Lig’e çıkış sezonunda oyuna zekâ katan Rumen 10 numara.' },
  },
  {
    id: 44,
    name: 'Kürşat Duymuş',
    pos: 'STP',
    rarity: 'SSR',
    stats: { pac: 74, sho: 48, pas: 71, dri: 64, def: 85, phy: 85 },
    extraStats: { PozisyonAlma: 87, Liderlik: 86 },
    meta: { number: 5, trait: 'Savunma Kaptanı', bio: 'İki farklı dönemde Rizespor savunmasının bel kemiği olmuş eski millî stoper.' },
  },
  {
    id: 45,
    name: 'Serkan Kırıntılı',
    pos: 'K',
    rarity: 'SSR',
    stats: { div: 84, han: 83, kic: 76, ref: 85, spd: 51, pos: 84 },
    extraStats: { BireBir: 86 },
    meta: { number: 1, trait: 'Sağlam Eldiven', bio: 'Tecrübesi ve kritik kurtarışlarıyla Rize kalesinde iz bırakan file bekçisi.' },
  },

  // ========================
  // SR (18) — BEĞENİLEN & GÜÇLÜ İLK 11 OYUNCULARI
  // ========================
  {
    id: 1,
    name: 'Ali Sowe',
    pos: 'FV',
    rarity: 'SR',
    stats: { pac: 81, sho: 80, pas: 68, dri: 77, def: 38, phy: 82 },
    meta: { number: 90, trait: 'Sırtı Dönük Oyun' },
  },
  {
    id: 3,
    name: 'Dal Varešanović',
    pos: 'OS',
    rarity: 'SR',
    stats: { pac: 77, sho: 78, pas: 80, dri: 81, def: 58, phy: 72 },
    meta: { number: 11, trait: 'Uzaktan Şut' },
  },
  {
    id: 4,
    name: 'Casper Höjer',
    pos: 'BEK',
    rarity: 'SR',
    stats: { pac: 79, sho: 66, pas: 80, dri: 76, def: 77, phy: 77 },
    meta: { number: 27, trait: 'Adrese Teslim Orta' },
  },
  {
    id: 5,
    name: 'Qazim Laçi',
    pos: 'DOS',
    rarity: 'SR',
    stats: { pac: 74, sho: 68, pas: 79, dri: 77, def: 79, phy: 80 },
    meta: { number: 20, trait: 'Pres Ustası' },
  },
  {
    id: 8,
    name: 'Gökhan Akkan',
    pos: 'K',
    rarity: 'SR',
    stats: { div: 79, han: 77, kic: 73, ref: 80, spd: 52, pos: 78 },
    meta: { number: 1, trait: 'Tecrübeli Eldiven' },
  },
  {
    id: 9,
    name: 'Khusniddin Alikulov',
    pos: 'STP',
    rarity: 'SR',
    stats: { pac: 75, sho: 46, pas: 68, dri: 64, def: 80, phy: 81 },
    meta: { number: 2, trait: 'Sert Savunma' },
  },
  {
    id: 29,
    name: 'M. Taha Şahin',
    pos: 'BEK',
    rarity: 'SR',
    stats: { pac: 82, sho: 60, pas: 76, dri: 77, def: 75, phy: 75 },
    meta: { number: 37, trait: 'Dinamo Sağ Bek' },
  },
  {
    id: 30,
    name: 'Attila Mocsi',
    pos: 'STP',
    rarity: 'SR',
    stats: { pac: 71, sho: 44, pas: 70, dri: 64, def: 80, phy: 82 },
    meta: { number: 4, trait: 'Hava Topu Duvarı' },
  },
  {
    id: 46,
    name: 'Yannick Bolasie',
    pos: 'KNT',
    rarity: 'SR',
    stats: { pac: 86, sho: 74, pas: 76, dri: 85, def: 42, phy: 76 },
    meta: { number: 7, trait: 'Çalım Makinesi' },
  },
  {
    id: 47,
    name: 'Dario Melnjak',
    pos: 'BEK',
    rarity: 'SR',
    stats: { pac: 81, sho: 66, pas: 78, dri: 76, def: 77, phy: 78 },
    meta: { number: 23, trait: 'Sol Koridor Motoru' },
  },
  {
    id: 48,
    name: 'Mykola Morozyuk',
    pos: 'BEK',
    rarity: 'SR',
    stats: { pac: 78, sho: 70, pas: 80, dri: 76, def: 75, phy: 74 },
    meta: { number: 15, trait: 'Kaptan Ortaları' },
  },
  {
    id: 49,
    name: 'Montassar Talbi',
    pos: 'STP',
    rarity: 'SR',
    stats: { pac: 76, sho: 44, pas: 72, dri: 66, def: 81, phy: 81 },
    meta: { number: 3, trait: 'Soğukkanlı Stoper' },
  },
  {
    id: 50,
    name: 'Orhan Ovacıklı',
    pos: 'BEK',
    rarity: 'SR',
    stats: { pac: 77, sho: 58, pas: 74, dri: 73, def: 77, phy: 77 },
    meta: { number: 28, trait: 'Sadık Kaptan' },
  },
  {
    id: 51,
    name: 'Aminu Umar',
    pos: 'KNT',
    rarity: 'SR',
    stats: { pac: 87, sho: 73, pas: 72, dri: 81, def: 44, phy: 73 },
    meta: { number: 7, trait: 'Sürat Patlaması' },
  },
  {
    id: 52,
    name: 'Oğulcan Çağlayan',
    pos: 'KNT',
    rarity: 'SR',
    stats: { pac: 83, sho: 77, pas: 73, dri: 79, def: 42, phy: 74 },
    meta: { number: 17, trait: 'Çapraz Koşu' },
  },
  {
    id: 53,
    name: 'Uche Kalu',
    pos: 'FV',
    rarity: 'SR',
    stats: { pac: 82, sho: 79, pas: 66, dri: 75, def: 38, phy: 80 },
    meta: { number: 9, trait: 'Yükseliş Golcüsü' },
  },
  {
    id: 54,
    name: 'Amedej Vetrih',
    pos: 'DOS',
    rarity: 'SR',
    stats: { pac: 72, sho: 66, pas: 77, dri: 74, def: 78, phy: 80 },
    meta: { number: 66, trait: 'Orta Saha Sigortası' },
  },
  {
    id: 55,
    name: 'Ousman Jallow',
    pos: 'FV',
    rarity: 'SR',
    stats: { pac: 83, sho: 78, pas: 66, dri: 76, def: 38, phy: 76 },
    meta: { number: 99, trait: 'Fırsatçı' },
  },

  // ========================
  // R (20) — ROTASYON & DAHA AZ KONUŞULAN RİZESPOR OYUNCULARI
  // ========================
  {
    id: 6,
    name: 'Halil İbrahim Pehlivan',
    pos: 'BEK',
    rarity: 'R',
    stats: { pac: 74, sho: 52, pas: 70, dri: 70, def: 72, phy: 74 },
  },
  {
    id: 7,
    name: 'Mithat Pala',
    pos: 'DOS',
    rarity: 'R',
    stats: { pac: 72, sho: 60, pas: 72, dri: 72, def: 73, phy: 76 },
  },
  {
    id: 16,
    name: 'Taylan Antalyalı',
    pos: 'DOS',
    rarity: 'R',
    stats: { pac: 66, sho: 62, pas: 75, dri: 72, def: 74, phy: 74 },
  },
  {
    id: 17,
    name: 'Can Bozdoğan',
    pos: 'OS',
    rarity: 'R',
    stats: { pac: 72, sho: 66, pas: 75, dri: 76, def: 64, phy: 68 },
  },
  {
    id: 31,
    name: 'Tarık Çetin',
    pos: 'K',
    rarity: 'R',
    stats: { div: 74, han: 73, kic: 70, ref: 75, spd: 48, pos: 73 },
  },
  {
    id: 32,
    name: 'Zafer Görgen',
    pos: 'K',
    rarity: 'R',
    stats: { div: 73, han: 72, kic: 69, ref: 74, spd: 47, pos: 72 },
  },
  {
    id: 33,
    name: 'Modibo Sagnan',
    pos: 'STP',
    rarity: 'R',
    stats: { pac: 72, sho: 42, pas: 64, dri: 62, def: 74, phy: 78 },
  },
  {
    id: 34,
    name: 'Emrecan Bulut',
    pos: 'KNT',
    rarity: 'R',
    stats: { pac: 79, sho: 69, pas: 68, dri: 76, def: 42, phy: 68 },
  },
  {
    id: 56,
    name: 'Godfrey Oboabona',
    pos: 'STP',
    rarity: 'R',
    stats: { pac: 71, sho: 42, pas: 64, dri: 60, def: 75, phy: 78 },
  },
  {
    id: 57,
    name: 'Ludovic Sylvestre',
    pos: 'OS',
    rarity: 'R',
    stats: { pac: 70, sho: 66, pas: 75, dri: 74, def: 66, phy: 72 },
  },
  {
    id: 58,
    name: 'Charles Itandje',
    pos: 'K',
    rarity: 'R',
    stats: { div: 74, han: 73, kic: 69, ref: 75, spd: 46, pos: 74 },
  },
  {
    id: 59,
    name: 'Marwane Saadane',
    pos: 'DOS',
    rarity: 'R',
    stats: { pac: 68, sho: 58, pas: 72, dri: 69, def: 75, phy: 77 },
  },
  {
    id: 60,
    name: 'Alper Potuk',
    pos: 'OS',
    rarity: 'R',
    stats: { pac: 74, sho: 68, pas: 74, dri: 76, def: 58, phy: 69 },
  },
  {
    id: 61,
    name: 'İsmail Köybaşı',
    pos: 'BEK',
    rarity: 'R',
    stats: { pac: 74, sho: 60, pas: 73, dri: 72, def: 71, phy: 72 },
  },
  {
    id: 62,
    name: 'Tunay Torun',
    pos: 'KNT',
    rarity: 'R',
    stats: { pac: 76, sho: 68, pas: 72, dri: 75, def: 44, phy: 68 },
  },
  {
    id: 63,
    name: 'Konrad Michalak',
    pos: 'KNT',
    rarity: 'R',
    stats: { pac: 84, sho: 64, pas: 68, dri: 76, def: 40, phy: 66 },
  },
  {
    id: 64,
    name: 'David Akintola',
    pos: 'KNT',
    rarity: 'R',
    stats: { pac: 80, sho: 67, pas: 68, dri: 75, def: 42, phy: 72 },
  },
  {
    id: 65,
    name: 'Fabricio Baiano',
    pos: 'DOS',
    rarity: 'R',
    stats: { pac: 70, sho: 59, pas: 72, dri: 71, def: 74, phy: 76 },
  },
  {
    id: 66,
    name: 'Samu Saiz',
    pos: 'OS',
    rarity: 'R',
    stats: { pac: 73, sho: 70, pas: 76, dri: 77, def: 48, phy: 66 },
  },
  {
    id: 67,
    name: 'Azubuike Okechukwu',
    pos: 'DOS',
    rarity: 'R',
    stats: { pac: 72, sho: 56, pas: 72, dri: 71, def: 74, phy: 76 },
  },

  // ========================
  // N (19) — GENÇLER & ÇOK KONUŞULMAYAN RİZESPOR OYUNCULARI
  // ========================
  {
    id: 10,
    name: 'Gennaro Borrelli',
    pos: 'FV',
    rarity: 'N',
    stats: { pac: 64, sho: 68, pas: 54, dri: 61, def: 34, phy: 72 },
  },
  {
    id: 11,
    name: 'Efe Doğan',
    pos: 'K',
    rarity: 'N',
    stats: { div: 65, han: 64, kic: 60, ref: 66, spd: 42, pos: 64 },
  },
  {
    id: 12,
    name: 'Umut Erdem',
    pos: 'STP',
    rarity: 'N',
    stats: { pac: 64, sho: 38, pas: 56, dri: 54, def: 67, phy: 69 },
  },
  {
    id: 13,
    name: 'Emirhan Yılmaz',
    pos: 'OS',
    rarity: 'N',
    stats: { pac: 64, sho: 58, pas: 66, dri: 66, def: 58, phy: 62 },
  },
  {
    id: 14,
    name: 'Siaka Bakayoko',
    pos: 'STP',
    rarity: 'N',
    stats: { pac: 62, sho: 36, pas: 52, dri: 52, def: 68, phy: 71 },
  },
  {
    id: 15,
    name: 'Iustin Doicaru',
    pos: 'KNT',
    rarity: 'N',
    stats: { pac: 71, sho: 62, pas: 58, dri: 66, def: 36, phy: 60 },
  },
  {
    id: 18,
    name: 'Adedire Mebude',
    pos: 'KNT',
    rarity: 'N',
    stats: { pac: 75, sho: 60, pas: 59, dri: 68, def: 38, phy: 58 },
  },
  {
    id: 35,
    name: 'Hasan Yağız Döne',
    pos: 'K',
    rarity: 'N',
    stats: { div: 63, han: 62, kic: 59, ref: 64, spd: 40, pos: 62 },
  },
  {
    id: 36,
    name: 'Zakaria Ariss',
    pos: 'BEK',
    rarity: 'N',
    stats: { pac: 70, sho: 46, pas: 60, dri: 63, def: 64, phy: 65 },
  },
  {
    id: 37,
    name: 'Moussa Diakité',
    pos: 'DOS',
    rarity: 'N',
    stats: { pac: 63, sho: 48, pas: 62, dri: 60, def: 67, phy: 70 },
  },
  {
    id: 68,
    name: 'Robin Yalçın',
    pos: 'DOS',
    rarity: 'N',
    stats: { pac: 64, sho: 50, pas: 64, dri: 62, def: 66, phy: 69 },
  },
  {
    id: 69,
    name: 'Eren Albayrak',
    pos: 'BEK',
    rarity: 'N',
    stats: { pac: 69, sho: 50, pas: 64, dri: 64, def: 63, phy: 64 },
  },
  {
    id: 70,
    name: 'Ümit Kurt',
    pos: 'STP',
    rarity: 'N',
    stats: { pac: 62, sho: 38, pas: 56, dri: 54, def: 67, phy: 70 },
  },
  {
    id: 71,
    name: 'Giray Kaçar',
    pos: 'STP',
    rarity: 'N',
    stats: { pac: 60, sho: 40, pas: 55, dri: 52, def: 68, phy: 70 },
  },
  {
    id: 72,
    name: 'Recep Niyaz',
    pos: 'OS',
    rarity: 'N',
    stats: { pac: 66, sho: 60, pas: 67, dri: 68, def: 48, phy: 58 },
  },
  {
    id: 73,
    name: 'Ahmet İlhan Özek',
    pos: 'KNT',
    rarity: 'N',
    stats: { pac: 72, sho: 60, pas: 62, dri: 66, def: 40, phy: 61 },
  },
  {
    id: 74,
    name: 'Tevfik Köse',
    pos: 'FV',
    rarity: 'N',
    stats: { pac: 66, sho: 67, pas: 56, dri: 63, def: 34, phy: 69 },
  },
  {
    id: 75,
    name: 'Alperen Uysal',
    pos: 'K',
    rarity: 'N',
    stats: { div: 65, han: 64, kic: 61, ref: 66, spd: 43, pos: 64 },
  },
  {
    id: 76,
    name: 'Yusuf Acer',
    pos: 'BEK',
    rarity: 'N',
    stats: { pac: 69, sho: 46, pas: 61, dri: 62, def: 64, phy: 64 },
  },
];

export const CARDS: CardDef[] = CARD_CATALOG.map(createCard);

export const CARDS_BY_ID = new Map<number, CardDef>(CARDS.map((c) => [c.id, c]));

export function getCardById(id: number | null | undefined): CardDef | undefined {
  if (id === null || id === undefined) return undefined;
  return CARDS_BY_ID.get(id);
}

export const POS_WEIGHTS: Record<
  Position,
  [number, number, number, number, number, number]
> = {
  FV: [0.15, 0.4, 0.1, 0.2, 0, 0.15],
  KNT: [0.3, 0.2, 0.2, 0.25, 0, 0.05],
  OS: [0.1, 0.15, 0.3, 0.25, 0.1, 0.1],
  DOS: [0.05, 0, 0.2, 0.1, 0.4, 0.25],
  STP: [0.1, 0, 0.05, 0.05, 0.45, 0.35],
  BEK: [0.25, 0.05, 0.2, 0.15, 0.2, 0.15],
  K: [0.2, 0.15, 0.1, 0.25, 0.05, 0.25],
};

export const STAT_LABELS = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'] as const;
export const GK_LABELS = ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS'] as const;
