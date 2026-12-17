import { gridDisk, latLngToCell } from "h3-js";
import type { MissionCategory, TerritoryDifficulty } from "@/types/game";
import { ACTIVE_CITY } from "@/lib/city-config";

export const ESKISEHIR_H3_RESOLUTION = 9;

export interface SeedTerritory {
  slug: string;
  name: string;
  district: string;
  description: string;
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  difficulty: TerritoryDifficulty;
  captureThreshold: number;
  h3Resolution: number;
  h3Indexes: string[];
}

export interface SeedMission {
  slug: string;
  territorySlug: string;
  title: string;
  description: string;
  category: MissionCategory;
  xpReward: number;
  influenceReward: number;
  isRepeatable: boolean;
  cooldownMinutes: number | null;
}

function buildCluster(lat: number, lng: number, cellCount = 5): string[] {
  const cells = gridDisk(latLngToCell(lat, lng, ESKISEHIR_H3_RESOLUTION), 1)
    .filter((cell) => !claimedCells.has(cell))
    .slice(0, cellCount);
  cells.forEach((cell) => claimedCells.add(cell));
  return cells;
}

/** H3 clusters generated from Eskişehir landmarks at resolution 9. */
const claimedCells = new Set<string>();

export const ESKISEHIR_TERRITORIES: SeedTerritory[] = [
  {
    slug: "eskisehir-adalar",
    name: "Adalar",
    district: "Tepebaşı",
    description: "Porsuk kıyısındaki yaya aksı ve şehir merkezinin buluşma noktası.",
    centerLat: 39.777442,
    centerLng: 30.515249,
    radiusMeters: 550,
    difficulty: "HARD",
    captureThreshold: 300,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.777442, 30.515249, 7),
  },
  {
    slug: "eskisehir-odunpazari",
    name: "Odunpazarı Tarihi Bölge",
    district: "Odunpazarı",
    description: "Tarihi Odunpazarı yerleşimi çevresinde kültür ve yaya rotası.",
    centerLat: 39.7630083,
    centerLng: 30.5257806,
    radiusMeters: 600,
    difficulty: "MEDIUM",
    captureThreshold: 260,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.7630083, 30.5257806, 6),
  },
  {
    slug: "eskisehir-gari",
    name: "Eskişehir Garı",
    district: "Tepebaşı",
    description: "Şehirler arası tren bağlantısı ve çevresindeki aktarma hattı.",
    centerLat: 39.7794,
    centerLng: 30.5078,
    radiusMeters: 600,
    difficulty: "MEDIUM",
    captureThreshold: 250,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.7794, 30.5078, 6),
  },
  {
    slug: "eskisehir-sazova",
    name: "Sazova",
    district: "Tepebaşı",
    description: "Sazova Bilim Kültür ve Sanat Parkı çevresindeki geniş keşif alanı.",
    centerLat: 39.765085,
    centerLng: 30.474216,
    radiusMeters: 700,
    difficulty: "EASY",
    captureThreshold: 180,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.765085, 30.474216, 5),
  },
  {
    slug: "eskisehir-anadolu-universitesi",
    name: "Anadolu Üniversitesi",
    district: "Tepebaşı",
    description: "Yunus Emre Kampüsü çevresindeki öğrenci ve kampüs rotaları.",
    centerLat: 39.7904,
    centerLng: 30.4991,
    radiusMeters: 600,
    difficulty: "MEDIUM",
    captureThreshold: 250,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.7904, 30.4991, 6),
  },
  {
    slug: "eskisehir-kentpark",
    name: "Kentpark",
    district: "Tepebaşı",
    description: "Porsuk kıyısındaki Kentpark çevresinde açık alan keşfi.",
    centerLat: 39.7936,
    centerLng: 30.5397,
    radiusMeters: 650,
    difficulty: "EASY",
    captureThreshold: 180,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.7936, 30.5397, 5),
  },
  {
    slug: "eskisehir-osmangazi-universitesi",
    name: "Osmangazi Üniversitesi",
    district: "Odunpazarı",
    description: "Meşelik Kampüsü çevresindeki güney şehir rotası.",
    centerLat: 39.7505,
    centerLng: 30.48514,
    radiusMeters: 650,
    difficulty: "MEDIUM",
    captureThreshold: 240,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.7505, 30.48514, 5),
  },
  {
    slug: "eskisehir-71-evler",
    name: "71 Evler",
    district: "Odunpazarı",
    description: "Odunpazarı'nın doğusundaki mahalle ve şehir bağlantı rotası.",
    centerLat: 39.7535,
    centerLng: 30.5558,
    radiusMeters: 550,
    difficulty: "EASY",
    captureThreshold: 180,
    h3Resolution: ESKISEHIR_H3_RESOLUTION,
    h3Indexes: buildCluster(39.7535, 30.5558, 5),
  },
];

export const ESKISEHIR_MISSIONS: SeedMission[] = [
  {
    slug: "eskisehir-adalar-porsuk-checkin",
    territorySlug: "eskisehir-adalar",
    title: "Porsuk Kıyı Taraması",
    description: "Adalar yaya aksında saha sinyalini doğrula.",
    category: "CHECK_IN",
    xpReward: 120,
    influenceReward: 160,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-adalar-rota",
    territorySlug: "eskisehir-adalar",
    title: "Adalar Rota Keşfi",
    description: "Porsuk çevresindeki bağlantılı yaya rotasını keşfet.",
    category: "EXPLORE",
    xpReward: 100,
    influenceReward: 140,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-odunpazari-checkin",
    territorySlug: "eskisehir-odunpazari",
    title: "Tarihi Bölge Doğrulaması",
    description: "Odunpazarı tarihi yerleşimi çevresinde kontrol noktasını doğrula.",
    category: "CHECK_IN",
    xpReward: 120,
    influenceReward: 170,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-odunpazari-tactical",
    territorySlug: "eskisehir-odunpazari",
    title: "Odunpazarı Etki Hamlesi",
    description: "Tarihi bölgedeki kontrol etkini yükselt.",
    category: "TACTICAL",
    xpReward: 190,
    influenceReward: 300,
    isRepeatable: true,
    cooldownMinutes: 15,
  },
  {
    slug: "eskisehir-gari-checkin",
    territorySlug: "eskisehir-gari",
    title: "Gar Sinyal Noktası",
    description: "Eskişehir Garı çevresinde varlığını doğrula.",
    category: "CHECK_IN",
    xpReward: 110,
    influenceReward: 150,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-gari-explore",
    territorySlug: "eskisehir-gari",
    title: "Gar Bağlantı Rotası",
    description: "Gar çevresindeki ulaşım ve yaya bağlantılarını keşfet.",
    category: "EXPLORE",
    xpReward: 130,
    influenceReward: 190,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-sazova-checkin",
    territorySlug: "eskisehir-sazova",
    title: "Sazova Park Kontrolü",
    description: "Park çevresindeki saha noktasını doğrula.",
    category: "CHECK_IN",
    xpReward: 100,
    influenceReward: 140,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-sazova-explore",
    territorySlug: "eskisehir-sazova",
    title: "Park Rota Taraması",
    description: "Sazova içindeki açık alan rotasını kaydet.",
    category: "EXPLORE",
    xpReward: 140,
    influenceReward: 210,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-anadolu-checkin",
    territorySlug: "eskisehir-anadolu-universitesi",
    title: "Kampüs Sinyal Noktası",
    description: "Yunus Emre Kampüsü çevresinde konum sinyalini doğrula.",
    category: "CHECK_IN",
    xpReward: 110,
    influenceReward: 150,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-anadolu-explore",
    territorySlug: "eskisehir-anadolu-universitesi",
    title: "Kampüs Bağlantı Rotası",
    description: "Kampüs çevresindeki bağlantı rotasını keşfet.",
    category: "EXPLORE",
    xpReward: 130,
    influenceReward: 190,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-kentpark-checkin",
    territorySlug: "eskisehir-kentpark",
    title: "Kentpark Kıyı Sinyali",
    description: "Kentpark çevresindeki kontrol noktasını doğrula.",
    category: "CHECK_IN",
    xpReward: 100,
    influenceReward: 140,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-kentpark-explore",
    territorySlug: "eskisehir-kentpark",
    title: "Kentpark Keşif Turu",
    description: "Park ve Porsuk hattındaki rotayı kaydet.",
    category: "EXPLORE",
    xpReward: 140,
    influenceReward: 210,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-osmangazi-checkin",
    territorySlug: "eskisehir-osmangazi-universitesi",
    title: "Meşelik Kampüs Sinyali",
    description: "Meşelik Kampüsü çevresinde varlığını doğrula.",
    category: "CHECK_IN",
    xpReward: 110,
    influenceReward: 150,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-osmangazi-tactical",
    territorySlug: "eskisehir-osmangazi-universitesi",
    title: "Güney Rota Etkisi",
    description: "Güney şehir rotasındaki kontrol etkini yükselt.",
    category: "TACTICAL",
    xpReward: 180,
    influenceReward: 280,
    isRepeatable: true,
    cooldownMinutes: 15,
  },
  {
    slug: "eskisehir-71-evler-checkin",
    territorySlug: "eskisehir-71-evler",
    title: "71 Evler Kontrol Noktası",
    description: "Mahalle çevresindeki saha noktasını doğrula.",
    category: "CHECK_IN",
    xpReward: 100,
    influenceReward: 140,
    isRepeatable: false,
    cooldownMinutes: null,
  },
  {
    slug: "eskisehir-71-evler-explore",
    territorySlug: "eskisehir-71-evler",
    title: "Doğu Mahalle Keşfi",
    description: "71 Evler çevresindeki yaya bağlantılarını keşfet.",
    category: "EXPLORE",
    xpReward: 130,
    influenceReward: 190,
    isRepeatable: false,
    cooldownMinutes: null,
  },
];

export const ESKISEHIR_SEED_CITY_KEY = ACTIVE_CITY.key;
