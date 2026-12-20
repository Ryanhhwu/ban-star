export interface BrawlerStaticInfo {
  zh: string;
  role: 'damage_dealer' | 'marksman' | 'assassin' | 'tank' | 'support' | 'controller' | 'artillery';
  range: 'short' | 'medium' | 'long';
  wall_break: boolean;
}

export const ROLE_SHORT_LABELS: Record<BrawlerStaticInfo['role'], string> = {
  damage_dealer: '火',
  marksman: '射',
  assassin: '刺',
  tank: '坦',
  support: '輔',
  controller: '控',
  artillery: '投',
};

export const ROLE_LABELS: Record<BrawlerStaticInfo['role'], string> = {
  damage_dealer: '火力輸出',
  marksman: '神射手',
  assassin: '刺客',
  tank: '坦克',
  support: '輔助',
  controller: '控場',
  artillery: '投擲',
};

export const RANGE_LABELS: Record<BrawlerStaticInfo['range'], string> = {
  short: '近距離',
  medium: '中距離',
  long: '遠距離',
};

export const MAP_ZH_NAMES: Record<string, string> = {
  'Out in the Open': '空曠荒野',
  'New Horizons': '新地平線',
  'Shooting Star': '射擊之星',
  'Dueling Beetles': '甲蟲決鬥',
  'Undermine': '十面埋伏',
  'Center Stage': '中心舞台',
  'Pinball Dreams': '夢幻彈珠',
  'Triple Dribble': '三重威脅',
  'Bridge Too Far': '遙遠的橋',
  'Layer Cake': '夾心蛋糕',
  "Belle's Rock": '搖滾蓓爾',
  'Belles Rock': '搖滾蓓爾',
  'Open Business': '開門大吉',
  'Hard Rock Mine': '堅石礦井',
  'Double Swoosh': '咻咻作響',
  'Canal Grande': '大運河',
  'Safe Zone': '安全區域',
  'Kaboom Canyon': '轟隆峽谷',
  'Hot Potato': '燙手山芋',
  'Ring of Fire': '灼熱火圈',
  'Parallel Plays': '平行遊戲',
  'Flaring Phoenix': '烈焰鳳凰',
  'Goldarm Gulch': '金臂峽谷',
  'Sneaky Fields': '綠蔭球場',
  'Beach Ball': '沙灘足球',
  'Super Beach': '超級沙灘',
  'Hideout': '草叢迷蹤',
  'Dry Season': '乾燥季節',
  'Gem Fort': '寶石要塞',
  'Last Stop': '終點站',
  'Acute Angle': '銳角',
  'Rustic Arcade': '復古街機',
};

export const BRAWLER_INFO: Record<string, BrawlerStaticInfo> = {
  SHELLY: { zh: '雪莉', role: 'damage_dealer', range: 'short', wall_break: true },
  COLT: { zh: '柯爾特', role: 'damage_dealer', range: 'long', wall_break: true },
  BULL: { zh: '狂牛', role: 'tank', range: 'short', wall_break: true },
  BROCK: { zh: '布洛克', role: 'marksman', range: 'long', wall_break: true },
  RICO: { zh: '彈射', role: 'damage_dealer', range: 'long', wall_break: false },
  SPIKE: { zh: '史派克', role: 'damage_dealer', range: 'medium', wall_break: false },
  BARLEY: { zh: '保力', role: 'artillery', range: 'medium', wall_break: false },
  JESSIE: { zh: '潔西', role: 'controller', range: 'medium', wall_break: false },
  NITA: { zh: '妮塔', role: 'damage_dealer', range: 'medium', wall_break: false },
  DYNAMIKE: { zh: '爆破麥克', role: 'artillery', range: 'medium', wall_break: true },
  'EL PRIMO': { zh: '艾爾普里莫', role: 'tank', range: 'short', wall_break: true },
  MORTIS: { zh: '莫提斯', role: 'assassin', range: 'short', wall_break: false },
  CROW: { zh: '鴉', role: 'assassin', range: 'long', wall_break: false },
  POCO: { zh: '波可', role: 'support', range: 'medium', wall_break: false },
  BO: { zh: '鷹獵人 爆', role: 'controller', range: 'long', wall_break: true },
  PIPER: { zh: '小辣椒', role: 'marksman', range: 'long', wall_break: true },
  PAM: { zh: '帕姆', role: 'support', range: 'medium', wall_break: false },
  TARA: { zh: '塔拉', role: 'damage_dealer', range: 'medium', wall_break: true },
  DARRYL: { zh: '達里爾', role: 'tank', range: 'short', wall_break: false },
  PENNY: { zh: '佩妮', role: 'controller', range: 'medium', wall_break: false },
  FRANK: { zh: '法蘭克', role: 'tank', range: 'short', wall_break: true },
  GENE: { zh: '吉恩', role: 'controller', range: 'long', wall_break: true },
  TICK: { zh: '滴答', role: 'artillery', range: 'long', wall_break: true },
  LEON: { zh: '里昂', role: 'assassin', range: 'medium', wall_break: false },
  ROSA: { zh: '羅莎', role: 'tank', range: 'short', wall_break: false },
  CARL: { zh: '卡爾', role: 'damage_dealer', range: 'medium', wall_break: false },
  BIBI: { zh: '嗶嗶', role: 'tank', range: 'short', wall_break: false },
  '8-BIT': { zh: '比特8號', role: 'damage_dealer', range: 'long', wall_break: false },
  SANDY: { zh: '沙迪', role: 'controller', range: 'medium', wall_break: false },
  BEA: { zh: '碧兒', role: 'marksman', range: 'long', wall_break: false },
  EMZ: { zh: '艾謎', role: 'controller', range: 'medium', wall_break: false },
  'MR. P': { zh: 'MR. P', role: 'controller', range: 'long', wall_break: false },
  MAX: { zh: '麥克絲', role: 'support', range: 'medium', wall_break: false },
  JACKY: { zh: '賈姬', role: 'tank', range: 'short', wall_break: false },
  GALE: { zh: '格爾', role: 'controller', range: 'medium', wall_break: false },
  NANI: { zh: '納妮', role: 'marksman', range: 'long', wall_break: true },
  SPROUT: { zh: '芽芽', role: 'artillery', range: 'long', wall_break: false },
  SURGE: { zh: '奔騰', role: 'damage_dealer', range: 'medium', wall_break: false },
  COLETTE: { zh: '葛蕾特', role: 'damage_dealer', range: 'long', wall_break: false },
  AMBER: { zh: '安珀', role: 'controller', range: 'medium', wall_break: false },
  LOU: { zh: '阿魯', role: 'controller', range: 'long', wall_break: false },
  BYRON: { zh: '拜倫', role: 'support', range: 'long', wall_break: false },
  EDGAR: { zh: '艾德加', role: 'assassin', range: 'short', wall_break: false },
  RUFFS: { zh: '拉夫', role: 'support', range: 'long', wall_break: true },
  STU: { zh: '駛徒', role: 'assassin', range: 'medium', wall_break: true },
  BELLE: { zh: '蓓爾', role: 'marksman', range: 'long', wall_break: false },
  SQUEAK: { zh: '斯威克', role: 'controller', range: 'medium', wall_break: false },
  GROM: { zh: '葛羅姆', role: 'artillery', range: 'long', wall_break: true },
  BUZZ: { zh: '霸子', role: 'assassin', range: 'short', wall_break: false },
  GRIFF: { zh: '格里夫', role: 'controller', range: 'medium', wall_break: true },
  ASH: { zh: '阿信', role: 'tank', range: 'short', wall_break: false },
  MEG: { zh: '梅格', role: 'tank', range: 'medium', wall_break: false },
  LOLA: { zh: '蘿拉', role: 'damage_dealer', range: 'long', wall_break: false },
  FANG: { zh: '范', role: 'assassin', range: 'medium', wall_break: false },
  EVE: { zh: '異芙', role: 'damage_dealer', range: 'long', wall_break: false },
  JANET: { zh: '珍娜', role: 'marksman', range: 'long', wall_break: false },
  BONNIE: { zh: '邦妮', role: 'marksman', range: 'long', wall_break: false },
  OTIS: { zh: '歐提斯', role: 'controller', range: 'medium', wall_break: false },
  SAM: { zh: '山姆', role: 'assassin', range: 'short', wall_break: false },
  GUS: { zh: '格斯', role: 'support', range: 'long', wall_break: false },
  BUSTER: { zh: '巴斯特', role: 'tank', range: 'short', wall_break: false },
  CHESTER: { zh: '查斯特', role: 'damage_dealer', range: 'medium', wall_break: true },
  GRAY: { zh: '蓋瑞', role: 'support', range: 'long', wall_break: true },
  MANDY: { zh: '曼蒂', role: 'marksman', range: 'long', wall_break: false },
  'R-T': { zh: 'R-T', role: 'damage_dealer', range: 'long', wall_break: false },
  WILLOW: { zh: '葳洛', role: 'controller', range: 'medium', wall_break: false },
  MAISIE: { zh: '麥希', role: 'marksman', range: 'long', wall_break: false },
  HANK: { zh: '漢克', role: 'tank', range: 'short', wall_break: false },
  CORDELIUS: { zh: '康迪留斯', role: 'assassin', range: 'short', wall_break: false },
  DOUG: { zh: '道格', role: 'support', range: 'short', wall_break: false },
  PEARL: { zh: '珀爾', role: 'damage_dealer', range: 'medium', wall_break: true },
  CHUCK: { zh: '查克', role: 'controller', range: 'medium', wall_break: false },
  CHARLIE: { zh: '查莉', role: 'controller', range: 'long', wall_break: false },
  MICO: { zh: '米可', role: 'assassin', range: 'short', wall_break: false },
  KIT: { zh: '凱特', role: 'support', range: 'short', wall_break: false },
  'LARRY & LAWRIE': { zh: '賴瑞和羅瑞', role: 'artillery', range: 'medium', wall_break: false },
  MELODIE: { zh: '美樂蒂', role: 'assassin', range: 'medium', wall_break: false },
  ANGELO: { zh: '安傑洛', role: 'marksman', range: 'long', wall_break: false },
  DRACO: { zh: '德拉古', role: 'tank', range: 'short', wall_break: false },
  LILY: { zh: '莉莉', role: 'assassin', range: 'short', wall_break: false },
  BERRY: { zh: '貝瑞', role: 'support', range: 'medium', wall_break: false },
  CLANCY: { zh: '克蘭西', role: 'damage_dealer', range: 'medium', wall_break: false },
  MOE: { zh: '莫', role: 'damage_dealer', range: 'medium', wall_break: false },
  KENJI: { zh: '賢治', role: 'assassin', range: 'short', wall_break: false },
  JUJU: { zh: '茱茱', role: 'artillery', range: 'medium', wall_break: false },
  SHADE: { zh: '謝德', role: 'assassin', range: 'short', wall_break: false },
  MEEPLE: { zh: '謎寶', role: 'controller', range: 'medium', wall_break: false },
  OLLIE: { zh: '奧利', role: 'tank', range: 'short', wall_break: false },
  FINX: { zh: '芬克斯', role: 'controller', range: 'medium', wall_break: false },
  LUMI: { zh: '露米', role: 'damage_dealer', range: 'medium', wall_break: false },
  ALLI: { zh: '愛莉', role: 'assassin', range: 'short', wall_break: false },
  BOLT: { zh: '博爾特', role: 'damage_dealer', range: 'medium', wall_break: false },
  COSMO: { zh: '科斯莫', role: 'controller', range: 'medium', wall_break: false },
  DAMIAN: { zh: '達米安', role: 'tank', range: 'short', wall_break: false },
  GIGI: { zh: '琪琪', role: 'assassin', range: 'short', wall_break: false },
  GLOWY: { zh: '格魯伊', role: 'support', range: 'medium', wall_break: false },
  'JAE-YONG': { zh: '載勇', role: 'support', range: 'medium', wall_break: false },
  KAZE: { zh: '小風', role: 'assassin', range: 'short', wall_break: false },
  MINA: { zh: '蜜娜', role: 'damage_dealer', range: 'medium', wall_break: false },
  NAJIA: { zh: '娜吉亞', role: 'damage_dealer', range: 'medium', wall_break: false },
  NORI: { zh: '憲', role: 'assassin', range: 'short', wall_break: false },
  PIERCE: { zh: '皮爾斯', role: 'marksman', range: 'long', wall_break: false },
  REY: { zh: '雷伊', role: 'marksman', range: 'long', wall_break: false },
  RUBY: { zh: '露比', role: 'damage_dealer', range: 'medium', wall_break: false },
  SIRIUS: { zh: '西里烏斯', role: 'controller', range: 'long', wall_break: false },
  'STARR NOVA': { zh: '絲塔諾娃', role: 'controller', range: 'medium', wall_break: false },
  'THUNDER FROGS': { zh: '雷電蛙', role: 'damage_dealer', range: 'medium', wall_break: false },
  TRUNK: { zh: '特朗克', role: 'tank', range: 'short', wall_break: false },
  VINCE: { zh: '文斯', role: 'damage_dealer', range: 'medium', wall_break: false },
  WENDY: { zh: '溫蒂', role: 'support', range: 'medium', wall_break: false },
  ZIGGY: { zh: '茲奇', role: 'damage_dealer', range: 'medium', wall_break: false },
};

const DYNAMIC_MAP_ZH: Record<string, string> = {};
const DYNAMIC_BRAWLER_ZH: Record<string, string> = {};

export function registerZhTwOverrides(data: {
  brawlers?: Record<string, string>;
  maps?: Record<string, string>;
}): void {
  if (data.brawlers) {
    Object.entries(data.brawlers).forEach(([k, v]) => {
      DYNAMIC_BRAWLER_ZH[k.toUpperCase()] = v;
    });
  }
  if (data.maps) {
    Object.entries(data.maps).forEach(([k, v]) => {
      DYNAMIC_MAP_ZH[k] = v;
    });
  }
}

export function getMapZhName(englishName: string): string {
  return MAP_ZH_NAMES[englishName] ?? DYNAMIC_MAP_ZH[englishName] ?? englishName;
}

export function getBrawlerStaticInfo(
  englishName: string,
  fallback?: { role?: string; range?: string; wall_break?: boolean }
): BrawlerStaticInfo {
  const key = englishName.trim().toUpperCase();
  if (BRAWLER_INFO[key]) {
    return BRAWLER_INFO[key];
  }
  return {
    zh: DYNAMIC_BRAWLER_ZH[key] ?? englishName,
    role: (fallback?.role as BrawlerStaticInfo['role']) ?? 'damage_dealer',
    range: (fallback?.range as BrawlerStaticInfo['range']) ?? 'medium',
    wall_break: fallback?.wall_break ?? false,
  };
}

const HOMOPHONE_GROUPS = [
  '莉麗利理力里李',
  '貝蓓培佩倍背',
  '柯科克客可刻',
  '爾耳二兒',
  '斯史思司師絲死',
  '蒂提迪的弟帝',
  '羅洛蘿勞盧路魯',
  '傑潔結捷姐',
  '妮尼泥你',
  '艾愛埃矮',
  '梅美魅妹每',
  '安阿暗按',
  '亞雅呀壓',
  '拉娜辣啦',
  '卡加伽咖',
  '布普卜波珀破',
  '特德得',
  '森生深升',
  '歐奧偶',
  '吉基極幾',
  '索莎沙薩殺',
  '塔達大',
  '麥邁賣',
  '雷萊來賴',
  '比畢碧筆彼',
  '帕巴霸八',
  '格葛戈哥各',
  '莫魔墨默沒',
  '朱啾祝豬',
  '謝夏斜寫',
  '菲費飛非',
  '露路陸魯鹿',
  '米密迷',
  '倫蘭藍',
  '威薇維微為',
  '法發',
  '夫弗福',
  '鴉壓呀鴨',
  '珀波破',
  '恩嗯',
  '佩培沛',
];

const CHAR_TO_CANONICAL = new Map<string, string>();
for (const group of HOMOPHONE_GROUPS) {
  const canonical = group[0];
  for (const ch of group) {
    CHAR_TO_CANONICAL.set(ch, canonical);
  }
}

export function normalizeZhHomophone(text: string): string {
  return Array.from(text.trim())
    .map((ch) => CHAR_TO_CANONICAL.get(ch) ?? ch)
    .join('');
}

// Extra Taiwan spoken aliases / common nicknames for voice & search
export const SPOKEN_ALIASES: Record<string, string[]> = {
  '8-BIT': ['8比特', '八比特', '八位元'],
  'EL PRIMO': ['普里莫', '艾爾', '摔角手'],
  'MR. P': ['p先生', '皮先生', '企鵝'],
  SPIKE: ['仙人掌', '史派克', '斯派克'],
  CROW: ['烏鴉', '黑鴉', '鴉'],
  FRANK: ['法蘭克', '弗蘭肯', '大槌'],
  AMBER: ['琥珀', '安柏'],
  LOU: ['小羅', '路'],
  BELLE: ['貝兒', '蓓爾', '貝爾'],
  PIPER: ['派珀', '佩珀', '佩佩'],
  SHELLY: ['雪莉', '雪麗'],
  MORTIS: ['莫提斯', '莫蒂斯', '鏟子'],
  BYRON: ['拜倫', '白倫'],
  EDGAR: ['艾德加', '艾德嘉'],
  COLT: ['柯爾特', '科爾特'],
  BROCK: ['布洛克', '布魯克'],
  DYNAMIKE: ['爆破麥克', '麥克'],
  TICK: ['迪克', '的克'],
  BARLEY: ['保力', '酒保'],
  STU: ['斯圖', '思圖'],
  GENE: ['吉恩', '基恩'],
  SANDY: ['沙迪', '山迪'],
  MAX: ['麥克絲', '麥克斯'],
  GALE: ['格爾', '蓋爾'],
  SURGE: ['瑟奇', '色奇'],
  COLETTE: ['柯萊特', '科萊特'],
  MELODIE: ['梅洛迪', '美樂蒂'],
  ANGELO: ['安吉洛', '安傑羅'],
  KENJI: ['健二', '賢治'],
  JUJU: ['啾啾', '朱朱'],
  MEEPLE: ['米普', '米普爾'],
};

export function matchesBrawlerSearch(englishName: string, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const en = englishName.toLowerCase();
  if (en.includes(q)) return true;

  const info = getBrawlerStaticInfo(englishName);
  const zh = info.zh.toLowerCase();
  if (zh.includes(q)) return true;

  // Homophone-normalized match (e.g. "雪麗" matches "雪莉", "貝爾" matches "貝兒")
  const normZh = normalizeZhHomophone(zh);
  const normQ = normalizeZhHomophone(q);
  if (normZh.includes(normQ)) return true;

  // Fuzzy character overlap for Chinese queries >= 2 chars
  const qChars = Array.from(normQ).filter((c) => /[\u4e00-\u9fff]/.test(c));
  if (qChars.length >= 2) {
    const zhSet = new Set(Array.from(normZh));
    const hits = qChars.filter((c) => zhSet.has(c)).length;
    if (hits / qChars.length >= 0.6) return true;
  }

  return false;
}
