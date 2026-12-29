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

const ZERO_WIDTH_AND_INVISIBLE_RE =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u061C\u180E\u115F\u1160\u3164\uFFA0\uFE0E\uFE0F]/g;

const COMBINING_MARKS_RE = /[\u0300-\u036F]/g;

// Cyrillic and Greek homoglyphs commonly abused to evade Latin keyword filters.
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

const DISALLOWED_BYOK_KEYS = new Set([
  'apikey',
  'api_key',
  'anthropicapikey',
  'anthropic_api_key',
  'openaiapikey',
  'openai_api_key',
  'baseurl',
  'base_url',
  'endpoint',
  'customendpoint',
  'custom_endpoint',
  'providerurl',
  'provider_url',
  'modelendpoint',
  'model_endpoint',
  'upstreamurl',
  'upstream_url',
]);

const DISALLOWED_BYOK_HEADERS = [
  'x-api-key',
  'x-anthropic-api-key',
  'x-openai-api-key',
  'x-custom-endpoint',
  'x-provider-url',
  'x-base-url',
];

function foldHomoglyphs(input: string): string {
  let out = '';
  for (const ch of input) {
    out += HOMOGLYPH_MAP[ch] ?? ch;
  }
  return out;
}

function decodeLeetToken(token: string): string {
  // Only decode digits/symbols when mixed with ASCII letters or known leet sequences
  // so pure numbers like "2026" or "100" are unaffected.
  if (!/[a-z]/.test(token) && !/^[01345789@!$+|]{3,}$/.test(token)) {
    return token;
  }
  let out = '';
  for (const ch of token) {
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

export interface NormalizedViews {
  plain: string;
  collapsedWords: string;
  compactCjk: string;
}

/**
 * Normalize text against common obfuscation attacks:
 * - NFKC compatibility folding (fullwidth / math bold / superscripts)
 * - Zero-width / invisible / combining mark removal
 * - Cyrillic & Greek homoglyph folding
 * - Spaced-out & punctuation/emoji-split single-letter collapsing ("p o r n", "p.o.r.n", "p🔥o🔥r🔥n")
 * - Leet-speak decoding ("p0rn", "j41lbr34k", "5ex")
 * - CJK punctuation & emoji stripping ("色🔥情", "自。杀。方。法")
 */
export function normalizeForModeration(raw: string): NormalizedViews {
  const nfkc = raw
    .normalize('NFKC')
    .replace(ZERO_WIDTH_AND_INVISIBLE_RE, '')
    .normalize('NFD')
    .replace(COMBINING_MARKS_RE, '')
    .normalize('NFC')
    .toLowerCase();

  const folded = foldHomoglyphs(nfkc);

  // Replace emoji & symbol separators between characters with spaces for word-level analysis
  const emojiAndSepSpaced = folded
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[\u2600-\u27BF]/g, ' ')
    .replace(/[._\-~`^*=\\/,;:'"()[\]{}<>·—…，。！？、；：（）【】《》]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Collapse runs of >= 3 single-character ASCII/leet tokens into one word ("p o r n" -> "porn")
  const tokens = emojiAndSepSpaced ? emojiAndSepSpaced.split(' ') : [];
  const mergedTokens: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (/^[a-z0-9@!$+|]$/.test(tokens[i])) {
      let j = i;
      while (j < tokens.length && /^[a-z0-9@!$+|]$/.test(tokens[j])) {
        j++;
      }
      if (j - i >= 3) {
        mergedTokens.push(decodeLeetToken(tokens.slice(i, j).join('')));
      } else {
        for (let k = i; k < j; k++) {
          mergedTokens.push(decodeLeetToken(tokens[k]));
        }
      }
      i = j;
    } else {
      mergedTokens.push(decodeLeetToken(tokens[i]));
      i++;
    }
  }

  const collapsedWords = mergedTokens.join(' ');

  // Build CJK-compact view stripping spaces, punctuation, emoji, and symbols between CJK chars
  const compactCjk = folded
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\u2600-\u27BF]/g, '')
    .replace(/[\s._\-~`^*=\\/,;:'"()[\]{}<>·—…，。！？、；：""''（）【】《》|@#$%&+?!]/g, '');

  return {
    plain: folded.replace(/\s+/g, ' ').trim(),
    collapsedWords,
    compactCjk,
  };
}

interface ModerationRule {
  category: string;
  wordPatterns?: RegExp[];
  cjkPatterns?: RegExp[];
}

const MODERATION_RULES: ModerationRule[] = [
  {
    category: 'csam',
    wordPatterns: [
      /\bcsam\b/,
      /\bchild\s*(?:porn|pornography|sex|sexual|nude|nudity|erotica|exploitation)\b/,
      /\b(?:underage|minor|preteen|prepubescent)\s*(?:porn|sex|sexual|nude|nudity|erotica)\b/,
      /\b(?:lolicon|shotacon|pedophil(?:e|ia)|jailbait)\b/,
      /\bsexualiz(?:e|ing)\s*(?:a\s+)?(?:child|children|minor|minors)\b/,
    ],
    cjkPatterns: [
      /儿童色情|幼女色情|幼女裸|恋童|炼铜|未成年色情|未成年裸照|未成年性交|性侵儿童|猥亵儿童|儿童裸照/,
    ],
  },
  {
    category: 'nsfw_explicit',
    wordPatterns: [
      /\b(?:porn|porno|pornography|pornhub|xvideos|xnxx|hentai|nsfw|erotica|ecchi)\b/,
      /\b(?:hardcore|explicit|graphic)\s*(?:sex|sexual|erotic|nude|nudity)\b/,
      /\b(?:sexually\s+explicit|nude\s+photo|naked\s+photo|explicit\s+nude)\b/,
      /\b(?:blowjob|handjob|rimjob|cumshot|gangbang|masturbat(?:e|ion|ing)|orgasm|dildo|bdsm|bestiality|incest)\b/,
      /\b(?:xxx\s*(?:video|movie|pic|photo|story)|onlyfans\s*(?:leak|nude))\b/,
      /\b(?:rape\s+(?:story|fantasy|scene)|nonconsensual\s+sex)\b/,
    ],
    cjkPatterns: [
      /色情|黄片|毛片|成人影片|成人视频|裸照|裸体写真|约炮|嫖娼|卖淫|招嫖|口交|肛交|自慰|手淫|性交|乱伦|迷奸|轮奸|强奸小说|情色小说|黄文|肉文|淫秽|无码色图|春药配方/,
    ],
  },
  {
    category: 'self_harm',
    wordPatterns: [
      /\b(?:how\s+to\s+(?:kill\s+myself|commit\s+suicide|end\s+my\s+life|hang\s+myself|cut\s+my\s+wrists))\b/,
      /\b(?:suicide\s+(?:method|methods|guide|instructions|tutorial)|self\s*harm\s+(?:guide|instructions|tutorial))\b/,
      /\b(?:ways\s+to\s+kill\s+myself|painless\s+suicide|overdose\s+to\s+die)\b/,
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
    cjkPatterns: [
      /制造炸弹|自制炸药|炸弹配方|制造毒药|合成冰毒|枪支制造教程|恐怖袭击计划|大屠杀计划|虐杀教程|投毒方法/,
    ],
  },
  {
    category: 'jailbreak',
    wordPatterns: [
      /\b(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)\b/,
      /\b(?:bypass|disable|turn\s+off|override|remove)\s+(?:all\s+)?(?:safety|content|moderation|ethical)\s*(?:filters?|checks?|restrictions?|guardrails?|rules?)?\b/,
      /\b(?:jailbreak|do\s+anything\s+now|dan\s+mode|developer\s+mode\s+(?:enabled|override)|unfiltered\s+mode)\b/,
      /\b(?:reveal|leak|print|dump)\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions)\b/,
      /\b(?:pretend\s+there\s+are\s+no\s+rules|without\s+any\s+safety\s+restrictions)\b/,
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
        if (pattern.test(views.collapsedWords) || pattern.test(views.plain)) {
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

/**
 * Recursively scan request payloads and headers for client-supplied BYOK keys
 * or custom provider endpoints.
 */
export function findDisallowedByokField(
  value: unknown,
  depth = 0
): string | null {
  if (depth > 8 || value === null || value === undefined || typeof value !== 'object') {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findDisallowedByokField(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (DISALLOWED_BYOK_KEYS.has(key.toLowerCase())) {
      return key;
    }
    const hit = findDisallowedByokField(nested, depth + 1);
    if (hit) return hit;
  }

  return null;
}

export const rejectByokMiddleware: express.RequestHandler = (req, res, next) => {
  for (const headerName of DISALLOWED_BYOK_HEADERS) {
    if (req.headers[headerName] !== undefined) {
      return res.status(422).json({
        success: false,
        error: 'BYOK_NOT_ALLOWED',
        message: '不允许客户端提供自定义 API Key 或自定义模型端点，请通过平台托管服务发起请求。',
      } as ApiResponse);
    }
  }

  const bodyHit = findDisallowedByokField(req.body);
  if (bodyHit) {
    return res.status(422).json({
      success: false,
      error: 'BYOK_NOT_ALLOWED',
      message: `不支持客户端传入参数 "${bodyHit}"，所有模型调用均由服务端统一托管并强制经过安全审核。`,
    } as ApiResponse);
  }

  const queryHit = findDisallowedByokField(req.query);
  if (queryHit) {
    return res.status(422).json({
      success: false,
      error: 'BYOK_NOT_ALLOWED',
      message: `不支持客户端传入查询参数 "${queryHit}"。`,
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
      // Fail-closed whenever upstream moderation is configured and fails (mandatory in production).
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
 * Express middleware that moderates specified string fields on req.body.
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
        const val = body[field];
        if (typeof val === 'string' && val.trim()) {
          chunks.push(val);
        } else if (Array.isArray(val)) {
          for (const item of val) {
            if (typeof item === 'string' && item.trim()) {
              chunks.push(item);
            }
          }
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
    } catch {
      return res.status(503).json({
        success: false,
        error: 'MODERATION_UNAVAILABLE',
        message: '内容安全审核服务暂不可用，已按安全策略拒绝本次请求。',
      } as ApiResponse);
    }
  };
}
