// Ultra-lightweight (< 3KB) Chinese phonetic normalizer & Levenshtein matcher
// Maps common Traditional/Simplified characters & speech-recognition homophones
// into canonical fuzzy pinyin syllables for < 1ms voice error correction.

const PY_GROUPS: [string, string][] = [
  ['xue', '雪血學'],
  ['li', '莉麗利理力里李立離梨粒勵例歷曆'],
  ['ke', '柯科克客可刻殼顆棵苛磕'],
  ['er', '爾耳二兒而'],
  ['te', '特'],
  ['de', '德得的'],
  ['gong', '公功攻共供宮'],
  ['niu', '牛扭紐'],
  ['bu', '布卜不部步簿捕補'],
  ['pu', '普撲鋪'],
  ['luo', '洛羅蘿落絡'],
  ['lao', '勞老'],
  ['lu', '盧路露陸魯鹿錄'],
  ['tan', '彈談炭嘆'],
  ['she', '射設社蛇涉'],
  ['shi', '史師十時什使始士市事世式試勢'],
  ['si', '斯思司絲死四似寺'],
  ['pai', '派拍排牌'],
  ['pei', '佩培沛陪配'],
  ['bao', '保寶爆抱包報'],
  ['jie', '潔傑結捷街節借界戒'],
  ['xi', '西希熙吸息席洗喜細戲系'],
  ['ni', '妮尼泥你擬逆匿'],
  ['ta', '塔他她它踏塌'],
  ['da', '達大打搭'],
  ['mai', '麥邁賣埋'],
  ['po', '破珀'],
  ['bo', '波博伯渤勃播撥'],
  ['ai', '艾愛埃矮礙'],
  ['mo', '莫魔墨默末沒抹陌漠'],
  ['ti', '提蒂體替踢題'],
  ['hei', '黑'],
  ['ya', '鴉壓呀鴨亞雅芽牙'],
  ['a', '阿啊'],
  ['pa', '帕怕爬'],
  ['ba', '巴霸八把吧罷'],
  ['la', '拉辣啦蠟臘'],
  ['na', '娜納那拿哪'],
  ['ang', '昂'],
  ['ka', '卡咖喀'],
  ['jia', '加伽賈家假價架'],
  ['bi', '比畢碧筆彼閉幣避壁必'],
  ['wei', '位薇維微威為未味衛'],
  ['yuan', '元員原園圓遠'],
  ['sha', '沙莎殺砂煞'],
  ['sa', '薩撒灑'],
  ['suo', '索鎖所縮'],
  ['di', '迪敵弟帝低底地第遞抵'],
  ['bei', '貝蓓倍背備杯悲卑'],
  ['mei', '魅梅美妹每沒媒煤'],
  ['xian', '先賢憲現線限'],
  ['sheng', '生升聲勝省'],
  ['sen', '森'],
  ['shen', '深神身伸審'],
  ['ji', '姬吉基極幾機記計繼'],
  ['qi', '奇琪齊期七起氣企器汽'],
  ['ge', '格葛戈哥各割個閣革'],
  ['se', '瑟色塞'],
  ['lai', '萊來賴'],
  ['lei', '雷累類淚蕾'],
  ['an', '安暗按案岸鞍'],
  ['hu', '琥虎胡湖護互呼'],
  ['xiao', '小校消銷笑效'],
  ['bai', '拜白百敗'],
  ['lun', '倫輪論'],
  ['lan', '蘭藍欄攔爛'],
  ['fu', '夫弗福芙服附負付副'],
  ['shang', '上商傷賞'],
  ['tu', '圖徒途塗土吐兔'],
  ['kui', '奎虧'],
  ['zi', '茲子紫自字資姿'],
  ['xin', '信新心辛欣'],
  ['fan', '范凡煩反範犯飯'],
  ['yi', '伊異一以已意易義議藝'],
  ['zhen', '珍真鎮振震針'],
  ['bang', '邦幫綁榜'],
  ['ao', '奧澳傲'],
  ['ou', '歐偶區'],
  ['shan', '山閃善扇'],
  ['mu', '姆母木目幕牧墓'],
  ['qie', '切且'],
  ['man', '曼慢漫滿蔓'],
  ['han', '漢寒汗含喊'],
  ['liu', '琉流留劉六'],
  ['dao', '道到倒導島'],
  ['cha', '查察茶插差'],
  ['kai', '凱開概'],
  ['mi', '米密迷謎蜜秘'],
  ['fen', '芬分粉份奮'],
  ['jiu', '啾就九久酒救舊'],
  ['zhu', '朱祝豬茱主住注助'],
  ['xie', '謝斜寫卸鞋'],
  ['xia', '夏下嚇'],
  ['jian', '健見件建劍間簡'],
  ['zhi', '治知之只指紙志至制製止'],
  ['ze', '澤則責擇'],
  ['yong', '勇用永湧詠'],
  ['zai', '載在再'],
  ['tian', '天田甜添'],
  ['lang', '狼朗浪廊'],
  ['xing', '星行形型醒興'],
  ['nuo', '諾挪'],
  ['wa', '娃蛙挖瓦'],
  ['wen', '文溫聞問穩'],
  ['kuang', '狂框礦'],
  ['ying', '鷹英影映應硬'],
  ['lie', '獵列烈裂'],
  ['ren', '人任認忍'],
  ['jiao', '椒交教較角叫腳'],
  ['rui', '瑞銳'],
  ['hao', '號好豪毫'],
  ['kang', '康抗'],
  ['gu', '古谷骨鼓固故顧'],
  ['ben', '奔本'],
  ['teng', '騰疼'],
  ['dian', '電店點典'],
  ['wu', '烏無五武舞物務誤'],
  ['gai', '蓋改該'],
  ['feng', '風封峰鋒瘋'],
  ['he', '和合河何核盒'],
  ['jin', '禁近進盡金今津斤僅謹緊'],
  ['fang', '方放防房芳芳訪仿'],
  ['wo', '我握沃臥窩'],
  ['dui', '隊對兌'],
  ['you', '友有右又由遊游油郵'],
  ['qing', '清情青輕晴請親'],
  ['chu', '除出處初儲觸'],
  ['qu', '取曲去區驅趨'],
  ['guan', '關官觀管館慣'],
  ['ting', '停聽庭挺'],
  ['ming', '明名鳴命'],
  ['ma', '瑪馬媽碼罵'],
  ['pi', '皮披疲脾'],
  ['ci', '刺次詞此磁'],
  ['duo', '多朵躲'],
  ['su', '蘇素速宿'],
  ['chao', '超潮吵炒'],
  ['xiu', '修休秀袖'],
  ['zhe', '哲這者折'],
  ['lin', '林琳臨鄰'],
  ['en', '恩'],
  ['o', '哦'],
  ['e', '俄惡額鵝'],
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
    } else if (/[\u4e00-\u9fff]/.test(ch)) {
      // Preserve unknown CJK character so string length doesn't collapse silently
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
