import express from 'express';
import type { ApiResponse } from '../types/index.js';
import { authMiddleware } from '../middleware/auth.js';
import { userRepository } from '../data/userRepository.js';

const router = express.Router();

export const CANONICAL_CHECKOUT_BASE = 'https://zturnsgo.com/pricing?pack=ai-writing-assistant';
export const PUBLIC_SUPPORT_EMAIL = 'tony@zturnsgo.com';

export interface BillingPlan {
  id: 'free' | 'pro' | 'team';
  name: string;
  description: string;
  currency: 'USD';
  monthly_price: number;
  yearly_price: number;
  delivery_type: 'pure_digital_software';
  features: string[];
}

export const BILLING_PLANS: BillingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    description: '个人轻量写作体验，零门槛开始',
    currency: 'USD',
    monthly_price: 0,
    yearly_price: 0,
    delivery_type: 'pure_digital_software',
    features: [
      '每日 10 次服务端安全 AI 内容生成',
      '内置 6 套高频写作模板',
      '历史记录保存与关键词搜索',
      'Markdown / TXT / 可打印 HTML 导出',
      '浏览器本地草稿自动保护',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    description: '面向高频创作者与专业写作者的完整软件方案',
    currency: 'USD',
    monthly_price: 19,
    yearly_price: 190,
    delivery_type: 'pure_digital_software',
    features: [
      '无限制 AI 内容生成配额',
      '创建与编辑个人自定义模板',
      '全套导出能力（MD / TXT / HTML / Print-to-PDF / CSV / JSON）',
      '不限时历史记录归档与收藏管理',
      '个人写作统计与使用趋势仪表板',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    description: '面向小团队的多席位纯数字协作写作套件',
    currency: 'USD',
    monthly_price: 49,
    yearly_price: 490,
    delivery_type: 'pure_digital_software',
    features: [
      '包含 Pro 全部软件功能',
      '最多 5 个团队席位统一配额管理',
      '团队共享模板库与统一风格参数',
      '批量历史记录检索、筛选与导出',
      '团队级用量报表与成员权限隔离',
    ],
  },
];

function isLiveBillingConfigured(): boolean {
  const key = process.env.WAFFO_API_KEY?.trim();
  return Boolean(key && key.length >= 12);
}

function buildCheckoutUrl(plan: 'pro' | 'team', cycle: 'monthly' | 'yearly'): string {
  const base = process.env.WAFFO_CHECKOUT_URL?.trim() || CANONICAL_CHECKOUT_BASE;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}plan=${encodeURIComponent(plan)}&cycle=${encodeURIComponent(cycle)}`;
}

/**
 * 获取纯数字订阅方案目录
 * GET /api/billing/plans
 */
router.get('/plans', (_req: express.Request, res: express.Response) => {
  res.json({
    success: true,
    data: {
      provider: 'waffo',
      delivery_type: 'pure_digital_software',
      live_checkout_enabled: isLiveBillingConfigured(),
      checkout_base_url: CANONICAL_CHECKOUT_BASE,
      support_email: PUBLIC_SUPPORT_EMAIL,
      plans: BILLING_PLANS,
    },
    message: '订阅方案获取成功',
  } as ApiResponse);
});

/**
 * 获取当前用户账单状态
 * GET /api/billing/status
 */
router.get('/status', authMiddleware, (req: express.Request, res: express.Response) => {
  const user = userRepository.findById(req.user!.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: '用户未找到',
    } as ApiResponse);
  }

  res.json({
    success: true,
    data: {
      plan: user.plan,
      live_checkout_enabled: isLiveBillingConfigured(),
      checkout_base_url: CANONICAL_CHECKOUT_BASE,
      support_email: PUBLIC_SUPPORT_EMAIL,
      usage_count: user.usage_count,
    },
    message: '账单状态获取成功',
  } as ApiResponse);
});

/**
 * 创建纯数字软件结账会话（未配置实时支付密钥时 fail-closed 返回 503 + 官方结账/候补指引）
 * POST /api/billing/checkout
 */
router.post('/checkout', (req: express.Request, res: express.Response) => {
  const { plan, billing_cycle = 'monthly' } = (req.body ?? {}) as {
    plan?: unknown;
    billing_cycle?: unknown;
  };

  if (plan !== 'pro' && plan !== 'team') {
    return res.status(400).json({
      success: false,
      error: 'INVALID_PLAN',
      message: '请选择有效的付费方案（pro 或 team）',
    } as ApiResponse);
  }

  if (billing_cycle !== 'monthly' && billing_cycle !== 'yearly') {
    return res.status(400).json({
      success: false,
      error: 'INVALID_BILLING_CYCLE',
      message: '请选择有效的计费周期（monthly 或 yearly）',
    } as ApiResponse);
  }

  const checkoutUrl = buildCheckoutUrl(plan, billing_cycle);

  if (!isLiveBillingConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'BILLING_NOT_CONFIGURED',
      message: '实时结账网关尚未启用，请前往官方订阅页查看可用状态或联系支持邮箱。',
      data: {
        status: 'waitlist',
        plan,
        billing_cycle,
        checkout_url: checkoutUrl,
        support_email: PUBLIC_SUPPORT_EMAIL,
      },
    } as ApiResponse);
  }

  const selectedPlan = BILLING_PLANS.find((p) => p.id === plan)!;
  const amountUsd =
    billing_cycle === 'yearly' ? selectedPlan.yearly_price : selectedPlan.monthly_price;

  return res.json({
    success: true,
    data: {
      status: 'checkout_ready',
      provider: 'waffo',
      delivery_type: 'pure_digital_software',
      plan,
      billing_cycle,
      amount_usd: amountUsd,
      currency: 'USD',
      checkout_url: checkoutUrl,
    },
    message: '结账链接已生成',
  } as ApiResponse);
});

export { router as billingRoutes };
