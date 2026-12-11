import { season3HeroById } from '@autobattler/content'
import type { HeroId } from '@autobattler/content'

// Official heroes share the sculpt and attack profile of a legacy hero with a similar silhouette or theme.
const groups: Partial<Record<HeroId, readonly string[]>> = {
  ashBinder: [
    'BG20_HERO_282', 'BG25_HERO_100', 'BG25_HERO_103', 'TB_BaconShop_HERO_08', 'TB_BaconShop_HERO_29',
    'TB_BaconShop_HERO_35', 'TB_BaconShop_HERO_37', 'TB_BaconShop_HERO_59', 'TB_BaconShop_HERO_92', 'TB_BaconShop_HERO_93',
  ],
  copperAppraiser: ['TB_BaconShop_HERO_10', 'TB_BaconShop_HERO_36', 'TB_BaconShop_HERO_72', 'TB_BaconShop_HERO_90'],
  dragonScribe: [
    'BG22_HERO_305', 'TB_BaconShop_HERO_02', 'TB_BaconShop_HERO_28', 'TB_BaconShop_HERO_52', 'TB_BaconShop_HERO_53',
    'TB_BaconShop_HERO_56', 'TB_BaconShop_HERO_57', 'TB_BaconShop_HERO_58',
  ],
  duskTamer: ['BG20_HERO_201', 'BG22_HERO_001', 'TB_BaconShop_HERO_70', 'TB_BaconShop_HERO_74', 'TB_BaconShop_HERO_76', 'TB_BaconShop_HERO_95'],
  emberAccountant: ['TB_BaconShop_HERO_11', 'TB_BaconShop_HERO_60', 'TB_BaconShop_HERO_75', 'TB_BaconShop_HERO_94'],
  fogGuide: ['BG20_HERO_283', 'BG23_HERO_306', 'TB_BaconShop_HERO_50', 'TB_BaconShop_HERO_62'],
  forgeForeman: ['BG20_HERO_100', 'BG20_HERO_102', 'BG21_HERO_030', 'BG24_HERO_204'],
  frostPainter: [
    'BG22_HERO_002', 'BG22_HERO_004', 'TB_BaconShop_HERO_22', 'TB_BaconShop_HERO_25', 'TB_BaconShop_HERO_27',
    'TB_BaconShop_HERO_78', 'TB_BaconShop_HERO_702',
  ],
  greenApprentice: ['BG22_HERO_200', 'BG23_HERO_305', 'TB_BaconShop_HERO_14', 'TB_BaconShop_HERO_17', 'TB_BaconShop_HERO_49'],
  mossTracker: [
    'BG20_HERO_202', 'BG20_HERO_242', 'BG22_HERO_000', 'TB_BaconShop_HERO_12', 'TB_BaconShop_HERO_38',
    'TB_BaconShop_HERO_42', 'TB_BaconShop_HERO_43',
  ],
  rainMerchant: ['TB_BaconShop_HERO_18', 'TB_BaconShop_HERO_64', 'TB_BaconShop_HERO_67', 'TB_BaconShop_HERO_68'],
  shieldWeaver: ['BG20_HERO_101', 'BG20_HERO_280', 'TB_BaconShop_HERO_16', 'TB_BaconShop_HERO_45', 'TB_BaconShop_HERO_71'],
  shoalDispatcher: [
    'BG20_HERO_301', 'BG21_HERO_020', 'BG22_HERO_007', 'BG22_HERO_201', 'BG23_HERO_201', 'BG23_HERO_303',
    'BG23_HERO_304', 'TB_BaconShop_HERO_40', 'TB_BaconShop_HERO_55',
  ],
  starSmith: ['TB_BaconShop_HERO_21', 'TB_BaconShop_HERO_23', 'TB_BaconShop_HERO_91'],
  stoneMayor: ['BG25_HERO_105', 'TB_BaconShop_HERO_33', 'TB_BaconShop_HERO_34', 'TB_BaconShop_HERO_39'],
  towerGuard: ['BG21_HERO_000', 'BG21_HERO_010', 'BG22_HERO_003', 'TB_BaconShop_HERO_01', 'TB_BaconShop_HERO_15'],
  warehouseBroker: ['BG20_HERO_103', 'BG24_HERO_100', 'TB_BaconShop_HERO_41'],
}

const archetypes = new Map(Object.entries(groups).flatMap(([model, ids]) => ids.map(id => [id, model as HeroId] as const)))

export function heroArchetype(id: string): HeroId | undefined {
  return archetypes.get(id) ?? (Object.hasOwn(season3HeroById, id) ? 'towerGuard' : undefined)
}
