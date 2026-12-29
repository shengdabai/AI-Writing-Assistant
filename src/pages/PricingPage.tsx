import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Edit3,
  Check,
  X,
  Star,
  ArrowRight,
  Shield,
  Users,
  Layers,
  ExternalLink,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { apiClient, ApiClientError } from '../lib/api';

const CANONICAL_CHECKOUT_URL = 'https://zturnsgo.com/pricing?pack=ai-writing-assistant';

interface CheckoutDialogState {
  planName: string;
  priceLabel: string;
  checkoutUrl: string;
  statusMessage: string;
}

/**
 * 唯一官方定价页面（Waffo 纯数字软件定价规范）
 * Free $0/mo · Pro $19/mo ($190/yr) · Team $49/mo ($490/yr)
 */
const PricingPage: React.FC = () => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutDialog, setCheckoutDialog] = useState<CheckoutDialogState | null>(null);

  const navigate = useNavigate();
  const { isAuthenticated } = useAppStore();

  const plans = [
    {
      id: 'free' as const,
      name: 'Free',
      subtitle: '免费版',
      description: '适合个人轻量写作与功能验证',
      price: { monthly: 0, yearly: 0 },
      popular: false,
      features: [
        { name: '每日 10 次服务端安全 AI 内容生成', included: true },
        { name: '内置 6 套公共高频写作模板', included: true },
        { name: '历史记录云端保存与关键词检索', included: true },
        { name: 'Markdown / TXT / 可打印 HTML 导出', included: true },
        { name: '本地草稿自动保存与断网保护', included: true },
        { name: '无限制生成配额', included: false },
        { name: '个人自定义模板创建与管理', included: false },
        { name: 'CSV / JSON 历史批量导出', included: false },
        { name: '多席位团队共享模板库', included: false },
      ],
      buttonText: '免费开始',
      buttonStyle: 'border border-gray-300 text-gray-800 hover:bg-gray-50',
    },
    {
      id: 'pro' as const,
      name: 'Pro',
      subtitle: '专业版',
      description: '适合高频创作者与独立开发者（纯数字软件）',
      price: { monthly: 19, yearly: 190 },
      popular: true,
      features: [
        { name: '无限制 AI 内容生成配额', included: true },
        { name: '全部公共模板 + 自定义模板创建/编辑', included: true },
        { name: '全套导出（MD / TXT / HTML / 打印 PDF）', included: true },
        { name: '历史记录 CSV / JSON 批量导出', included: true },
        { name: '历史记录收藏夹与全文筛选', included: true },
        { name: '个人写作数据统计仪表板', included: true },
        { name: '本地草稿与生成中断恢复', included: true },
        { name: '服务端输入+输出双重内容安全审核', included: true },
        { name: '多席位团队协作空间', included: false },
      ],
      buttonText: '升级 Pro',
      buttonStyle: 'bg-primary-600 text-white hover:bg-primary-700',
    },
    {
      id: 'team' as const,
      name: 'Team',
      subtitle: '团队版',
      description: '适合小团队多席位共享软件工作台（纯数字软件）',
      price: { monthly: 49, yearly: 490 },
      popular: false,
      features: [
        { name: '包含 Pro 全部纯数字软件能力', included: true },
        { name: '最多 5 个团队席位统一授权', included: true },
        { name: '团队共享模板库与默认语调规范', included: true },
        { name: '无限制 AI 内容生成与历史归档', included: true },
        { name: '批量历史导出与多格式文档生成', included: true },
        { name: '团队级用量统计与配额视图', included: true },
        { name: '角色权限隔离与账户安全审计', included: true },
        { name: '服务端输入+输出强制安全策略', included: true },
        { name: '零隐性收费，纯软件按期订阅', included: true },
      ],
      buttonText: '升级 Team',
      buttonStyle: 'border border-primary-600 text-primary-600 hover:bg-primary-50',
    },
  ];

  const faqs = [
    {
      question: '所有方案都属于纯数字软件订阅吗？',
      answer:
        '是的。Free、Pro 与 Team 三档方案均 100% 交付在线软件功能与使用配额，不包含人工咨询、人工代写或定制外包服务，明码标价、即开即用。',
    },
    {
      question: '年付套餐如何计费？',
      answer:
        'Pro 年付为 $190/年（比月付节省 $38），Team 年付为 $490/年（比月付节省 $98），相当于买 10 个月享 12 个月完整软件使用权。',
    },
    {
      question: '支持哪些导出格式？',
      answer:
        '工作台支持导出标准 UTF-8 Markdown (.md)、纯文本 (.txt)、经安全转义的可打印 HTML (.html) 以及浏览器一键打印为 PDF；历史记录支持 CSV 与 JSON 导出。',
    },
    {
      question: '如何取消订阅或联系账单支持？',
      answer:
        '您可随时在官方订阅管理页取消续费，当前计费周期内仍可正常使用。如需账单协助，请发邮件至 tony@zturnsgo.com。',
    },
  ];

  const handleSelectPlan = async (planId: 'free' | 'pro' | 'team') => {
    if (planId === 'free') {
      navigate(isAuthenticated ? '/workspace' : '/register');
      return;
    }

    const chosen = plans.find((p) => p.id === planId)!;
    const priceLabel =
      billingCycle === 'yearly'
        ? `$${chosen.price.yearly}/yr`
        : `$${chosen.price.monthly}/mo`;
    const fallbackUrl = `${CANONICAL_CHECKOUT_URL}&plan=${planId}&cycle=${billingCycle}`;

    setLoadingPlan(planId);
    try {
      const result = await apiClient.createCheckout(planId, billingCycle);
      setCheckoutDialog({
        planName: `${chosen.name}（${chosen.subtitle}）`,
        priceLabel,
        checkoutUrl: result.checkout_url || fallbackUrl,
        statusMessage: '结账链接已就绪，请点击下方按钮前往官方订阅结账页完成开通。',
      });
    } catch (err) {
      let checkoutUrl = fallbackUrl;
      let statusMessage =
        '当前实例未启用实时在线结账网关，您可以前往官方订阅页完成购买或通过邮箱联系开通。';
      if (err instanceof ApiClientError && err.data && typeof err.data === 'object') {
        const dataObj = err.data as { checkout_url?: string };
        if (dataObj.checkout_url) checkoutUrl = dataObj.checkout_url;
        statusMessage = err.message;
      }
      setCheckoutDialog({
        planName: `${chosen.name}（${chosen.subtitle}）`,
        priceLabel,
        checkoutUrl,
        statusMessage,
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 导航栏 */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 gap-2">
            <Link to="/" className="flex items-center space-x-2 min-w-0">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <Edit3 className="w-5 h-5 text-white" />
              </div>
              <span className="text-base sm:text-xl font-bold text-gray-900 truncate">
                AI写作助手
              </span>
            </Link>

            <div className="flex items-center space-x-2 sm:space-x-4 flex-shrink-0">
              {isAuthenticated ? (
                <Link
                  to="/workspace"
                  className="bg-primary-600 text-white px-3.5 py-2 rounded-lg text-sm hover:bg-primary-700 transition-colors whitespace-nowrap"
                >
                  进入工作台
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-gray-600 hover:text-gray-900 px-2.5 py-2 rounded-md text-sm transition-colors whitespace-nowrap"
                  >
                    登录
                  </Link>
                  <Link
                    to="/register"
                    className="bg-primary-600 text-white px-3.5 py-2 rounded-lg text-sm hover:bg-primary-700 transition-colors whitespace-nowrap"
                  >
                    免费注册
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* 页面头部 */}
      <div className="bg-white py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            简单透明的纯数字软件定价
          </h1>
          <p className="text-base sm:text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Free 免费体验、Pro 专业个人、Team 团队协作 — 100% 纯数字在线软件功能，无隐性费用
          </p>

          {/* 计费周期切换 */}
          <div className="flex items-center justify-center flex-wrap gap-3 mb-4">
            <span
              className={`text-sm ${
                billingCycle === 'monthly' ? 'text-gray-900 font-semibold' : 'text-gray-500'
              }`}
            >
              按月付费
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={billingCycle === 'yearly'}
              aria-label="切换按年付费"
              onClick={() =>
                setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')
              }
              className="relative inline-flex h-6 w-11 items-center rounded-full bg-primary-600 transition-colors focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  billingCycle === 'yearly' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span
              className={`text-sm ${
                billingCycle === 'yearly' ? 'text-gray-900 font-semibold' : 'text-gray-500'
              }`}
            >
              按年付费
            </span>
            <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
              年付立省 2 个月
            </span>
          </div>
        </div>
      </div>

      {/* 定价卡片 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 pt-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {plans.map((plan) => {
            const price = plan.price[billingCycle];
            const yearlySavings =
              plan.price.monthly > 0 ? plan.price.monthly * 12 - plan.price.yearly : 0;

            return (
              <div
                key={plan.id}
                className={`relative bg-white rounded-2xl shadow-sm border-2 flex flex-col justify-between ${
                  plan.popular ? 'border-primary-500 shadow-md' : 'border-gray-200'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 transform -translate-x-1/2">
                    <div className="bg-primary-600 text-white px-4 py-1 rounded-full text-xs font-medium flex items-center space-x-1 whitespace-nowrap">
                      <Star className="w-3.5 h-3.5" />
                      <span>最受欢迎</span>
                    </div>
                  </div>
                )}

                <div className="p-6 sm:p-8 flex flex-col flex-1">
                  <div className="text-center mb-6">
                    <h2 className="text-2xl font-bold text-gray-900">
                      {plan.name}{' '}
                      <span className="text-base font-normal text-gray-500">{plan.subtitle}</span>
                    </h2>
                    <p className="text-sm text-gray-600 mt-2 mb-4">{plan.description}</p>

                    <div className="mb-2">
                      <span className="text-4xl font-bold text-gray-900">${price}</span>
                      <span className="text-gray-500 ml-1 text-sm">
                        /{billingCycle === 'monthly' ? 'mo' : 'yr'}
                      </span>
                    </div>

                    {billingCycle === 'yearly' && yearlySavings > 0 && (
                      <div className="text-xs text-green-700 font-medium">
                        年付立省 ${yearlySavings}/年
                      </div>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-start space-x-3">
                        <div
                          className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${
                            feature.included ? 'bg-green-100' : 'bg-gray-100'
                          }`}
                        >
                          {feature.included ? (
                            <Check className="w-3 h-3 text-green-600" />
                          ) : (
                            <X className="w-3 h-3 text-gray-400" />
                          )}
                        </div>
                        <span
                          className={`text-sm ${
                            feature.included ? 'text-gray-900' : 'text-gray-400'
                          }`}
                        >
                          {feature.name}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    disabled={loadingPlan === plan.id}
                    onClick={() => handleSelectPlan(plan.id)}
                    className={`w-full py-3 px-4 rounded-lg font-medium transition-colors disabled:opacity-50 ${plan.buttonStyle}`}
                  >
                    {loadingPlan === plan.id ? '正在准备结账...' : plan.buttonText}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 功能对比表 */}
      <div className="bg-white py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">功能详细对比</h2>
            <p className="text-sm sm:text-base text-gray-600">
              三档纯数字软件方案能力一览
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3.5 px-4 font-semibold text-gray-900">软件功能</th>
                  <th className="text-center py-3.5 px-4 font-semibold text-gray-900">Free ($0)</th>
                  <th className="text-center py-3.5 px-4 font-semibold text-gray-900">Pro ($19/mo)</th>
                  <th className="text-center py-3.5 px-4 font-semibold text-gray-900">Team ($49/mo)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { name: 'AI 内容生成配额', free: '10次/天', pro: '无限', team: '无限' },
                  { name: '模板库能力', free: '6 套公共模板', pro: '全部 + 自定义模板', team: '全部 + 团队共享模板' },
                  { name: '文档导出格式', free: 'MD / TXT / HTML', pro: 'MD / TXT / HTML / PDF', team: '全格式 + 批量导出' },
                  { name: '历史记录归档', free: '支持', pro: '支持 + CSV/JSON', team: '团队归档 + CSV/JSON' },
                  { name: '团队席位', free: '1 人', pro: '1 人', team: '最多 5 人' },
                  { name: '服务端内容安全审核', free: '强制开启', pro: '强制开启', team: '强制开启' },
                ].map((row, index) => (
                  <tr key={index} className="border-b border-gray-100">
                    <td className="py-3.5 px-4 text-gray-900 font-medium">{row.name}</td>
                    <td className="py-3.5 px-4 text-center text-gray-600">{row.free}</td>
                    <td className="py-3.5 px-4 text-center text-gray-600">{row.pro}</td>
                    <td className="py-3.5 px-4 text-center text-gray-600">{row.team}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 纯数字软件特性 */}
      <div className="py-14 sm:py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div>
              <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="w-7 h-7 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">服务端安全防线</h3>
              <p className="text-sm text-gray-600">
                输入输出双重安全审核、严格 CORS 与速率限制，符合国际支付合规要求
              </p>
            </div>

            <div>
              <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">团队共享模板库</h3>
              <p className="text-sm text-gray-600">
                Team 方案支持最多 5 个席位复用统一风格模板与写作参数
              </p>
            </div>

            <div>
              <div className="w-14 h-14 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Layers className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">即开即用纯软件</h3>
              <p className="text-sm text-gray-600">
                全自助订阅与即时功能解锁，零人工咨询捆绑，随时管理周期
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 常见问题 */}
      <div className="py-14 sm:py-16 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">常见问题</h2>
            <p className="text-sm sm:text-base text-gray-600">关于订阅方案与软件功能的常见解答</p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div key={index} className="bg-gray-50 rounded-lg p-5">
                <h3 className="text-base font-semibold text-gray-900 mb-2">{faq.question}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA区域 */}
      <div className="py-14 sm:py-16 gradient-bg text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">立即体验 AI写作助手</h2>
          <p className="text-base sm:text-xl mb-8 text-blue-100">
            从 Free 免费版起步，随时按需升级至 Pro ($19/mo) 或 Team ($49/mo)
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/register"
              className="bg-white text-primary-600 px-8 py-3.5 rounded-lg font-semibold hover:bg-gray-50 transition-colors flex items-center justify-center space-x-2"
            >
              <span>免费开始使用</span>
              <ArrowRight className="w-5 h-5" />
            </Link>

            <a
              href={CANONICAL_CHECKOUT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="border-2 border-white text-white px-8 py-3.5 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>前往官方订阅页</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {/* 页脚 */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                  <Edit3 className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold">AI写作助手</span>
              </div>
              <p className="text-gray-400 mb-4 max-w-md text-sm">
                纯数字 AI 智能写作软件平台，提供结构化起草、模板管理、多格式导出与服务端内容安全保护。
              </p>
            </div>

            <div>
              <h3 className="font-semibold mb-4">产品</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    首页概览
                  </Link>
                </li>
                <li>
                  <Link to="/workspace" className="hover:text-white transition-colors">
                    写作工作台
                  </Link>
                </li>
                <li>
                  <Link to="/templates" className="hover:text-white transition-colors">
                    模板库
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-white transition-colors">
                    定价方案
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-4">政策与联系</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li>
                  <Link to="/legal/privacy" className="hover:text-white transition-colors">
                    隐私政策
                  </Link>
                </li>
                <li>
                  <Link to="/legal/terms" className="hover:text-white transition-colors">
                    服务条款
                  </Link>
                </li>
                <li>
                  <Link to="/legal/aup" className="hover:text-white transition-colors">
                    内容安全政策
                  </Link>
                </li>
                <li>
                  <a href="mailto:tony@zturnsgo.com" className="hover:text-white transition-colors">
                    tony@zturnsgo.com
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm text-gray-400">
            <p>&copy; 2026 AI写作助手. 保留所有权利.</p>
          </div>
        </div>
      </footer>

      {/* 结账 / 候补指引弹窗 */}
      {checkoutDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="订阅结账指引"
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">
                {checkoutDialog.planName} · {checkoutDialog.priceLabel}
              </h2>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setCheckoutDialog(null)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed mb-5">
              {checkoutDialog.statusMessage}
            </p>
            <div className="flex flex-col gap-2.5">
              <a
                href={checkoutDialog.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 bg-primary-600 text-white py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-primary-700"
              >
                <span>前往官方订阅结账页</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <a
                href={`mailto:tony@zturnsgo.com?subject=${encodeURIComponent(`订阅咨询：${checkoutDialog.planName} ${checkoutDialog.priceLabel}`)}`}
                className="w-full inline-flex items-center justify-center border border-gray-300 text-gray-700 py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                邮件联系支持：tony@zturnsgo.com
              </a>
              <button
                type="button"
                onClick={() => setCheckoutDialog(null)}
                className="text-xs text-gray-500 hover:text-gray-700 pt-1"
              >
                稍后再看
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PricingPage;
