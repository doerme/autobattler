const count = '[一二两三四五六七八九十\\d]+|若干|\\{0\\}'
const arrival = new RegExp(`(战吼：)?[ \t]*(随机)?召唤(${count})[个头只条]([^，。；！”\\n]+?)(?=并使其|[，。；！”\\n]|$)`, 'g')
const countedCrew = new RegExp(
  `(${count}|每)[个头只条](?=(?:友方的?|敌方的?|其他|随机|嘲讽|亡语|战吼|金色|普通|不同的|你的|冻结的|已被冻结的|相邻的|原始版|相同等级的|等级\\d+的|塑造法术|你已有的)*(?:随从|队员|野兽|恶魔|机械|鱼人|纳迦|海盗|元素|亡灵|野猪人|龙(?:裔)?|伙伴)(?![牌种类型角鳞裔]))`,
  'g',
)

// The source sometimes describes the same token by its creature type instead of its name.
const tokenNames: [phrase: RegExp, id: string][] = [
  [/(召唤一头[12]\/[12]的)雌斑虎/g, 'BG_CFM_315t'],
  [/(召唤一只(?:2\/3|4\/6)并具有嘲讽的)龟/g, 'BG19_010t'],
  [/(召唤一个[12]\/[12]的)海盗(?=并使其立即发起攻击)/g, 'BGS_061t'],
  [/(召唤两个[12]\/[12]的)小鬼/g, 'BG_BRM_006t'],
  [/(召唤一个(?:4\/1|8\/2)的)小鬼/g, 'BG_AV_309t'],
  [/(召唤两个(?:3\/2|6\/4)的)小鬼/g, 'BG_DMF_533t'],
  [/(召唤一只[24]\/[24]并具有复生的)手/g, 'BG25_010t'],
  [/(召唤若干个[12]\/[12]的)老鼠/g, 'BG_CFM_316t'],
  [/(召唤一只3\/3的)亡灵小鸡/g, 'BG_RLK_833t'],
  [/(召唤两个1\/1的)骷髅/g, 'BG_ICC_026t'],
  [/(召唤两个1\/1的)树枝/g, 'GIL_616t2'],
  [/(召唤(?:一条3\/1的|一条))雏龙/g, 'BG22_HERO_305t'],
  [/(召唤一条[\d@]+\/[\d@]+并具有嘲讽的)触须/g, 'BG23_HERO_201pt'],
  [/(召唤一条2\/3并具有剧毒的)眼镜蛇/g, 'BG_EX1_170'],
  [/(召唤三条1\/1的)蛇/g, 'BG_EX1_554t'],
]

export function localizeCrewRules(text: string, unitName: (id: string) => string): string {
  for (const [phrase, id] of tokenNames) {
    text = text.replace(phrase, (_, prefix: string) => prefix + unitName(id))
  }
  return text
    .replaceAll('购买', '招募')
    .replaceAll('出售', '遣返')
    .replace(/收买(?=(?:\d+个)?伙伴)/g, '招募')
    .replace('一条可以在战斗中获得你的所有亡语效果的2/2的鱼',
      `一名 2/2 的${unitName('TB_BaconShop_HP_105t')}，可在战斗中获得你的所有亡语效果`)
    .replace(/(?:在战斗中，)?(?:在你|每当你)召唤一[个条]([^，。]+?)(?:时|后)?(?=，)/g,
      (phrase, member: string) => `${phrase.startsWith('在战斗中，') ? '战斗中，' : ''}每当有友方${member}登场时`)
    .replace('每当有友方当前酒馆等级的随从登场时', '每当有与招募所同阶的友方随从登场时')
    .replace('圣盾在战斗阶段中，每当', '圣盾。战斗中，每当')
    .replace('磁力亡语：', '磁力。亡语：')
    .replace('使你在战斗阶段中召唤的随从', '使战斗中登场的友方随从')
    .replace(/任务：召唤(\{0\}|\d+)个随从/g, '任务：让$1名随从登场')
    .replace(/召唤本场战斗中最先死亡的([两四])个友方机械/g, '本场战斗中最先阵亡的$1名友方机械重新登场')
    .replace('一旦你有了位置，重新召唤一个完全相同的复制', '有空位时，让与其完全相同的复制体登场')
    .replace('召唤你生命值最高的随从的一个复制', '让生命值最高的友方随从的复制体登场')
    .replace('召唤一个该随从的复制', '让该随从的复制体登场')
    .replace('召唤一个它的复制', '让它的复制体登场')
    .replace(/召唤(?:它们的复制|其复制)/g, '让它们的复制体登场')
    .replace('使至多 4 名友方随从获得召唤 1/1 元素的亡语', '使至多 4 名友方随从获得「亡语：让一名 1/1 的元素登场」')
    .replace('召唤另一只野兽', '让另一名野兽登场')
    .replace('召唤一个低一级的随从', '让一名比自己低一阶的随从登场（最低一阶）')
    .replace(arrival, (_, battlecry: string | undefined, random: string | undefined, quantity: string, target: string) => {
      const crew = target.replace(/^([\d@]+\/[\d@]+)(并|的)/, ' $1 $2').replace(/^等级1的/, '一阶')
      const member = `${quantity}名${crew}`
      return battlecry ? `${battlecry}${member}直接上场` : `${random ?? ''}让${member}登场`
    })
    .replace(/登场(?=并使其立即发起攻击)/g, '登场，')
    .replace('每有一个放不下的机器人', '每有一名增援因空位不足未能登场')
    .replace(countedCrew, '$1名')
    .replace(/友方的龙(?![裔角鳞])/g, '友方龙裔')
    .replace(/(友方的?|你的|其他|个|张|名|[一两三四五六\d]|每种)龙(?![裔角鳞])/g, '$1龙裔')
    .replace(/龙牌/g, '龙裔牌')
}
