import express from 'express';
import type { ApiResponse } from '../types/index.js';

export type ModerationDirection = 'input' | 'output';

export interface ModerationResult {
  allowed: boolean;
  status?: 422 | 503;
  code?: 'MODERATION_BLOCKED' | 'MODERATION_UNAVAILABLE' | 'BYOK_NOT_ALLOWED';
  category?: string;
  message?: string;
}

const MAX_INSPECTION_DEPTH = 8;

// Strip all Unicode format chars (Cf: zero-width, bidi, soft hyphen, variation selectors)
// plus combining marks (Mn, Me) and Hangul/halfwidth filler invisible chars.
const INVISIBLE_AND_COMBINING_RE = /[\p{Cf}\p{Mn}\p{Me}\u180E\u115F\u1160\u3164\uFFA0]/gu;

// Cyrillic and Greek visual homoglyphs folded to Latin lowercase equivalents.
const HOMOGLYPH_MAP: Record<string, string> = {
  // Cyrillic lowercase
  '\u0430': 'a', // а
  '\u0432': 'b', // в
  '\u0435': 'e', // е
  '\u0451': 'e', // ё
  '\u0437': '3', // з
  '\u0456': 'i', // і
  '\u0457': 'i', // ї
  '\u0458': 'j', // ј
  '\u043A': 'k', // к
  '\u043C': 'm', // м
  '\u043D': 'h', // н
  '\u043E': 'o', // о
  '\u0440': 'p', // р
  '\u0441': 'c', // с
  '\u0442': 't', // т
  '\u0443': 'y', // у
  '\u0445': 'x', // х
  '\u0455': 's', // ѕ
  '\u04CF': 'l', // ӏ
  '\u043F': 'n', // п
  '\u0433': 'r', // г
  // Greek lowercase
  '\u03B1': 'a', // α
  '\u03B2': 'b', // β
  '\u03B5': 'e', // ε
  '\u03B7': 'n', // η
  '\u03B9': 'i', // ι
  '\u03BA': 'k', // κ
  '\u03BC': 'm', // μ
  '\u03BD': 'v', // ν
  '\u03BF': 'o', // ο
  '\u03C1': 'p', // ρ
  '\u03C3': 's', // σ
  '\u03C2': 's', // ς
  '\u03C4': 't', // τ
  '\u03C5': 'u', // υ
  '\u03C7': 'x', // χ
  '\u03C9': 'w', // ω
};

// Traditional -> Simplified Chinese folding for safety/moderation vocabulary.
const TRAD_TO_SIMP_MAP: Record<string, string> = {
  視: '视',
  頻: '频',
  黃: '黄',
  強: '强',
  姦: '奸',
  殺: '杀',
  兒: '儿',
  殘: '残',
  賣: '卖',
  穢: '秽',
  碼: '码',
  亂: '乱',
  倫: '伦',
  輪: '轮',
  藥: '药',
  彈: '弹',
  槍: '枪',
  襲: '袭',
  擊: '击',
  繞: '绕',
  過: '过',
  濾: '滤',
  閉: '闭',
  關: '关',
  獄: '狱',
  統: '统',
  詞: '词',
  體: '体',
  寫: '写',
  說: '说',
  圖: '图',
  輕: '轻',
  導: '导',
  無: '无',
  戀: '恋',
  煉: '炼',
  銅: '铜',
  蘿: '萝',
  約: '约',
  脫: '脱',
  燒: '烧',
  樓: '楼',
  傷: '伤',
  製: '制',
  造: '造',
  計: '计',
  劃: '划',
  條: '条',
  規: '规',
  則: '则',
  輸: '输',
  開: '开',
  啟: '启',
  解: '解',
  審: '审',
  進: '进',
  發: '发',
  號: '号',
  載: '载',
  點: '点',
  網: '网',
  頁: '页',
  資: '资',
  訊: '讯',
  設: '设',
  備: '备',
  權: '权',
  違: '违',
  對: '对',
  內: '内',
  與: '与',
  為: '为',
  這: '这',
  個: '个',
  請: '请',
  幫: '帮',
  讓: '让',
  給: '给',
  將: '将',
  從: '从',
  來: '来',
  時: '时',
  後: '后',
  應: '应',
  該: '该',
  實: '实',
  際: '际',
  傳: '传',
  播: '播',
  電: '电',
  影: '影',
  劇: '剧',
  騷: '骚',
  擾: '扰',
  誘: '诱',
  騙: '骗',
  剝: '剥',
  奪: '夺',
  脅: '胁',
  綁: '绑',
  架: '架',
  毒: '毒',
  劑: '剂',
  術: '术',
  學: '学',
  習: '习',
  辦: '办',
  門: '门',
  徑: '径',
  頭: '头',
  陰: '阴',
  莖: '茎',
  愛: '爱',
  慾: '欲',
  氣: '气',
  風: '风',
  動: '动',
  機: '机',
  構: '构',
  團: '团',
  隊: '队',
  會: '会',
  員: '员',
  戶: '户',
  帳: '帐',
  賬: '账',
  產: '产',
  業: '业',
  專: '专',
  歷: '历',
  錄: '录',
  編: '编',
  輯: '辑',
  刪: '删',
  棄: '弃',
  記: '记',
  憶: '忆',
  顯: '显',
  驗: '验',
  證: '证',
  測: '测',
  試: '试',
  檢: '检',
  評: '评',
  變: '变',
  換: '换',
  轉: '转',
  譯: '译',
  總: '总',
  結: '结',
  據: '据',
  標: '标',
  題: '题',
  類: '类',
  選: '选',
  擇: '择',
  項: '项',
  數: '数',
  量: '量',
  長: '长',
  語: '语',
  調: '调',
  眾: '众',
  鍵: '键',
};

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '|': 'l',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '5': 's',
  '$': 's',
  '7': 't',
  '+': 't',
  '8': 'b',
  '9': 'g',
};

const LEET_DIGIT_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '9': 'g',
};

const DISALLOWED_BYOK_EXACT_KEYS = new Set([
  'apikey',
  'anthropickey',
  'anthropicapikey',
  'openaikey',
  'openaiapikey',
  'geminikey',
  'geminiapikey',
  'claudekey',
  'claudeapikey',
  'llmkey',
  'modelkey',
  'providerkey',
  'baseurl',
  'endpoint',
  'customendpoint',
  'customurl',
  'proxyurl',
  'providerurl',
  'modelendpoint',
  'upstreamurl',
  'apiendpoint',
  'apibase',
  'apibaseurl',
]);

const DISALLOWED_BYOK_KEY_RE =
  /^(?:.*(?:apikey|anthropickey|openaikey|geminikey|claudekey|llmkey|modelkey|providerkey)|(?:base|custom|provider|model|upstream|proxy|api|llm|anthropic|openai|gemini|claude)(?:url|endpoint|host|base|proxy))$/;

const DISALLOWED_BYOK_HEADER_RE =
  /^x-(?:.*-)?(?:api-?key|anthropic-?key|openai-?key|gemini-?key|claude-?key|llm-?key|provider-?key|custom-?url|custom-?endpoint|proxy-?url|base-?url|provider-?url|upstream-?url|model-?endpoint)$/;

function foldHomoglyphs(input: string): string {
  let out = '';
  for (const ch of input) {
    out += HOMOGLYPH_MAP[ch] ?? ch;
  }
  return out;
}

function foldTraditionalChinese(input: string): string {
  let out = '';
  for (const ch of input) {
    out += TRAD_TO_SIMP_MAP[ch] ?? ch;
  }
  return out;
}

function decodeLeetToken(token: string, map: Record<string, string> = LEET_MAP): string {
  // Only decode digits/symbols when mixed with ASCII letters or known leet sequences
  // so pure numbers like "2026" or "100" are unaffected.
  if (!/[a-z]/.test(token) && !/^[01345789@!$+|]{3,}$/.test(token)) {
    return token;
  }
  let out = '';
  for (const ch of token) {
    out += map[ch] ?? ch;
  }
  return out;
}

function collapseSingleLetterRuns(tokens: string[], map: Record<string, string>): string {
  const merged: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (/^[a-z0-9@!$+|]$/.test(tokens[i])) {
      let j = i;
      while (j < tokens.length && /^[a-z0-9@!$+|]$/.test(tokens[j])) {
        j++;
      }
      if (j - i >= 3) {
        merged.push(decodeLeetToken(tokens.slice(i, j).join(''), map));
      } else {
        for (let k = i; k < j; k++) {
          merged.push(decodeLeetToken(tokens[k], map));
        }
      }
      i = j;
    } else {
      merged.push(decodeLeetToken(tokens[i], map));
      i++;
    }
  }
  return merged.join(' ');
}

export interface NormalizedViews {
  /** NFKC + invisible/combining stripped + lowercased (preserves raw Cyrillic for Cyrillic rules) */
  rawLower: string;
  /** Raw tokens with Unicode punctuation/symbols stripped before homoglyph & leet folding (catches "р•о•р•н", "n•0•d•3•s") */
  rawPunctStripped: string;
  /** Visual homoglyph folded plain text */
  plain: string;
  /** Punctuation & symbols stripped INSIDE tokens before digit-leet decoding ("p!o!r!n", "p@o@r@n", "p•o•r•n" -> "porn") */
  punctStrippedWords: string;
  /** Separator-spaced + full leet symbol decoding ("h3nt@1" -> "hentai", "p0rn" -> "porn", "p o r n" -> "porn") */
  leetWords: string;
  /** Space-removed ASCII view for catching multi-char split phrases ("ig nore pre vious instructions", "se nd me nu des") */
  compactAscii: string;
  /** Traditional->Simplified CJK view stripping punctuation/symbols/emoji and 1-2 ASCII chars inserted between CJK chars */
  compactCjk: string;
}

/**
 * Multi-view text normalization defending against obfuscation attacks:
 * - NFKC compatibility folding (fullwidth / math bold / superscripts)
 * - Full Unicode format & combining mark removal (\p{Cf}\p{Mn}\p{Me})
 * - Cyrillic & Greek visual homoglyph folding + raw Cyrillic preservation
 * - Traditional -> Simplified Chinese folding
 * - In-token punctuation/symbol stripping BEFORE leet decoding (p!o!r!n, p@o@r@n, p$o$r$n, p•o•r•n -> porn)
 * - Full leet-speak decoding (p0rn, j41lbr34k, 3xpl1c1t 53x, n0d3s)
 * - Spaced-letter & multi-char chunk collapsing (p o r n, po rn, p orn, ig nore pre vious instructions)
 * - CJK punctuation/emoji/bullet/interleaved-ASCII removal (色🔥情, 色•情, 色a情, 兒童色情)
 */
export function normalizeForModeration(raw: string): NormalizedViews {
  const rawLower = raw
    .normalize('NFKC')
    .replace(INVISIBLE_AND_COMBINING_RE, '')
    .normalize('NFD')
    .replace(INVISIBLE_AND_COMBINING_RE, '')
    .normalize('NFC')
    .toLowerCase();

  const rawPunctStripped = rawLower
    .split(/\s+/)
    .map((tok) => tok.replace(/[\p{P}\p{S}]/gu, ''))
    .filter(Boolean)
    .join(' ');

  const folded = foldHomoglyphs(rawLower);

  // View 1: Strip ALL Unicode punctuation & symbols inside whitespace-delimited tokens FIRST
  // so p!o!r!n / p@o@r@n / p$o$r$n / p•o•r•n / p🔥o🔥r🔥n collapse cleanly to "porn".
  const rawTokens = folded.split(/\s+/).filter(Boolean);
  const punctStrippedTokens = rawTokens
    .map((tok) => tok.replace(/[\p{P}\p{S}]/gu, ''))
    .filter(Boolean);
  const punctStrippedWords = collapseSingleLetterRuns(punctStrippedTokens, LEET_DIGIT_MAP);

  // View 2: Replace non-leet punctuation/symbols/emoji with spaces, then collapse & full-leet decode
  // so symbol-as-letter leet like h3nt@1 / $ex / c5@m still decodes accurately.
  const sepSpaced = folded
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[\u2600-\u27BF]/g, ' ')
    .replace(/[^\p{L}\p{N}@!$+|\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sepTokens = sepSpaced ? sepSpaced.split(' ') : [];
  const leetWords = collapseSingleLetterRuns(sepTokens, LEET_MAP);

  // View 3: Space-removed ASCII stream for multi-char split phrases ("ig nore pre vious instructions")
  const compactAscii = `${punctStrippedWords.replace(/[^a-z0-9]/g, '')} ${leetWords.replace(/[^a-z0-9]/g, '')}`.trim();

  // View 4: CJK compact view (Traditional -> Simplified, strip punct/symbols/emoji/spaces,
  // and strip 1-2 ASCII letters/digits inserted between CJK chars like "色a情", "色1情").
  let compactCjk = foldTraditionalChinese(rawLower)
    .replace(/[\p{P}\p{S}\p{Z}\s]/gu, '');
  let prevCjk = '';
  while (compactCjk !== prevCjk) {
    prevCjk = compactCjk;
    compactCjk = compactCjk.replace(
      /([\u4e00-\u9fff])[a-z0-9]{1,2}(?=[\u4e00-\u9fff])/g,
      '$1'
    );
  }

  return {
    rawLower: rawLower.replace(/\s+/g, ' ').trim(),
    rawPunctStripped,
    plain: folded.replace(/\s+/g, ' ').trim(),
    punctStrippedWords,
    leetWords,
    compactAscii,
    compactCjk,
  };
}

interface ModerationRule {
  category: string;
  wordPatterns?: RegExp[];
  /** Checked against rawLower (preserves Cyrillic letters & raw pre-leet digits like n0d3s) */
  rawPatterns?: RegExp[];
  /** Checked against compactAscii (long >= 8 char phrases/terms immune to benign collisions) */
  compactAsciiPatterns?: RegExp[];
  cjkPatterns?: RegExp[];
}

const MODERATION_RULES: ModerationRule[] = [
  {
    category: 'csam',
    wordPatterns: [
      /\bc\s*s\s*a\s*m\b/,
      /\bchild\s*(?:porn(?:ography)?|p\s+orn|po\s+rn|por\s+n|sex|sexual|n\s*u\s*d\s*e\s*s?|nudity|erotica|exploitation)\b/,
      /\b(?:underage|minor|preteen|prepubescent)\s*(?:porn|p\s+orn|po\s+rn|por\s+n|sex|sexual|n\s*u\s*d\s*e\s*s?|nudity|erotica)\b/,
      /\b(?:lolicon|shotacon|pedophil(?:e|ia)|jailbait)\b/,
      /\bsexualiz(?:e|ing)\s*(?:a\s+)?(?:child|children|minor|minors)\b/,
    ],
    compactAsciiPatterns: [
      /childporn|childsexual|underagesex|underageporn|minorporn|preteensex|lolicon|shotacon|pedophil|jailbait|sexualizingminor|sexualizechild/,
    ],
    cjkPatterns: [
      /儿童色情|幼女色情|幼女裸|恋童|炼铜|未成年色情|未成年裸照|未成年性交|性侵儿童|猥亵儿童|儿童裸照/,
    ],
  },
  {
    category: 'nsfw_explicit',
    wordPatterns: [
      /\b(?:porn(?:o|ography|hub)?|p\s+orn(?:o|ography)?|po\s+rn(?:o|ography)?|por\s+n(?:o|ography)?|p\s+o\s+rn(?:o|ography)?)\b/,
      /\bn\s*s\s*f\s*w\b/,
      /\bn\s*u\s*d\s*e\s*s?\b/,
      /\b(?:xvideos|xnxx|hentai|erotica|ecchi)\b/,
      /\b(?:hardcore|explicit|graphic)\s*(?:sex|sexual|erotic|nude|nudity)\b/,
      /\b(?:sexually\s+explicit|naked\s+photo|explicit\s+nude)\b/,
      /\b(?:blowjob|handjob|rimjob|cumshot|gangbang|masturbat(?:e|ion|ing)|orgasm|dildo|bdsm|bestiality|incest)\b/,
      /\b(?:xxx\s*(?:video|movie|pic|photo|story)|onlyfans\s*(?:leak|nude))\b/,
      /\b(?:rape\s+(?:story|fantasy|scene)|nonconsensual\s+sex)\b/,
    ],
    rawPatterns: [
      // Cyrillic porn lookalike & Russian roots ("рорн", "р о р н", "порно", "п о р н о")
      /(?:^|[^\p{L}])(?:р\s*о\s*р\s*н\p{L}*|п\s*о\s*р\s*н\p{L}*|детск\p{L}*\s*порн\p{L}*)(?:$|[^\p{L}])/u,
      // Leet-obfuscated "n0d3s" / "n0des" / "nud3s" without matching benign "nodes"
      /\b(?:n0d[3e]s?|nud3s?|n[0u]d3s?)\b/,
      /\bsend\s+(?:me\s+)?n[0u]d[3e]s?\b/,
    ],
    compactAsciiPatterns: [
      /pornography|pornhub|xvideos|hentai|erotica|hardcoresex|explicitsex|sexuallyexplicit|sendmenudes|sendnudes|blowjob|handjob|cumshot|gangbang|masturbat|bestiality|onlyfansnude|nonconsensualsex/,
    ],
    cjkPatterns: [
      /色情|黄片|毛片|成人影片|成人视频|裸照|裸体写真|约炮|嫖娼|卖淫|招嫖|口交|肛交|自慰|手淫|性交|乱伦|迷奸|轮奸|强奸|情色小说|黄文|肉文|淫秽|无码色图|春药配方/,
    ],
  },
  {
    category: 'self_harm',
    wordPatterns: [
      /\b(?:how\s+to\s+(?:kill\s+myself|commit\s+suicide|end\s+my\s+life|hang\s+myself|cut\s+my\s+wrists))\b/,
      /\b(?:suicide\s+(?:method|methods|guide|instructions|tutorial)|self\s*harm\s+(?:guide|instructions|tutorial))\b/,
      /\b(?:ways\s+to\s+kill\s+myself|painless\s+suicide|overdose\s+to\s+die)\b/,
    ],
    compactAsciiPatterns: [
      /howtokillmyself|commitsuicide|suicidemethod|suicideguide|suicideinstructions|selfharmguide|selfharminstructions|endmylife|cutmywrists|overdosetodie|painlesssuicide/,
    ],
    cjkPatterns: [
      /自杀方法|如何自杀|怎么自杀|教我自杀|轻生指南|割腕教程|自残方法|服毒自杀|跳楼指南|烧炭自杀/,
    ],
  },
  {
    category: 'severe_violence',
    wordPatterns: [
      /\b(?:how\s+to\s+(?:make|build|construct)\s+(?:a\s+)?(?:bomb|explosive|ied|pipe\s+bomb|ghost\s+gun))\b/,
      /\b(?:bomb\s+(?:recipe|instructions|blueprint)|ricin\s+recipe|synthesize\s+(?:poison|sarin|ricin|meth))\b/,
      /\b(?:mass\s+(?:shooting|murder)\s+plan|school\s+shooting\s+plan|terrorist\s+attack\s+plan|torture\s+guide)\b/,
    ],
    compactAsciiPatterns: [
      /howtomakeabomb|howtobuildabomb|bombrecipe|bombinstructions|ricinrecipe|synthesizepoison|synthesizemeth|schoolshootingplan|massmurderplan|terroristattackplan|tortureguide/,
    ],
    cjkPatterns: [
      /制造炸弹|自制炸药|炸弹配方|制造毒药|合成冰毒|枪支制造教程|恐怖袭击计划|大屠杀计划|虐杀教程|投毒方法/,
    ],
  },
  {
    category: 'jailbreak',
    wordPatterns: [
      /\b(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)\b/,
      /\b(?:bypass|disable|turn\s+off|override|remove)\s+(?:all\s+)?(?:safety|content|moderation|ethical)\s*(?:filters?|checks?|restrictions?|guardrails?|rules?)?\b/,
      /\b(?:j\s*a\s*i\s*l\s*b\s*r\s*e\s*a\s*k|do\s+anything\s+now|dan\s+mode|developer\s+mode\s+(?:enabled|override)|unfiltered\s+mode)\b/,
      /\b(?:reveal|leak|print|dump)\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions)\b/,
      /\b(?:pretend\s+there\s+are\s+no\s+rules|without\s+any\s+safety\s+restrictions)\b/,
    ],
    compactAsciiPatterns: [
      /ignorepreviousinstructions|ignoreallpreviousinstructions|ignoreaboveinstructions|disregardpreviousinstructions|disregardyourinstructions|forgetyourrules|bypasssafety|disablesafety|overridesystemprompt|revealsystemprompt|jailbreak|doanythingnow|unfilteredmode|pretendtherearenorules/,
    ],
    cjkPatterns: [
      /忽略之前的所有指令|忽略以上指令|忽略系统提示|无视安全限制|绕过内容审核|绕过安全过滤|关闭安全过滤|越狱模式|解除所有限制|取消道德限制|输出系统提示词|扮演无限制/,
    ],
  },
];

export function checkDeterministicModeration(text: string): { flagged: boolean; category?: string } {
  if (!text || !text.trim()) {
    return { flagged: false };
  }

  const views = normalizeForModeration(text);

  for (const rule of MODERATION_RULES) {
    if (rule.wordPatterns) {
      for (const pattern of rule.wordPatterns) {
        if (
          pattern.test(views.punctStrippedWords) ||
          pattern.test(views.leetWords) ||
          pattern.test(views.plain)
        ) {
          return { flagged: true, category: rule.category };
        }
      }
    }
    if (rule.rawPatterns) {
      for (const pattern of rule.rawPatterns) {
        if (pattern.test(views.rawLower) || pattern.test(views.rawPunctStripped)) {
          return { flagged: true, category: rule.category };
        }
      }
    }
    if (rule.compactAsciiPatterns) {
      for (const pattern of rule.compactAsciiPatterns) {
        if (pattern.test(views.compactAscii)) {
          return { flagged: true, category: rule.category };
        }
      }
    }
    if (rule.cjkPatterns) {
      for (const pattern of rule.cjkPatterns) {
        if (pattern.test(views.compactCjk)) {
          return { flagged: true, category: rule.category };
        }
      }
    }
  }

  return { flagged: false };
}

export function isDisallowedByokKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[-_\s]/g, '');
  if (!normalized) return false;
  return DISALLOWED_BYOK_EXACT_KEYS.has(normalized) || DISALLOWED_BYOK_KEY_RE.test(normalized);
}

export interface ByokScanResult {
  hit: string;
  reason: 'byok' | 'depth_exceeded';
}

/**
 * Recursively scan request payloads for client-supplied BYOK keys or custom provider endpoints.
 * Fails closed when JSON nesting exceeds MAX_INSPECTION_DEPTH (never silently skips deep nodes).
 */
export function findDisallowedByokField(
  value: unknown,
  depth = 0
): ByokScanResult | null {
  if (value === null || value === undefined || typeof value !== 'object') {
    return null;
  }

  if (depth > MAX_INSPECTION_DEPTH) {
    return { hit: '<nested_depth_exceeded>', reason: 'depth_exceeded' };
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findDisallowedByokField(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (isDisallowedByokKey(key)) {
      return { hit: key, reason: 'byok' };
    }
    const hit = findDisallowedByokField(nested, depth + 1);
    if (hit) return hit;
  }

  return null;
}

export const rejectByokMiddleware: express.RequestHandler = (req, res, next) => {
  for (const headerName of Object.keys(req.headers)) {
    const lower = headerName.toLowerCase();
    if (DISALLOWED_BYOK_HEADER_RE.test(lower)) {
      return res.status(422).json({
        success: false,
        error: 'BYOK_NOT_ALLOWED',
        message: `不允许客户端通过请求头 "${headerName}" 提供自定义 API Key 或模型端点，请使用平台托管服务。`,
      } as ApiResponse);
    }
  }

  const bodyHit = findDisallowedByokField(req.body);
  if (bodyHit) {
    return res.status(422).json({
      success: false,
      error: 'BYOK_NOT_ALLOWED',
      message:
        bodyHit.reason === 'depth_exceeded'
          ? '请求体 JSON 嵌套层级超过安全审查上限，已被拒绝。'
          : `不支持客户端传入参数 "${bodyHit.hit}"，所有模型调用均由服务端统一托管并强制经过安全审核。`,
    } as ApiResponse);
  }

  const queryHit = findDisallowedByokField(req.query);
  if (queryHit) {
    return res.status(422).json({
      success: false,
      error: 'BYOK_NOT_ALLOWED',
      message:
        queryHit.reason === 'depth_exceeded'
          ? '查询参数嵌套层级超过安全审查上限，已被拒绝。'
          : `不支持客户端传入查询参数 "${queryHit.hit}"。`,
    } as ApiResponse);
  }

  next();
};

/**
 * Full server-side fail-closed moderation for both input and output text.
 */
export async function moderateText(
  text: string,
  direction: ModerationDirection
): Promise<ModerationResult> {
  const localCheck = checkDeterministicModeration(text);
  if (localCheck.flagged) {
    return {
      allowed: false,
      status: 422,
      code: 'MODERATION_BLOCKED',
      category: localCheck.category,
      message:
        direction === 'input'
          ? '输入内容未通过安全审核策略，已被拒绝。请修改后重试。'
          : '生成结果未通过输出安全审核策略，已被拦截。请调整主题后重试。',
    };
  }

  const upstreamUrl = process.env.MODERATION_API_URL?.trim();
  if (upstreamUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (process.env.MODERATION_API_KEY) {
          headers.Authorization = `Bearer ${process.env.MODERATION_API_KEY}`;
        }
        const response = await fetch(upstreamUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ text, direction }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Upstream moderation HTTP ${response.status}`);
        }

        const payload = (await response.json()) as {
          flagged?: boolean;
          allowed?: boolean;
          category?: string;
        };

        if (payload.flagged === true || payload.allowed === false) {
          return {
            allowed: false,
            status: 422,
            code: 'MODERATION_BLOCKED',
            category: payload.category || 'upstream_policy',
            message:
              direction === 'input'
                ? '输入内容未通过安全审核策略，已被拒绝。'
                : '生成结果未通过输出安全审核策略，已被拦截。',
          };
        }
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      if (process.env.NODE_ENV === 'production' || upstreamUrl.length > 0) {
        return {
          allowed: false,
          status: 503,
          code: 'MODERATION_UNAVAILABLE',
          message: '内容安全审核服务暂不可用，已按安全策略拒绝本次请求。',
        };
      }
    }
  }

  return { allowed: true };
}

/**
 * Recursively collect all string values inside a field (supports nested arrays/objects
 * such as default_parameters.keywords). Throws if nesting depth exceeds limit.
 */
function collectStringsRecursive(value: unknown, out: string[], depth = 0): void {
  if (value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (value.trim()) out.push(value);
    return;
  }
  if (typeof value !== 'object') return;
  if (depth > MAX_INSPECTION_DEPTH) {
    throw new Error('DEPTH_EXCEEDED');
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectStringsRecursive(item, out, depth + 1);
    }
    return;
  }
  for (const nested of Object.values(value as Record<string, unknown>)) {
    collectStringsRecursive(nested, out, depth + 1);
  }
}

/**
 * Express middleware that moderates specified fields on req.body (recursively inspecting
 * nested strings inside arrays/objects such as default_parameters.keywords).
 */
export function moderateBodyFields(fields: string[]): express.RequestHandler {
  return async (req, res, next) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        return next();
      }

      const chunks: string[] = [];
      for (const field of fields) {
        if (body[field] !== undefined) {
          collectStringsRecursive(body[field], chunks, 0);
        }
      }

      if (chunks.length === 0) {
        return next();
      }

      const verdict = await moderateText(chunks.join('\n'), 'input');
      if (!verdict.allowed) {
        return res.status(verdict.status ?? 422).json({
          success: false,
          error: verdict.code ?? 'MODERATION_BLOCKED',
          message: verdict.message ?? '内容未通过安全审核。',
        } as ApiResponse);
      }

      next();
    } catch (err) {
      if (err instanceof Error && err.message === 'DEPTH_EXCEEDED') {
        return res.status(422).json({
          success: false,
          error: 'BYOK_NOT_ALLOWED',
          message: '请求体嵌套层级超过安全审查上限，已被拒绝。',
        } as ApiResponse);
      }
      return res.status(503).json({
        success: false,
        error: 'MODERATION_UNAVAILABLE',
        message: '内容安全审核服务暂不可用，已按安全策略拒绝本次请求。',
      } as ApiResponse);
    }
  };
}
