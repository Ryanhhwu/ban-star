// Ultra-lightweight (< 3KB) Chinese phonetic normalizer & Levenshtein matcher
// Maps common Traditional/Simplified characters & speech-recognition homophones
// into canonical fuzzy pinyin syllables for < 1ms voice error correction.

const PY_GROUPS: [string, string][] = [
  ['xue', '雪血學'],
  ['li', '莉麗利理力里李立離'],
  ['ke', '柯科克客可刻殼'],
  ['er', '爾耳二兒而'],
  ['te', '特'],
  ['de', '德得的'],
  ['gong', '公功攻'],
  ['niu', '牛扭'],
  ['bu', '布卜不部步'],
  ['pu', '普'],
  ['luo', '洛羅蘿'],
  ['lao', '勞'],
  ['lu', '盧路露陸魯鹿'],
  ['tan', '彈'],
  ['she', '射設社'],
  ['shi', '史師十時什'],
  ['si', '斯思司絲死四'],
  ['pai', '派'],
  ['pei', '佩培沛陪'],
  ['bao', '保寶爆抱'],
  ['jie', '潔傑結捷街節'],
  ['xi', '西希熙吸息席'],
  ['ni', '妮尼泥你擬'],
  ['ta', '塔'],
  ['da', '達大'],
  ['mai', '麥邁賣'],
  ['po', '破珀'],
  ['bo', '波博伯渤勃'],
  ['ai', '艾愛埃矮'],
  ['mo', '莫魔墨默末'],
  ['ti', '提蒂體替踢'],
  ['hei', '黑'],
  ['ya', '鴉壓呀鴨亞雅芽'],
  ['a', '阿'],
  ['pa', '帕'],
  ['ba', '巴霸八'],
  ['la', '拉辣啦'],
  ['na', '娜納'],
  ['ang', '昂'],
  ['ka', '卡咖'],
  ['jia', '加伽賈'],
  ['bi', '比畢碧筆彼'],
  ['wei', '位薇維微威'],
  ['yuan', '元員'],
  ['sha', '沙莎殺'],
  ['sa', '薩'],
  ['suo', '索'],
  ['di', '迪敵弟帝'],
  ['bei', '貝蓓倍背'],
  ['mei', '魅梅美妹每沒'],
  ['xian', '先賢憲'],
  ['sheng', '生升'],
  ['sen', '森'],
  ['shen', '深'],
  ['ji', '姬吉基極幾'],
  ['qi', '奇琪齊'],
  ['ge', '格葛戈哥各'],
  ['se', '瑟色'],
  ['lai', '萊來賴'],
  ['lei', '雷'],
  ['an', '安暗按'],
  ['hu', '琥'],
  ['xiao', '小校'],
  ['bai', '拜'],
  ['lun', '倫'],
  ['lan', '蘭藍'],
  ['fu', '夫弗福芙'],
  ['shang', '上'],
  ['tu', '圖徒'],
  ['kui', '奎'],
  ['zi', '茲子'],
  ['xin', '信新'],
  ['fan', '范'],
  ['yi', '伊異'],
  ['zhen', '珍'],
  ['bang', '邦'],
  ['ao', '奧'],
  ['ou', '歐偶'],
  ['shan', '山'],
  ['mu', '姆'],
  ['qie', '切'],
  ['man', '曼'],
  ['han', '漢'],
  ['liu', '琉'],
  ['dao', '道'],
  ['cha', '查'],
  ['kai', '凱'],
  ['mi', '米密迷謎蜜'],
  ['fen', '芬'],
  ['jiu', '啾'],
  ['zhu', '朱祝豬茱'],
  ['xie', '謝斜寫'],
  ['xia', '夏'],
  ['jian', '健'],
  ['zhi', '治'],
  ['ze', '澤'],
  ['yong', '勇'],
  ['zai', '載'],
  ['tian', '天'],
  ['lang', '狼朗'],
  ['xing', '星'],
  ['nuo', '諾'],
  ['wa', '娃蛙'],
  ['wen', '文溫'],
  ['kuang', '狂'],
  ['ying', '鷹'],
  ['lie', '獵'],
  ['ren', '人'],
  ['jiao', '椒'],
  ['rui', '瑞'],
  ['hao', '號'],
  ['kang', '康'],
  ['gu', '古'],
  ['ben', '奔'],
  ['teng', '騰'],
  ['dian', '電'],
  ['wu', '烏'],
  ['gai', '蓋'],
  ['feng', '風'],
  ['he', '和'],
];

const CHAR_PY: Record<string, string> = {};
for (const [py, chars] of PY_GROUPS) {
  for (const ch of chars) {
    CHAR_PY[ch] = py;
  }
}

function foldPhonetic(py: string): string {
  return py
    .replace(/^zh/, 'z')
    .replace(/^ch/, 'c')
    .replace(/^sh/, 's')
    .replace(/^n/, 'l')
    .replace(/^f/, 'h')
    .replace(/eng$/, 'en')
    .replace(/ing$/, 'in')
    .replace(/ang$/, 'an');
}

export function toFuzzyPhonetic(text: string): string {
  const out: string[] = [];
  for (const ch of text.trim().toLowerCase()) {
    if (CHAR_PY[ch]) {
      out.push(foldPhonetic(CHAR_PY[ch]));
    } else if (/[a-z0-9]/.test(ch)) {
      out.push(ch);
    }
  }
  return out.join('');
}

export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function phoneticSimilarity(a: string, b: string): number {
  const pa = toFuzzyPhonetic(a);
  const pb = toFuzzyPhonetic(b);
  if (!pa || !pb) return 0;
  if (pa === pb) return 1;
  const maxLen = Math.max(pa.length, pb.length);
  const dist = editDistance(pa, pb);
  return Math.max(0, 1 - dist / maxLen);
}
