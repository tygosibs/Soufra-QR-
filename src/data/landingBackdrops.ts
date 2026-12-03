import bgDiningHall from '../assets/images/bg_tygos_dining_hall_1796313149460.jpg';
import bgChefPass from '../assets/images/bg_tygos_chef_pass_1796313150280.jpg';
import bgCafeBar from '../assets/images/bg_tygos_cafe_bar_1796313151368.jpg';
import bgResortLounge from '../assets/images/bg_tygos_resort_lounge_1796313150518.jpg';
import type { TygosUnitId } from '../types/tygos';

export interface LandingBackdropPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  categoryAr: string;
  categoryEn: string;
  url: string;
}

export const LANDING_BACKDROP_PRESETS: LandingBackdropPreset[] = [
  {
    id: 'dining_hall',
    labelAr: 'صالة ضيافة فاخرة',
    labelEn: 'Upscale Dining Hall',
    categoryAr: 'مطاعم وصالات',
    categoryEn: 'Fine Dining',
    url: bgDiningHall,
  },
  {
    id: 'chef_pass',
    labelAr: 'مطبخ مفتوح ومحطة شيف',
    labelEn: 'Open Chef Pass & KDS',
    categoryAr: 'مطبخ وتكاليف',
    categoryEn: 'Kitchen & Costing',
    url: bgChefPass,
  },
  {
    id: 'cafe_bar',
    labelAr: 'ركن القهوة المختصة والباريستا',
    labelEn: 'Specialty Coffee & Pastry Bar',
    categoryAr: 'كافيهات وولاء',
    categoryEn: 'Cafes & Loyalty',
    url: bgCafeBar,
  },
  {
    id: 'resort_lounge',
    labelAr: 'تراس منتجع وسياحة مسائية',
    labelEn: 'Coastal Resort Terrace',
    categoryAr: 'قرى سياحية وإدارة',
    categoryEn: 'Resorts & Executive',
    url: bgResortLounge,
  },
];

export const DEFAULT_HUB_HERO_BACKDROP = bgDiningHall;
export const DEFAULT_SOUFRA_BACKDROP = bgDiningHall;

export function getDefaultUnitBackdrop(unitId: TygosUnitId): string {
  switch (unitId) {
    case 'soufra':
    case 'salaty':
      return bgDiningHall;
    case 'taklefy':
    case 'alqayed':
      return bgChefPass;
    case 'amelai':
    case 'fareeqy':
      return bgCafeBar;
    case 'kayan':
    case 'hesabaty':
    default:
      return bgResortLounge;
  }
}
