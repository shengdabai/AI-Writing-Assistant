import express from 'express';
import bcrypt from 'bcrypt';
import net from 'node:net';
import {
  User,
  ApiResponse,
  UserUsageStats,
  Achievement,
  ContentType,
} from '../types/index.js';
import { authMiddleware } from '../middleware/auth.js';
import { userRepository } from '../data/userRepository.js';
import { contentStore } from '../data/contentStore.js';

const router = express.Router();

export interface UserSettings {
  language: 'zh' | 'en';
  theme: 'light' | 'dark';
  notifications: {
    email: boolean;
    push: boolean;
    marketing: boolean;
  };
  privacy: {
    profile_public: boolean;
    usage_stats_public: boolean;
  };
  preferences: {
    default_content_type: ContentType;
    default_length: 'short' | 'medium' | 'long';
    default_tone: 'formal' | 'casual' | 'professional' | 'friendly';
    auto_save: boolean;
  };
}

const DEFAULT_SETTINGS: UserSettings = {
  language: 'zh',
  theme: 'light',
  notifications: {
    email: true,
    push: false,
    marketing: false,
  },
  privacy: {
    profile_public: false,
    usage_stats_public: false,
  },
  preferences: {
    default_content_type: 'article',
    default_length: 'medium',
    default_tone: 'professional',
    auto_save: true,
  },
};

const userSettingsStore = new Map<string, UserSettings>();

function cloneDefaultSettings(): UserSettings {
  return {
    language: DEFAULT_SETTINGS.language,
    theme: DEFAULT_SETTINGS.theme,
    notifications: { ...DEFAULT_SETTINGS.notifications },
    privacy: { ...DEFAULT_SETTINGS.privacy },
    preferences: { ...DEFAULT_SETTINGS.preferences },
  };
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function expandIpv6Words(ip: string): number[] | null {
  const normalized = ip.toLowerCase();
  // Convert optional embedded trailing IPv4 (e.g. ::ffff:127.0.0.1 or 64:ff9b::127.0.0.1) to 2 hex groups
  let working = normalized;
  const lastColon = working.lastIndexOf(':');
  if (lastColon !== -1 && working.slice(lastColon + 1).includes('.')) {
    const ipv4Part = working.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split('.').map(Number);
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    working = `${working.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = working.split('::');
  if (halves.length > 2) return null;

  const parseGroups = (segment: string): number[] | null => {
    if (!segment) return [];
    const parts = segment.split(':');
    const out: number[] = [];
    for (const part of parts) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      out.push(parseInt(part, 16));
    }
    return out;
  };

  const left = parseGroups(halves[0]);
  if (!left) return null;

  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = parseGroups(halves[1]);
  if (!right) return null;

  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const words = expandIpv6Words(ip);
  if (!words) return true; // Fail closed on unparseable IPv6

  const [w0, w1, w2, w3, w4, w5, w6, w7] = words;

  // Unspecified ::/128 or Loopback ::1/128
  if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0 && w5 === 0 && w6 === 0 && w7 <= 1) {
    return true;
  }

  // IPv4-mapped ::ffff:0:0/96 or IPv4-compatible ::/96
  if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0 && (w5 === 0xffff || w5 === 0)) {
    const ipv4 = `${(w6 >> 8) & 0xff}.${w6 & 0xff}.${(w7 >> 8) & 0xff}.${w7 & 0xff}`;
    return isPrivateOrReservedIpv4(ipv4);
  }

  // RFC 2765 IPv4-Translated ::ffff:0:0:0/96 (IANA non-globally-reachable)
  if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0xffff && w5 === 0) {
    return true;
  }

  // IPv4-translated 64:ff9b::/96 (NAT64 well-known) and 64:ff9b:1::/48 (NAT64 local-use)
  if (w0 === 0x0064 && w1 === 0xff9b) {
    if (w2 === 0x0001) return true;
    if (w2 === 0 && w3 === 0 && w4 === 0 && w5 === 0) return true;
  }

  // Discard-Only 100::/64
  if (w0 === 0x0100 && w1 === 0 && w2 === 0 && w3 === 0) return true;

  // 6to4 2002::/16 (embeds IPv4 address in bits 16..47 — SSRF vector)
  if (w0 === 0x2002) return true;

  // IETF Protocol Assignments 2001::/23 (includes Teredo 2001:0000::/32 & Benchmarking 2001:2::/48)
  if (w0 === 0x2001 && (w1 & 0xfe00) === 0x0000) return true;

  // Documentation 2001:db8::/32
  if (w0 === 0x2001 && w1 === 0x0db8) return true;

  // Unique Local fc00::/7
  if ((w0 & 0xfe00) === 0xfc00) return true;

  // Link-Local fe80::/10 & deprecated Site-Local fec0::/10
  if ((w0 & 0xffc0) === 0xfe80 || (w0 & 0xffc0) === 0xfec0) return true;

  // Multicast ff00::/8
  if ((w0 & 0xff00) === 0xff00) return true;

  return false;
}

/**
 * Strictly validate that an avatar URL is a public HTTPS URL (prevents XSS & SSRF).
 */
export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.startsWith('[') && rawHost.endsWith(']')
    ? rawHost.slice(1, -1)
    : rawHost;

  if (!host) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa')
  ) {
    return false;
  }

  // Reject integer / octal / hex single-label IP representations
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(host)) {
    return false;
  }

  const ipType = net.isIP(host);
  if (ipType === 4) {
    return !isPrivateOrReservedIpv4(host);
  }
  if (ipType === 6) {
    return !isPrivateOrReservedIpv6(host);
  }

  // Must be a public FQDN with at least one dot and valid TLD characters
  if (!host.includes('.') || host.startsWith('.') || host.endsWith('.')) {
    return false;
  }

  return true;
}

// 成就定义
const achievements: Achievement[] = [
  {
    id: '1',
    name: '初次尝试',
    description: '完成第一次内容生成',
    icon: 'Trophy',
    condition: 'first_generation',
    reward_points: 10,
  },
  {
    id: '2',
    name: '勤奋写手',
    description: '累计生成100篇内容',
    icon: 'Award',
    condition: 'generation_count_100',
    reward_points: 100,
  },
  {
    id: '3',
    name: '多样创作',
    description: '使用所有内容类型',
    icon: 'Star',
    condition: 'all_content_types',
    reward_points: 50,
  },
  {
    id: '4',
    name: '模板达人',
    description: '创建10个自定义模板',
    icon: 'BookOpen',
    condition: 'template_count_10',
    reward_points: 75,
  },
  {
    id: '5',
    name: '连续创作',
    description: '连续7天使用应用',
    icon: 'Calendar',
    condition: 'daily_streak_7',
    reward_points: 30,
  },
];

const userAchievements: Record<string, string[]> = {
  user1: ['1', '2', '3', '5'],
  user2: ['1'],
};

/**
 * 获取用户个人信息
 * GET /api/user/profile
 */
router.get('/profile', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const user = userRepository.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户未找到',
      } as ApiResponse);
    }

    const { password_hash, ...userProfile } = user;

    res.json({
      success: true,
      data: userProfile,
      message: '用户信息获取成功',
    } as ApiResponse<Omit<User, 'password_hash'>>);
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '获取用户信息失败',
    } as ApiResponse);
  }
});

/**
 * 更新用户个人信息
 * PUT /api/user/profile
 */
router.put('/profile', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const { name, full_name, avatar_url } = (req.body ?? {}) as {
      name?: unknown;
      full_name?: unknown;
      avatar_url?: unknown;
    };
    const displayName = name ?? full_name;

    if (
      displayName !== undefined &&
      (typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 80)
    ) {
      return res.status(400).json({
        success: false,
        message: '无效的个人信息',
      } as ApiResponse);
    }

    if (avatar_url !== undefined) {
      if (typeof avatar_url !== 'string') {
        return res.status(400).json({
          success: false,
          message: '无效的头像链接',
        } as ApiResponse);
      }
      if (avatar_url.trim() !== '' && !isSafePublicHttpsUrl(avatar_url)) {
        return res.status(400).json({
          success: false,
          error: 'INVALID_AVATAR_URL',
          message: '头像链接仅支持公开的 HTTPS 地址，禁止使用非 HTTPS、脚本协议或内网地址',
        } as ApiResponse);
      }
    }

    const user = userRepository.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户未找到',
      } as ApiResponse);
    }

    if (typeof displayName === 'string') {
      user.name = displayName.trim();
    }
    if (typeof avatar_url === 'string') {
      user.avatar_url = avatar_url.trim() ? avatar_url.trim() : undefined;
    }
    user.updated_at = new Date().toISOString();

    const { password_hash, ...userProfile } = user;

    res.json({
      success: true,
      data: userProfile,
      message: '用户信息更新成功',
    } as ApiResponse<Omit<User, 'password_hash'>>);
  } catch (error) {
    console.error('更新用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '更新用户信息失败',
    } as ApiResponse);
  }
});

/**
 * 修改密码
 * PUT /api/user/password
 */
router.put('/password', authMiddleware, async (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const { current_password, new_password } = req.body ?? {};

    if (
      typeof current_password !== 'string' ||
      typeof new_password !== 'string' ||
      !current_password ||
      !new_password
    ) {
      return res.status(400).json({
        success: false,
        message: '请提供当前密码和新密码',
      } as ApiResponse);
    }

    if (
      new_password.length < 6 ||
      Buffer.byteLength(new_password, 'utf8') > 72 ||
      Buffer.byteLength(current_password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: '新密码长度至少为6位，密码UTF-8编码不能超过72字节',
      } as ApiResponse);
    }

    const user = userRepository.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户未找到',
      } as ApiResponse);
    }

    const isCurrentPasswordValid = await bcrypt.compare(current_password, user.password_hash);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: '当前密码不正确',
      } as ApiResponse);
    }

    const newPasswordHash = await bcrypt.hash(new_password, 10);
    user.password_hash = newPasswordHash;
    user.updated_at = new Date().toISOString();

    res.json({
      success: true,
      message: '密码修改成功',
    } as ApiResponse);
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json({
      success: false,
      message: '修改密码失败',
    } as ApiResponse);
  }
});

/**
 * 获取用户使用统计（基于统一 contentStore 与 user.usage_count）
 * GET /api/user/stats
 */
router.get('/stats', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const user = userRepository.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户未找到',
      } as ApiResponse);
    }

    const liveRecords = contentStore.listLiveByUser(userId);
    const totalGenerations = Math.max(user.usage_count, liveRecords.length);
    const totalWords = liveRecords.reduce((sum, r) => sum + r.word_count, 0);
    const totalTemplatesUsed = liveRecords.filter((r) => Boolean(r.template_id)).length;

    const distribution: Record<ContentType, number> = {
      article: 0,
      email: 0,
      social: 0,
      report: 0,
    };
    for (const rec of liveRecords) {
      distribution[rec.content_type] = (distribution[rec.content_type] || 0) + 1;
    }

    const favoriteContentType =
      liveRecords.length === 0
        ? 'article'
        : ((Object.entries(distribution).reduce((a, b) =>
            a[1] >= b[1] ? a : b
          )[0] || 'article') as ContentType);

    const dailyUsage: Array<{ date: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      const count = liveRecords.filter((r) => r.created_at.split('T')[0] === key).length;
      dailyUsage.push({ date: key, count });
    }

    const monthlyMap = new Map<string, number>();
    for (let i = 2; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(monthKey, 0);
    }
    for (const rec of liveRecords) {
      const m = rec.created_at.slice(0, 7);
      if (monthlyMap.has(m)) {
        monthlyMap.set(m, (monthlyMap.get(m) ?? 0) + 1);
      }
    }

    const stats: UserUsageStats = {
      total_generations: totalGenerations,
      total_words: totalWords,
      total_templates_used: totalTemplatesUsed,
      total_templates_created: 0,
      favorite_content_type: favoriteContentType,
      average_content_length:
        totalGenerations > 0 ? Math.round(totalWords / totalGenerations) : 0,
      daily_usage: dailyUsage,
      content_type_distribution: distribution,
      monthly_usage: [...monthlyMap.entries()].map(([month, count]) => ({ month, count })),
    };

    res.json({
      success: true,
      data: stats,
      message: '使用统计获取成功',
    } as ApiResponse<UserUsageStats>);
  } catch (error) {
    console.error('获取使用统计错误:', error);
    res.status(500).json({
      success: false,
      message: '获取使用统计失败',
    } as ApiResponse);
  }
});

/**
 * 获取用户成就
 * GET /api/user/achievements
 */
router.get('/achievements', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const liveRecords = contentStore.listLiveByUser(userId);
    const dynamicEarned = new Set<string>(userAchievements[userId] || []);
    if (liveRecords.length >= 1) dynamicEarned.add('1');
    if (liveRecords.length >= 100) dynamicEarned.add('2');
    const usedTypes = new Set(liveRecords.map((r) => r.content_type));
    if (usedTypes.size >= 4) dynamicEarned.add('3');

    const earnedAchievements = achievements
      .filter((achievement) => dynamicEarned.has(achievement.id))
      .map((achievement) => ({
        ...achievement,
        earned: true,
        earned_at: new Date().toISOString(),
      }));

    const availableAchievements = achievements
      .filter((achievement) => !dynamicEarned.has(achievement.id))
      .map((achievement) => ({
        ...achievement,
        earned: false,
        earned_at: null,
      }));

    const allAchievements = [...earnedAchievements, ...availableAchievements];
    const totalPoints = earnedAchievements.reduce(
      (sum, achievement) => sum + achievement.reward_points,
      0
    );

    res.json({
      success: true,
      data: {
        achievements: allAchievements,
        total_points: totalPoints,
        earned_count: earnedAchievements.length,
        total_count: achievements.length,
      },
      message: '成就信息获取成功',
    } as ApiResponse);
  } catch (error) {
    console.error('获取成就信息错误:', error);
    res.status(500).json({
      success: false,
      message: '获取成就信息失败',
    } as ApiResponse);
  }
});

/**
 * 获取用户订阅信息
 * GET /api/user/subscription
 */
router.get('/subscription', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const user = userRepository.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户未找到',
      } as ApiResponse);
    }

    const usageLimit = user.plan === 'premium' ? null : 10;
    const subscriptionInfo = {
      plan: user.plan,
      expires_at: null,
      usage_limit: usageLimit,
      usage_count: user.usage_count,
      usage_remaining: usageLimit === null ? null : Math.max(0, usageLimit - user.usage_count),
      usage_percentage: usageLimit === null ? 0 : Math.round((user.usage_count / usageLimit) * 100),
      is_active: user.plan === 'premium',
      days_remaining: null,
    };

    res.json({
      success: true,
      data: subscriptionInfo,
      message: '订阅信息获取成功',
    } as ApiResponse);
  } catch (error) {
    console.error('获取订阅信息错误:', error);
    res.status(500).json({
      success: false,
      message: '获取订阅信息失败',
    } as ApiResponse);
  }
});

/**
 * 更新用户订阅（禁止客户端自升级）
 * PUT /api/user/subscription
 */
router.put('/subscription', authMiddleware, (_req: express.Request, res: express.Response) => {
  res.status(403).json({
    success: false,
    message: '订阅只能由已验证的服务端支付流程更新；请通过官方结账流程完成升级。',
  });
});

/**
 * 删除用户账户
 * DELETE /api/user/account
 */
router.delete('/account', authMiddleware, async (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const { password } = req.body ?? {};

    if (typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({
        success: false,
        message: '请提供密码以确认删除操作',
      } as ApiResponse);
    }

    const user = userRepository.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户未找到',
      } as ApiResponse);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: '密码不正确',
      } as ApiResponse);
    }

    userRepository.delete(userId);
    contentStore.deleteAllForUser(userId);
    userSettingsStore.delete(userId);
    delete userAchievements[userId];

    res.json({
      success: true,
      message: '账户删除成功',
    } as ApiResponse);
  } catch (error) {
    console.error('删除账户错误:', error);
    res.status(500).json({
      success: false,
      message: '删除账户失败',
    } as ApiResponse);
  }
});

/**
 * 获取用户设置
 * GET /api/user/settings
 */
router.get('/settings', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const settings = userSettingsStore.get(userId) ?? cloneDefaultSettings();

    res.json({
      success: true,
      data: settings,
      message: '用户设置获取成功',
    } as ApiResponse<UserSettings>);
  } catch (error) {
    console.error('获取用户设置错误:', error);
    res.status(500).json({
      success: false,
      message: '获取用户设置失败',
    } as ApiResponse);
  }
});

/**
 * 验证并持久化用户设置
 * PUT /api/user/settings
 */
router.put('/settings', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: '无效的设置数据格式',
      } as ApiResponse);
    }

    const current = userSettingsStore.get(userId) ?? cloneDefaultSettings();
    const next: UserSettings = {
      language: current.language,
      theme: current.theme,
      notifications: { ...current.notifications },
      privacy: { ...current.privacy },
      preferences: { ...current.preferences },
    };

    const raw = body as Record<string, unknown>;

    if (raw.language !== undefined) {
      if (raw.language !== 'zh' && raw.language !== 'en') {
        return res.status(400).json({ success: false, message: '无效的语言设置' } as ApiResponse);
      }
      next.language = raw.language;
    }

    if (raw.theme !== undefined) {
      if (raw.theme !== 'light' && raw.theme !== 'dark') {
        return res.status(400).json({ success: false, message: '无效的主题设置' } as ApiResponse);
      }
      next.theme = raw.theme;
    }

    if (raw.notifications !== undefined) {
      if (!raw.notifications || typeof raw.notifications !== 'object' || Array.isArray(raw.notifications)) {
        return res.status(400).json({ success: false, message: '无效的通知设置' } as ApiResponse);
      }
      const n = raw.notifications as Record<string, unknown>;
      for (const key of ['email', 'push', 'marketing'] as const) {
        if (n[key] !== undefined) {
          if (typeof n[key] !== 'boolean') {
            return res.status(400).json({ success: false, message: `无效的通知选项: ${key}` } as ApiResponse);
          }
          next.notifications[key] = n[key] as boolean;
        }
      }
    }

    if (raw.privacy !== undefined) {
      if (!raw.privacy || typeof raw.privacy !== 'object' || Array.isArray(raw.privacy)) {
        return res.status(400).json({ success: false, message: '无效的隐私设置' } as ApiResponse);
      }
      const p = raw.privacy as Record<string, unknown>;
      for (const key of ['profile_public', 'usage_stats_public'] as const) {
        if (p[key] !== undefined) {
          if (typeof p[key] !== 'boolean') {
            return res.status(400).json({ success: false, message: `无效的隐私选项: ${key}` } as ApiResponse);
          }
          next.privacy[key] = p[key] as boolean;
        }
      }
    }

    if (raw.preferences !== undefined) {
      if (!raw.preferences || typeof raw.preferences !== 'object' || Array.isArray(raw.preferences)) {
        return res.status(400).json({ success: false, message: '无效的偏好设置' } as ApiResponse);
      }
      const pref = raw.preferences as Record<string, unknown>;
      if (pref.default_content_type !== undefined) {
        if (!['article', 'report', 'email', 'social'].includes(String(pref.default_content_type))) {
          return res.status(400).json({ success: false, message: '无效的默认内容类型' } as ApiResponse);
        }
        next.preferences.default_content_type = pref.default_content_type as ContentType;
      }
      if (pref.default_length !== undefined) {
        if (!['short', 'medium', 'long'].includes(String(pref.default_length))) {
          return res.status(400).json({ success: false, message: '无效的默认长度设置' } as ApiResponse);
        }
        next.preferences.default_length = pref.default_length as UserSettings['preferences']['default_length'];
      }
      if (pref.default_tone !== undefined) {
        if (!['formal', 'casual', 'professional', 'friendly'].includes(String(pref.default_tone))) {
          return res.status(400).json({ success: false, message: '无效的默认语调设置' } as ApiResponse);
        }
        next.preferences.default_tone = pref.default_tone as UserSettings['preferences']['default_tone'];
      }
      if (pref.auto_save !== undefined) {
        if (typeof pref.auto_save !== 'boolean') {
          return res.status(400).json({ success: false, message: '无效的自动保存设置' } as ApiResponse);
        }
        next.preferences.auto_save = pref.auto_save;
      }
    }

    userSettingsStore.set(userId, next);

    res.json({
      success: true,
      data: next,
      message: '用户设置更新成功',
    } as ApiResponse<UserSettings>);
  } catch (error) {
    console.error('更新用户设置错误:', error);
    res.status(500).json({
      success: false,
      message: '更新用户设置失败',
    } as ApiResponse);
  }
});

export { router as userRoutes };
