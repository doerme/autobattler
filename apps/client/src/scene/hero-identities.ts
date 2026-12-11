import type { HeroModelId } from './hero-models.ts'

type Palette = readonly [cloth: number, plate: number, trim: number, skin: number, hair: number, light: number]
export type Body = 'human' | 'elf' | 'draenei' | 'dwarf' | 'gnome' | 'goblin' | 'orc' | 'troll' | 'tauren' |
  'boar' | 'panda' | 'murloc' | 'naga' | 'kobold' | 'fox' | 'undead' | 'demon' | 'ethereal' | 'flame'
export type Headdress = 'braids' | 'topknot' | 'crest' | 'blindfold' | 'antlers' | 'halo' | 'crown' | 'hood' |
  'skull' | 'straw' | 'plume' | 'bandana' | 'toque' | 'goggles' | 'pith' | 'rune' | 'veil' | 'stalker' |
  'candles' | 'whitehair' | 'tricorn' | 'topHat' | 'iceCrown' | 'beard' | 'cowl' | 'crescent' | 'mushroom' | 'flames'
export type Equipment = HeroModelId | 'axe' | 'cleaver' | 'sword' | 'runeSword' | 'knife' | 'glaive' | 'rifle' |
  'claw' | 'ladle' | 'saw' | 'wrench' | 'censer' | 'magnifier' | 'guitar' | 'pillow' | 'hourglass' | 'coins' |
  'tickets' | 'compass' | 'branch' | 'spore' | 'mirror' | 'hook' | 'cannon' | 'crownStaff' | 'flask' | 'frostMace'
export type Insignia = 'banner' | 'bones' | 'lightRibbons' | 'tanks' | 'wolfFur' | 'leaves' | 'treats' | 'extraArms' |
  'wings' | 'quiver' | 'mantle' | 'chains' | 'phoenix' | 'spores' | 'parrot' | 'backpack' | 'crystals'

export type HeroIdentity = readonly [body: Body, cut: HeroModelId, head: Headdress, gear: Equipment, colors: Palette,
  offhand?: Equipment, insignia?: Insignia]

// Card-specific silhouettes, costumes and equipment. The cut refers to the shared garment pattern.
export const heroIdentities: Readonly<Record<string, HeroIdentity>> = {
  BG20_HERO_100: ['orc', 'rampartWarden', 'topknot', 'axe', [0x983c41, 0x434752, 0xe2a659, 0x9c994b, 0x492938, 0xff914b], undefined, 'banner'], // Rokara
  BG20_HERO_101: ['draenei', 'shieldWeaver', 'halo', 'starSmith', [0xe5e0f2, 0x584984, 0xe7c27d, 0xb6a7ce, 0x454572, 0xffeab0], undefined, 'lightRibbons'], // Xyrella
  BG20_HERO_102: ['orc', 'forgeForeman', 'braids', 'cleaver', [0x672f34, 0x6e3443, 0x9b9296, 0x78924b, 0xd4cbb5, 0xffa760], undefined, 'bones'], // Saurfang
  BG20_HERO_103: ['boar', 'ashBinder', 'skull', 'crownStaff', [0x4d293e, 0x56484c, 0xcfb692, 0x9f696b, 0x764339, 0xf14d63], 'censer'], // Blackthorn
  BG20_HERO_201: ['troll', 'duskTamer', 'crest', 'shoalDispatcher', [0x683447, 0x215f68, 0xdc9b55, 0x607e9f, 0xa6324f, 0x71ecc9], 'duskTamer', 'bones'], // Vol'jin
  BG20_HERO_202: ['panda', 'mossTracker', 'straw', 'branch', [0x45644f, 0xa87140, 0xd9aa64, 0xe6d8c2, 0x44383b, 0xaff6ab], 'greenApprentice'], // Nguyen
  BG20_HERO_242: ['tauren', 'shieldWeaver', 'antlers', 'branch', [0x876db0, 0x435f62, 0xb8bd70, 0xab6b57, 0x644040, 0xbefb8b], undefined, 'leaves'], // Guff
  BG20_HERO_280: ['elf', 'alleyKeeper', 'blindfold', 'glaive', [0x506149, 0x46585a, 0xa2b66d, 0xaa9989, 0x3d393b, 0xa5ff75], 'knife'], // Kurtrus
  BG20_HERO_282: ['undead', 'ashBinder', 'veil', 'ashBinder', [0x603664, 0x51404c, 0xd99090, 0xaf9cbb, 0x50364d, 0xff7eae], 'emberAccountant'], // Tamsin
  BG20_HERO_301: ['murloc', 'stoneMayor', 'crest', 'claw', [0x606f81, 0x346f7a, 0xbbdbb6, 0x365e69, 0x4f8195, 0x86fab2], 'claw', 'bones'], // Mutanus
  BG21_HERO_000: ['human', 'towerGuard', 'plume', 'sword', [0x385f98, 0xb9c7d4, 0xffd176, 0xbf8765, 0x534152, 0xffeab2], 'towerGuard'], // Cariel
  BG21_HERO_010: ['gnome', 'alleyKeeper', 'bandana', 'knife', [0x513c56, 0x566a69, 0xd6af71, 0xb8876e, 0x453336, 0xabf9b2], 'knife', 'tanks'], // Scabbs
  BG21_HERO_020: ['murloc', 'warehouseBroker', 'toque', 'ladle', [0xf1dcbb, 0x3c5961, 0xd29158, 0x83a370, 0x467873, 0xf5a751], 'greenApprentice'], // Cookie
  BG21_HERO_030: ['goblin', 'sparkSalvager', 'goggles', 'saw', [0xb78b4e, 0x52616a, 0xce8755, 0x8ba462, 0x3d4c40, 0xffb34f], 'sparkSalvager', 'tanks'], // Sneed
  BG22_HERO_000: ['dwarf', 'mossTracker', 'pith', 'rifle', [0x6e8863, 0x745844, 0xd4a061, 0xbf8f72, 0xa44d33, 0xd2f8b6], undefined, 'wolfFur'], // Tavish
  BG22_HERO_001: ['troll', 'duskTamer', 'beard', 'branch', [0x43838c, 0x605275, 0xd0a572, 0x809aac, 0xe6d1bf, 0x64f1dc], 'duskTamer', 'crystals'], // Bru'kan
  BG22_HERO_002: ['orc', 'frostPainter', 'hood', 'frostMace', [0x59628a, 0x5d6c73, 0xbfd4d8, 0x969c6c, 0xd0c6b7, 0xa6f7ff], undefined, 'wolfFur'], // Drek'Thar
  BG22_HERO_003: ['dwarf', 'rampartWarden', 'plume', 'rampartWarden', [0x325e94, 0x818d99, 0xdfb66d, 0xce9870, 0xc67440, 0xb5e8ff], 'towerGuard', 'banner'], // Vanndar
  BG22_HERO_004: ['elf', 'frostPainter', 'rune', 'frostPainter', [0x345497, 0x91bdd7, 0xd2e9ed, 0xb29cba, 0xe5ecf5, 0x9dfbff], 'mirror', 'crystals'], // Varden
  BG22_HERO_007: ['naga', 'starSmith', 'crown', 'shoalDispatcher', [0x743c7e, 0x1b6f76, 0xe2b97d, 0xaf80ad, 0x6c4b9a, 0x77fff0], 'starSmith', 'extraArms'], // Azshara
  BG22_HERO_200: ['gnome', 'wellProspector', 'goggles', 'wrench', [0x5a9c9e, 0x424f65, 0xe6b369, 0xd19477, 0x6a3440, 0x7ffff1], 'flask', 'backpack'], // Ini
  BG22_HERO_201: ['elf', 'shoalDispatcher', 'halo', 'dragonScribe', [0x20908d, 0x42838e, 0xf1cea5, 0xb899b7, 0xdfdfd5, 0x80dce6], 'compass', 'mantle'], // Faelin
  BG23_HERO_303: ['murloc', 'fogGuide', 'stalker', 'magnifier', [0x8e6548, 0xa58b63, 0xcfad80, 0x76ab7e, 0x4b6a59, 0xffd69d], 'emberAccountant'], // Holmes
  BG23_HERO_304: ['naga', 'shoalDispatcher', 'crest', 'mossTracker', [0x47688d, 0x1d8e90, 0xe0ae67, 0x429a8e, 0x467cc3, 0xb5f2ff], 'knife', 'extraArms'], // Vashj
  BG23_HERO_305: ['kobold', 'alleyKeeper', 'candles', 'alleyKeeper', [0x7e3e52, 0x42465c, 0xe6b56c, 0xa87d66, 0x5c4345, 0xffab52], 'coins', 'mantle'], // Togwaggle
  BG23_HERO_306: ['elf', 'fogGuide', 'hood', 'mossTracker', [0x773752, 0x3e465d, 0xbbaeb0, 0xc2b8cb, 0xffdfb0, 0xdd8ab8], undefined, 'quiver'], // Sylvanas
  BG24_HERO_100: ['elf', 'emberAccountant', 'whitehair', 'runeSword', [0x853846, 0x462936, 0xcc9b71, 0xab929b, 0xe1d1c8, 0xff5d71], undefined, 'mantle'], // Denathrius
  BG25_HERO_100: ['undead', 'greenApprentice', 'goggles', 'flask', [0xe0d0ac, 0x52534f, 0xa5c170, 0x92a468, 0x667842, 0xc2fb64], 'ladle', 'tanks'], // Putricide
  BG25_HERO_103: ['undead', 'ashBinder', 'skull', 'runeSword', [0x694b78, 0x413d4c, 0xbba389, 0x9d9287, 0x464452, 0xa4ff8b], 'censer', 'chains'], // Teron
  BG25_HERO_105: ['tauren', 'stoneMayor', 'topknot', 'guitar', [0x592835, 0x393c4c, 0xe8b17c, 0x906850, 0x4d3432, 0xffb757], undefined, 'banner'], // E.T.C.
  TB_BaconShop_HERO_01: ['human', 'alleyKeeper', 'bandana', 'sword', [0xa43b38, 0x354656, 0xd7a371, 0xbe8366, 0x504039, 0xffb472], 'knife'], // Edwin
  TB_BaconShop_HERO_08: ['demon', 'twinRingSmith', 'blindfold', 'glaive', [0x53746a, 0x303050, 0x92ba5d, 0xa598b6, 0x593856, 0xa1ff60], 'glaive', 'wings'], // Illidan
  TB_BaconShop_HERO_10: ['goblin', 'copperAppraiser', 'topHat', 'coins', [0x586754, 0x6d4b44, 0xe0b95e, 0x8eab64, 0x444342, 0xffd27a], 'copperAppraiser'], // Gallywix
  TB_BaconShop_HERO_14: ['kobold', 'granaryClerk', 'crown', 'crownStaff', [0x844c52, 0x9c6540, 0xf1bd57, 0xc08c61, 0x684a35, 0xffc557], 'flask', 'treats'], // Wagtoggle
  TB_BaconShop_HERO_15: ['human', 'towerGuard', 'cowl', 'frostMace', [0xd7be75, 0x8c939c, 0xf1ce77, 0xbd8b73, 0xcabea8, 0xffffad], 'towerGuard', 'lightRibbons'], // George
  TB_BaconShop_HERO_16: ['human', 'shieldWeaver', 'braids', 'pillow', [0x826ca2, 0xae819b, 0xeac8b2, 0xca987b, 0x734c44, 0xffe8b0], 'hourglass'], // A. F. Kay
  TB_BaconShop_HERO_17: ['gnome', 'greenApprentice', 'braids', 'wrench', [0xb76073, 0x65537a, 0xd6aa72, 0xdaa181, 0xa73868, 0xffab84], 'saw', 'crystals'], // Millificent
  TB_BaconShop_HERO_21: ['goblin', 'starSmith', 'topHat', 'tickets', [0x6e3690, 0x374058, 0xcaa4e5, 0x94ac6b, 0x484051, 0xfbc8ff], 'starSmith', 'mantle'], // Akazamzarak
  TB_BaconShop_HERO_22: ['undead', 'rampartWarden', 'iceCrown', 'runeSword', [0x354761, 0x47515e, 0x95a7b4, 0xa4b6c1, 0xadbec8, 0x73eeff], undefined, 'wolfFur'], // Lich King
  TB_BaconShop_HERO_25: ['troll', 'ashBinder', 'skull', 'coins', [0x685772, 0x516760, 0xb9a97e, 0x69937e, 0xbda2bf, 0xbbff86], 'crownStaff', 'bones'], // Baz'hial
  TB_BaconShop_HERO_28: ['gnome', 'frostPainter', 'rune', 'hourglass', [0x356894, 0x5a80a6, 0xd6bb70, 0xb87e8f, 0xd9b1ee, 0xa4eaff], 'compass', 'lightRibbons'], // Toki
  TB_BaconShop_HERO_36: ['murloc', 'copperAppraiser', 'topHat', 'tickets', [0x49446c, 0x444653, 0xe0bd74, 0x7ab277, 0x366e61, 0xffdf98], 'coins'], // Deryl
  TB_BaconShop_HERO_37: ['demon', 'forgeForeman', 'crown', 'cleaver', [0x933e50, 0x3d3447, 0xcb9f6d, 0xb0524b, 0x523644, 0xa1fe58], 'censer', 'bones'], // Jaraxxus
  TB_BaconShop_HERO_40: ['murloc', 'granaryClerk', 'pith', 'compass', [0x896a45, 0x53675b, 0xd5b57d, 0x7eb873, 0x3b7765, 0xffe7ad], 'emberAccountant', 'backpack'], // Finley
  TB_BaconShop_HERO_41: ['human', 'warehouseBroker', 'pith', 'fogGuide', [0x5d6543, 0x825940, 0xd7ab59, 0xbe8564, 0x49301f, 0xffd478], 'coins', 'backpack'], // Reno
  TB_BaconShop_HERO_42: ['elf', 'mossTracker', 'goggles', 'dragonScribe', [0x8d744d, 0x527369, 0xe4c787, 0xb894ae, 0x564876, 0x95fff0], 'compass'], // Elise
  TB_BaconShop_HERO_43: ['dwarf', 'wellProspector', 'pith', 'wellProspector', [0x826949, 0x70604a, 0xd4af77, 0xc49275, 0xa54e39, 0xffbb71], undefined, 'parrot'], // Brann
  TB_BaconShop_HERO_45: ['ethereal', 'duskTamer', 'cowl', 'crownStaff', [0x573775, 0x4b375b, 0xc6a96d, 0x8c76a9, 0x34263c, 0xd19aff], 'alleyKeeper', 'lightRibbons'], // Rafaam
  TB_BaconShop_HERO_49: ['gnome', 'starSmith', 'whitehair', 'starSmith', [0x49429a, 0x625298, 0xd9ab78, 0xbb8f81, 0xede2eb, 0xa9e2ff], 'mirror'], // Millhouse
  TB_BaconShop_HERO_50: ['human', 'fogGuide', 'hood', 'knife', [0x545477, 0x3f4c55, 0x92acb3, 0xb88779, 0x48394b, 0xa0dbea], 'knife', 'mantle'], // Tess
  TB_BaconShop_HERO_55: ['murloc', 'duskTamer', 'mushroom', 'spore', [0x746290, 0x566f63, 0xccae7e, 0x63a889, 0x5f788d, 0x9dffbf], undefined, 'spores'], // Flurgl
  TB_BaconShop_HERO_59: ['elf', 'sparkSalvager', 'blindfold', 'glaive', [0x843d54, 0x475d59, 0xbb946a, 0xb59abc, 0x695684, 0xc7fb68], 'claw'], // Aranna
  TB_BaconShop_HERO_60: ['elf', 'emberAccountant', 'crown', 'crownStaff', [0xa53c43, 0xb76342, 0xeec769, 0xce956d, 0xffdd94, 0x95ff7c], undefined, 'phoenix'], // Kael'thas
  TB_BaconShop_HERO_62: ['elf', 'rampartWarden', 'crescent', 'glaive', [0x4b6c5b, 0x365260, 0xd6b86f, 0x9c8cba, 0x58486e, 0x69f6cd], 'alleyKeeper', 'mantle'], // Maiev
  TB_BaconShop_HERO_64: ['fox', 'rainMerchant', 'tricorn', 'cannon', [0x297d7d, 0x465668, 0xdaae73, 0xbe7b51, 0xe1d0b8, 0x9ce1de], 'wellProspector'], // Eudora
  TB_BaconShop_HERO_67: ['troll', 'bellOverseer', 'tricorn', 'hook', [0x943f50, 0x354c58, 0xd9b46e, 0x689190, 0x6c3749, 0xffaf73], 'knife', 'banner'], // Hooktusk
  TB_BaconShop_HERO_68: ['orc', 'rainMerchant', 'tricorn', 'cannon', [0x634861, 0x485563, 0xe3ad69, 0x84a067, 0x50353d, 0xffce77], 'sword', 'parrot'], // Kragg
  TB_BaconShop_HERO_702: ['undead', 'stoneMayor', 'iceCrown', 'frostMace', [0x424257, 0x545b6a, 0x8a9ba4, 0x9eacb7, 0x40444d, 0x89bfff], 'hook', 'chains'], // Jailer
  TB_BaconShop_HERO_71: ['human', 'shieldWeaver', 'veil', 'mirror', [0x73519f, 0x4a477d, 0xc5aace, 0xc29e90, 0x5c446c, 0xe4b5ff], undefined, 'crystals'], // Jandice
  TB_BaconShop_HERO_72: ['human', 'copperAppraiser', 'crown', 'copperAppraiser', [0x823f60, 0x545263, 0xeac679, 0xbd8f70, 0xa17b5d, 0xffd78d], 'coins', 'mantle'], // Barov
  TB_BaconShop_HERO_75: ['flame', 'granaryClerk', 'flames', 'fogGuide', [0x993f3c, 0x545368, 0xe2a761, 0xffaa52, 0xfa5354, 0xffdb82], 'spore'], // Rakanishu
  TB_BaconShop_HERO_90: ['goblin', 'bellOverseer', 'topHat', 'bellOverseer', [0x6c377c, 0x433a5a, 0xddb96e, 0xa3a369, 0xdbc7aa, 0xffbf9b], 'tickets', 'banner'], // Silas
  TB_BaconShop_HERO_94: ['demon', 'warehouseBroker', 'crescent', 'tickets', [0x73518f, 0x443647, 0xe1bc80, 0x985d91, 0x704366, 0xffc594], 'warehouseBroker', 'extraArms'], // Tickatus
}
