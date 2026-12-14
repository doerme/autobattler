import type { MinionRace } from '@autobattler/protocol'
import type { CrewSkill } from './catalog.ts'

type Buff = Extract<CrewSkill, { kind: 'buff' }>
type Block = Extract<CrewSkill, { kind: 'block' }>
type AttackCondition = Extract<CrewSkill, { kind: 'strike' }>['condition']

const buff = (name: string, when: Buff['when'], target: Buff['target'], attack: number, health: number): CrewSkill =>
  ({ name, kind: 'buff', when, target, attack, health })
const block = (name: string, when: Block['when'], amount: number): CrewSkill => ({ name, kind: 'block', when, amount })
const strike = (name: string, condition: AttackCondition, amount: number): CrewSkill => ({ name, kind: 'strike', condition, amount })
const weaken = (name: string, condition: AttackCondition, amount: number): CrewSkill => ({ name, kind: 'weaken', condition, amount })
const bypass = (name: string, condition: AttackCondition, amount = 0): CrewSkill => ({ name, kind: 'bypass', condition, amount })

type Grades = readonly [CrewSkill, CrewSkill, CrewSkill, CrewSkill]

// Each row follows one crew job from its duty card through its three foreman cards.
export const portCrewSkills = {
  BEAST: [
    [strike('协猎', 'adjacent', 1), strike('截径', 'sameBerth', 2),
      buff('猎后鼓劲', 'afterKill', 'adjacent', 1, 0), strike('独索伏猎', 'alone', 4)],
    [buff('苔垫护货', 'start', 'self', 0, 1), block('倚包卸力', 'counter', 2),
      buff('分担货担', 'afterWound', 'behind', 0, 2), buff('交托驮囊', 'death', 'nearest', 1, 2)],
    [strike('松脂飞哨', 'opening', 1), weaken('林径绊索', 'sameBerth', 1),
      bypass('攀索绕行', 'adjacent'), buff('穿林信号', 'afterAttack', 'front', 2, 1)],
    [buff('侧梁撑架', 'start', 'ahead', 0, 1), buff('栈板补缝', 'afterWound', 'self', 0, 2),
      buff('并排加固', 'start', 'adjacent', 0, 2), buff('留木托舱', 'death', 'rear', 0, 3)],
  ],
  DEMON: [
    [buff('燃签授印', 'start', 'behind', 1, 0), buff('追签', 'afterWound', 'ahead', 1, 1),
      buff('账册留印', 'death', 'front', 2, 0), buff('清账号令', 'afterKill', 'adjacent', 2, 1)],
    [strike('踏炭', 'always', 1), block('余烬护步', 'counter', 2),
      strike('炭火逼契', 'stronger', 3), strike('裂印重击', 'guard', 4)],
    [block('契印覆甲', 'hit', 1), block('代承火印', 'intercept', 2),
      buff('灼痕还契', 'afterWound', 'self', 2, 0), buff('余契续守', 'death', 'weakest', 0, 4)],
    [buff('压烬帆布', 'start', 'ahead', 0, 1), weaken('烬幕遮锋', 'adjacent', 1),
      buff('摇帆扇火', 'afterAttack', 'behind', 2, 0), buff('借烬定帆', 'start', 'rear', 1, 2)],
  ],
  DRAGON: [
    [strike('试风点翼', 'opening', 1), bypass('云脊掠舷', 'always'),
      weaken('迎风压头', 'opening', 2), bypass('第一翼俯冲', 'opening', 3)],
    [block('侧翼折风', 'intercept', 1), buff('交翼补位', 'afterWound', 'behind', 0, 2),
      block('翼膜卸势', 'attack', 3), buff('断翼托举', 'death', 'nearest', 1, 3)],
    [buff('扣紧龙缆', 'start', 'behind', 0, 1), buff('拉紧前索', 'afterAttack', 'ahead', 2, 0),
      buff('双索稳舷', 'afterWound', 'adjacent', 1, 1), buff('升风托桅', 'start', 'front', 2, 2)],
    [strike('读流找位', 'sameBerth', 1), strike('逆流破翼', 'stronger', 2),
      bypass('折线掠击', 'alone', 2), buff('高空号记', 'afterKill', 'self', 2, 2)],
  ],
  ELEMENTAL: [
    [buff('小调共振', 'afterAttack', 'ahead', 1, 0), buff('双声齐鸣', 'afterAttack', 'adjacent', 1, 0),
      buff('回响校音', 'afterWound', 'nearest', 2, 1), buff('终音和弦', 'death', 'adjacent', 2, 2)],
    [buff('露滴护面', 'start', 'self', 0, 1), buff('集露分润', 'start', 'behind', 0, 2),
      buff('露匣回流', 'afterWound', 'weakest', 0, 3), buff('回湾倾露', 'start', 'rear', 0, 3)],
    [block('晶砾垫层', 'hit', 1), buff('补缝余晶', 'afterWound', 'ahead', 0, 2),
      buff('晶线封口', 'start', 'front', 1, 2), buff('碎晶填缝', 'death', 'rear', 0, 4)],
    [buff('记下余音', 'start', 'ahead', 1, 0), weaken('汲取余波', 'stronger', 1),
      buff('回音入账', 'afterKill', 'nearest', 2, 0), buff('余波回注', 'afterAttack', 'self', 2, 2)],
  ],
  MECHANICAL: [
    [buff('快拧铆钉', 'start', 'ahead', 0, 1), buff('回拧补强', 'afterWound', 'self', 0, 2),
      buff('钉接损件', 'afterWound', 'weakest', 0, 3), buff('备铆留件', 'death', 'nearest', 1, 3)],
    [block('齿链缓冲', 'hit', 1), buff('张链护货', 'start', 'behind', 0, 2),
      strike('对位甩链', 'sameBerth', 2), buff('链排承载', 'start', 'rear', 1, 2)],
    [block('摆臂承冲', 'intercept', 1), block('铆甲顶撞', 'attack', 2),
      block('密铆护面', 'hit', 3), block('重摆接击', 'intercept', 4)],
    [buff('点炉预热', 'start', 'adjacent', 0, 1), buff('校压送汽', 'afterAttack', 'behind', 1, 1),
      weaken('排汽滞敌', 'sameBerth', 2), buff('满炉增压', 'afterKill', 'front', 3, 1)],
  ],
  MURLOC: [
    [buff('扣壳护筒', 'start', 'self', 0, 1), buff('并筒护货', 'start', 'adjacent', 0, 1),
      block('浮筒卸劲', 'attack', 2), buff('倒筒托运', 'afterWound', 'rear', 0, 2)],
    [strike('破浅浪', 'opening', 1), weaken('破浪咬索', 'sameBerth', 1),
      block('翻浪躲锋', 'counter', 2), bypass('潜越沙脊', 'alone', 2)],
    [buff('珠匣记号', 'start', 'behind', 1, 0), buff('珠匣转交', 'afterWound', 'nearest', 0, 2),
      buff('散珠救急', 'death', 'weakest', 0, 3), buff('珠光复亮', 'afterKill', 'adjacent', 1, 2)],
    [buff('敲壳传令', 'afterAttack', 'ahead', 1, 0), buff('双壳和声', 'afterAttack', 'adjacent', 1, 0),
      buff('联络后舱', 'start', 'adjacentRear', 1, 2), buff('众壳齐应', 'death', 'adjacent', 2, 2)],
  ],
  NAGA: [
    [weaken('报潮卸劲', 'always', 1), weaken('抢退潮', 'opening', 2),
      weaken('逆潮压锋', 'stronger', 2), buff('高汐号令', 'afterAttack', 'front', 2, 2)],
    [buff('绳结垫舷', 'start', 'behind', 0, 1), buff('受压回绳', 'afterWound', 'self', 0, 2),
      buff('并绳护肩', 'start', 'adjacent', 0, 2), buff('扯绳救援', 'afterWound', 'weakest', 1, 3)],
    [block('借涡偏锋', 'intercept', 1), block('回流顶撞', 'attack', 2),
      buff('涡心立足', 'afterWound', 'self', 1, 2), block('深涡换位', 'intercept', 4)],
    [strike('抛索拽击', 'sameBerth', 1), strike('并索推进', 'adjacent', 2),
      bypass('潜过护舷', 'always', 1), weaken('深槽夺桨', 'guard', 3)],
  ],
  PIRATE: [
    [strike('抢风拉索', 'opening', 1), block('风筝卸劲', 'counter', 2),
      bypass('顺风翻舷', 'opening', 2), buff('回风领航', 'afterAttack', 'behind', 2, 1)],
    [buff('绷紧货索', 'start', 'behind', 0, 1), buff('甩包护伴', 'afterWound', 'ahead', 0, 2),
      buff('落羽传囊', 'death', 'nearest', 1, 2), buff('风口交接', 'start', 'rear', 1, 2)],
    [block('轻翼换手', 'hit', 1), buff('空渡传话', 'afterAttack', 'front', 1, 0),
      strike('从尾掠过', 'rear', 3), buff('断索递信', 'death', 'front', 3, 1)],
    [strike('顺索踢舷', 'sameBerth', 1), strike('单索闯哨', 'alone', 2),
      weaken('乱羽遮锋', 'adjacent', 2), block('收翼闪还击', 'counter', 4)],
  ],
  QUILBOAR: [
    [buff('铺轨固舱', 'start', 'adjacentRear', 0, 1), buff('支梁顶板', 'start', 'ahead', 0, 2),
      buff('晶桥并肩', 'start', 'rear', 0, 2), buff('抬轨反撑', 'afterWound', 'adjacentRear', 2, 2)],
    [block('抵角迎击', 'intercept', 1), block('踏堤固足', 'hit', 2),
      buff('压堤稳阵', 'afterWound', 'behind', 1, 2), buff('立角留盾', 'death', 'rear', 0, 3)],
    [buff('扳手紧栓', 'start', 'behind', 0, 1), buff('卸压回补', 'afterWound', 'self', 0, 2),
      buff('双向卸压', 'afterAttack', 'adjacent', 0, 2), buff('回压补舱', 'afterWound', 'weakest', 0, 4)],
    [strike('循线凿击', 'sameBerth', 1), strike('守舱破浪', 'rear', 2),
      strike('凿开角盾', 'guard', 3), weaken('断线折锋', 'stronger', 3)],
  ],
  UNDEAD: [
    [buff('递出冷灯', 'death', 'nearest', 1, 0), buff('冷灯移火', 'afterWound', 'behind', 0, 2),
      buff('留下冷焰', 'death', 'behind', 1, 2), buff('重灯接班', 'death', 'weakest', 2, 2)],
    [block('浮灯迎浪', 'intercept', 1), block('提灯护身', 'hit', 2),
      buff('举灯挡舷', 'afterWound', 'self', 1, 2), buff('弃灯护舱', 'death', 'adjacentRear', 0, 4)],
    [buff('烛账入列', 'start', 'behind', 1, 0), buff('烛记交锋', 'afterAttack', 'ahead', 1, 1),
      buff('交班残烛', 'death', 'front', 2, 1), buff('双抄夜账', 'death', 'adjacent', 2, 2)],
    [weaken('报雾低语', 'sameBerth', 1), strike('循雾先袭', 'opening', 2),
      bypass('没入雾标', 'alone', 2), buff('雾尽点灯', 'afterKill', 'nearest', 3, 1)],
  ],
} satisfies Record<MinionRace, readonly [Grades, Grades, Grades, Grades]>

export const mixedCrewSkills = [
  strike('借风横斧', 'adjacent', 1), block('煤铆承击', 'hit', 2), bypass('测潮滑翔', 'opening', 2),
  buff('冷光回调', 'death', 'adjacent', 1, 1), buff('矿轨支舱', 'start', 'adjacentRear', 0, 3),
  buff('浮筒共载', 'afterWound', 'adjacent', 0, 3), weaken('涡响牵引', 'stronger', 1),
  block('盘风藏料', 'counter', 2), buff('盘龙架梁', 'start', 'behind', 1, 2),
  buff('珠灯相传', 'death', 'weakest', 1, 2), buff('山坞倒链', 'afterWound', 'rear', 0, 3),
  strike('双栈绞击', 'rear', 4),
] satisfies readonly [...Grades, ...Grades, ...Grades]

type SupportSkills = { partners: readonly [CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill];
  dispatch: readonly [CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill, CrewSkill] }

export const supportCrewSkills = {
  BEAST: {
    partners: [strike('舷边追猎', 'guard', 2), buff('苔带扶肩', 'start', 'nearest', 0, 2), weaken('林哨报敌', 'opening', 2),
      buff('顺纹补板', 'afterWound', 'weakest', 0, 2), bypass('猎径抄近', 'alone', 1), block('侧背护包', 'hit', 3),
      buff('抬哨领路', 'afterAttack', 'adjacent', 1, 1), buff('并梁夜修', 'start', 'rear', 0, 2),
      strike('翻桥重猎', 'adjacent', 3)],
    dispatch: [strike('短索追击', 'always', 1), buff('近岸背货', 'start', 'behind', 0, 1), block('松哨侧闪', 'counter', 1),
      buff('穿峡插楔', 'afterWound', 'adjacent', 0, 1), strike('逆风合围', 'stronger', 3), buff('深航卸驮', 'death', 'behind', 0, 4)],
  },
  DEMON: {
    partners: [buff('清账点火', 'start', 'adjacent', 1, 0), strike('踏火追索', 'sameBerth', 2), block('红契代付', 'intercept', 3),
      buff('烘帆强索', 'afterAttack', 'adjacent', 1, 1), buff('燃契押注', 'afterWound', 'behind', 2, 1),
      strike('余火孤冲', 'alone', 3), buff('裂印余温', 'death', 'adjacent', 0, 2), weaken('帆烬蔽舷', 'opening', 2),
      buff('封账分焰', 'death', 'rear', 2, 1)],
    dispatch: [buff('短驳落签', 'start', 'ahead', 1, 0), strike('近岸踏火', 'sameBerth', 1), block('转港封印', 'attack', 2),
      buff('峡风扇烬', 'start', 'behind', 1, 1), buff('逆风留账', 'death', 'nearest', 1, 2), weaken('深航烬踏', 'stronger', 2)],
  },
  DRAGON: {
    partners: [bypass('轻翼探路', 'sameBerth', 1), block('双翼代挡', 'intercept', 2), buff('倒索扶舷', 'afterWound', 'behind', 1, 1),
      strike('迎流坠翼', 'opening', 2), buff('云脊旗语', 'afterAttack', 'ahead', 2, 1), block('硬翼卸力', 'hit', 3),
      buff('龙缆再整', 'start', 'adjacent', 1, 1), strike('俯冲断帆', 'guard', 3), weaken('云上夺风', 'stronger', 2)],
    dispatch: [strike('近地试翔', 'always', 1), block('浅坡护翼', 'attack', 1), buff('转港收索', 'start', 'ahead', 0, 2),
      bypass('穿峡贴壁', 'always', 2), strike('逆风夺位', 'opening', 3), buff('深空留翼', 'death', 'rear', 0, 4)],
  },
  ELEMENTAL: {
    partners: [buff('共鸣托手', 'afterAttack', 'behind', 1, 1), buff('攒露补给', 'afterWound', 'nearest', 0, 2),
      buff('补晶渡光', 'start', 'adjacent', 0, 2), buff('收录回响', 'afterKill', 'front', 2, 1),
      buff('共拍增幅', 'start', 'adjacent', 1, 1), block('凝露卸力', 'counter', 3), buff('填隙护舱', 'afterWound', 'rear', 0, 2),
      buff('录下尾音', 'death', 'behind', 2, 2), buff('长音接力', 'afterAttack', 'weakest', 1, 3)],
    dispatch: [buff('短音传调', 'start', 'behind', 1, 0), block('露面挡浪', 'attack', 1), buff('近岸补晶', 'start', 'ahead', 0, 1),
      weaken('峡音错拍', 'sameBerth', 2), buff('余音托底', 'death', 'nearest', 1, 2), buff('深露护队', 'start', 'adjacent', 0, 3)],
  },
  MECHANICAL: {
    partners: [buff('试铆扶梁', 'start', 'behind', 0, 1), block('提链卸冲', 'counter', 2), block('摆臂接力', 'intercept', 2),
      buff('回汽预热', 'start', 'front', 1, 1), buff('倒铆复位', 'afterWound', 'ahead', 0, 3),
      buff('卸链护肩', 'afterWound', 'behind', 1, 1), block('摆臂撞挡', 'attack', 3),
      buff('蒸汽增幅', 'afterAttack', 'adjacent', 2, 0), buff('备板留舱', 'death', 'rear', 0, 4)],
    dispatch: [buff('短驳随修', 'start', 'self', 0, 1), block('齿轮刹停', 'attack', 1), block('转港加甲', 'hit', 2),
      buff('穿峡送汽', 'afterAttack', 'ahead', 2, 0), buff('逆风紧板', 'afterWound', 'weakest', 1, 2), strike('深舱甩索', 'rear', 4)],
  },
  MURLOC: {
    partners: [buff('并壳撑舷', 'start', 'ahead', 0, 2), weaken('窥浪辨势', 'opening', 2), buff('珠囊交接', 'death', 'behind', 1, 2),
      buff('侧壳应声', 'afterAttack', 'behind', 1, 1), block('空筒消波', 'hit', 3),
      strike('碎浪掠舷', 'sameBerth', 3), buff('珠库开匣', 'start', 'weakest', 1, 2),
      buff('合壳回传', 'afterWound', 'adjacent', 1, 1), buff('沉筒护尾', 'death', 'rear', 0, 4)],
    dispatch: [buff('短驳扎筒', 'start', 'behind', 0, 1), strike('踏浅探路', 'always', 1), buff('转港验珠', 'afterAttack', 'front', 1, 0),
      buff('穿峡碰壳', 'start', 'adjacent', 1, 1), buff('逆浪补筒', 'afterWound', 'self', 0, 3), block('深航合壳', 'counter', 4)],
  },
  NAGA: {
    partners: [strike('举标先探', 'opening', 2), buff('索结托力', 'start', 'ahead', 0, 2), block('涡臂接冲', 'intercept', 2),
      weaken('反索卸劲', 'sameBerth', 2), weaken('横汐压阵', 'adjacent', 2), buff('绳桥补舷', 'afterAttack', 'adjacent', 0, 2),
      buff('涡心夹绳', 'afterWound', 'nearest', 1, 2), strike('长槽拽桨', 'guard', 3), buff('潮尺交接', 'death', 'front', 2, 2)],
    dispatch: [weaken('浅汐试力', 'sameBerth', 1), buff('近岸补索', 'start', 'self', 0, 1), block('回湾护渡', 'hit', 2),
      strike('穿峡抽索', 'stronger', 2), weaken('逆流抑锋', 'rear', 2), buff('深潮补结', 'death', 'rear', 0, 4)],
  },
  PIRATE: {
    partners: [bypass('挂风掠哨', 'sameBerth', 1), buff('货囊作盾', 'start', 'ahead', 0, 2), block('展翼滑开', 'counter', 3),
      strike('探索突刺', 'adjacent', 2), weaken('侧风割绳', 'opening', 2), buff('落羽护腕', 'afterWound', 'self', 0, 3),
      buff('交信留令', 'death', 'behind', 2, 1), strike('跳索踢盾', 'guard', 4), buff('回风稳舷', 'afterAttack', 'adjacent', 1, 2)],
    dispatch: [strike('短驳抢风', 'always', 1), buff('近岸理货', 'start', 'behind', 1, 0), buff('转港递翼', 'afterAttack', 'behind', 1, 1),
      bypass('穿峡荡索', 'alone', 2), block('借逆风收翼', 'attack', 3), buff('深航护货', 'death', 'rear', 0, 4)],
  },
  QUILBOAR: {
    partners: [buff('加轨托底', 'start', 'behind', 0, 2), block('顶晶迎浪', 'intercept', 2), buff('松阀回压', 'afterWound', 'ahead', 0, 2),
      strike('拔角断舷', 'adjacent', 2), buff('横梁跨舱', 'start', 'adjacent', 1, 1),
      buff('角盾移位', 'afterWound', 'rear', 0, 3), buff('回旋压舱', 'afterAttack', 'rear', 0, 2),
      weaken('踏轨折盾', 'guard', 2), buff('桥骨垫底', 'death', 'adjacent', 1, 2)],
    dispatch: [buff('短轨立撑', 'start', 'ahead', 0, 1), block('近岸按盾', 'attack', 1), buff('转港试压', 'start', 'self', 0, 2),
      strike('穿峡同轴', 'sameBerth', 2), buff('逆流固舱', 'start', 'adjacentRear', 0, 3), block('深航压盾', 'intercept', 4)],
  },
  UNDEAD: {
    partners: [buff('冷焰托运', 'afterWound', 'nearest', 0, 2), block('浮灯拦浪', 'intercept', 2), buff('拨烛催更', 'start', 'ahead', 2, 0),
      weaken('拨雾失准', 'opening', 2), buff('寒灯留舱', 'death', 'rear', 1, 2), block('双灯挡舷', 'attack', 3),
      buff('烛引同伴', 'afterAttack', 'behind', 1, 2), bypass('伏雾穿舷', 'always', 1), buff('留灯续航', 'death', 'nearest', 2, 3)],
    dispatch: [buff('短驳递灯', 'death', 'behind', 1, 0), block('近岸守灯', 'hit', 1), buff('转港抄烛', 'start', 'self', 1, 1),
      strike('穿峡循标', 'sameBerth', 2), buff('逆风传冷焰', 'afterWound', 'rear', 0, 3), buff('深航续浮灯', 'death', 'weakest', 0, 4)],
  },
} satisfies Record<MinionRace, SupportSkills>
