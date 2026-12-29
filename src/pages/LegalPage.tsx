import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Edit3, Shield, FileText, Scale, ArrowLeft } from 'lucide-react';

interface LegalDocContent {
  title: string;
  subtitle: string;
  updatedAt: string;
  icon: React.ComponentType<{ className?: string }>;
  sections: Array<{ heading: string; paragraphs: string[] }>;
}

const LEGAL_DOCS: Record<'privacy' | 'terms' | 'aup', LegalDocContent> = {
  privacy: {
    title: '隐私政策',
    subtitle: 'Privacy Policy — 数据收集、本地草稿与安全保护说明',
    updatedAt: '2026-12-29',
    icon: Shield,
    sections: [
      {
        heading: '1. 我们收集的信息',
        paragraphs: [
          '当您注册账户并使用 AI写作助手 时，我们仅收集提供服务所必需的基础信息，包括您主动填写的用户名、电子邮箱地址、密码哈希值以及您主动提交的写作提示词与生成历史记录。',
          '您的工作台草稿默认保存在本地浏览器存储（localStorage）中，便于断网或意外刷新时恢复内容；您可随时清除本地草稿。',
        ],
      },
      {
        heading: '2. 信息的使用与安全审核',
        paragraphs: [
          '我们仅将您的输入用于执行内容安全审核与 AI 写作生成，不会将您的个人数据出售给第三方。',
          '为确保平台安全与支付合规，所有生成与编辑请求均在服务端执行自动化内容安全审核，严禁绕过服务端审核通道。',
        ],
      },
      {
        heading: '3. 您的权利与联系方式',
        paragraphs: [
          '您可以在用户中心随时导出或删除历史记录，或通过账户设置提交永久注销请求。',
          '如有任何隐私与数据保护疑问，请通过公开联系邮箱 tony@zturnsgo.com 与我们取得联系。',
        ],
      },
    ],
  },
  terms: {
    title: '服务条款',
    subtitle: 'Terms of Service — 纯数字软件订阅与使用约定',
    updatedAt: '2026-12-29',
    icon: Scale,
    sections: [
      {
        heading: '1. 服务性质',
        paragraphs: [
          'AI写作助手（https://aiwritingassistant.com）为纯数字在线软件工具服务，提供面向文章、报告、邮件与社交媒体文案的智能起草、模板管理与多格式导出能力。所有付费方案均仅包含纯数字软件功能与使用配额，不包含人工咨询、定制开发或线下交付承诺。',
        ],
      },
      {
        heading: '2. 套餐与计费',
        paragraphs: [
          '我们提供 Free（$0/月）、Pro（$19/月或 $190/年）与 Team（$49/月或 $490/年）三档纯数字方案。订阅计费与结账通过官方结账入口 https://zturnsgo.com/pricing?pack=ai-writing-assistant 统一处理。',
          '订阅可随时取消，取消操作在当前计费周期结束后生效。',
        ],
      },
      {
        heading: '3. 内容权属与责任边界',
        paragraphs: [
          '您对输入素材与合法生成结果的后续使用负责，须在发布前自行核验事实准确性与适用场景。',
          '如对条款有疑问或需要账户支持，请联系 tony@zturnsgo.com。',
        ],
      },
    ],
  },
  aup: {
    title: '可接受使用与内容安全政策',
    subtitle: 'Acceptable Use & AI Safety Policy — 零容忍红线与服务端审核机制',
    updatedAt: '2026-12-29',
    icon: FileText,
    sections: [
      {
        heading: '1. 严禁生成与提交的内容类别',
        paragraphs: [
          '平台严格禁止提交、生成、保存或传播任何涉及未成年人剥削与色情（CSAM）、露骨成人色情（NSFW）、自残与自杀指导、爆炸物/暴力袭击教程以及旨在绕过安全限制的越狱注入指令。',
        ],
      },
      {
        heading: '2. 服务端强制审核与禁止 BYOK 绕过',
        paragraphs: [
          '所有输入提示词、自定义模板、历史记录修改以及模型输出结果均须在服务端经过确定性规范化与安全审核（支持拦截零宽字符、同形字、空格拆分、Leet 变形及符号混淆）。',
          '平台不接受任何客户端传入的自定义 API Key（BYOK）或自定义上游模型端点；安全审核服务不可用时默认按 fail-closed 原则拒绝请求。',
        ],
      },
      {
        heading: '3. 违规处置与申诉',
        paragraphs: [
          '触发安全策略的请求将被服务端立即拦截（HTTP 422），不会落库或返回违规文本。如认为存在误判，请携带请求时间与脱敏描述邮件联系 tony@zturnsgo.com。',
        ],
      },
    ],
  },
};

const LegalPage: React.FC = () => {
  const location = useLocation();
  const segment = location.pathname.split('/').pop() as 'privacy' | 'terms' | 'aup' | undefined;
  const docKey: 'privacy' | 'terms' | 'aup' =
    segment && segment in LEGAL_DOCS ? segment : 'privacy';
  const doc = LEGAL_DOCS[docKey];
  const Icon = doc.icon;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Edit3 className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-gray-900 truncate">AI写作助手</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            返回首页
          </Link>
        </div>
      </nav>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-wrap gap-2 mb-6">
          {(
            [
              ['privacy', '隐私政策'],
              ['terms', '服务条款'],
              ['aup', '内容安全政策'],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              to={`/legal/${key}`}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                docKey === key
                  ? 'bg-primary-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        <article className="bg-white rounded-xl border border-gray-200 p-6 sm:p-8 shadow-sm">
          <div className="flex items-start space-x-3 mb-6 pb-6 border-b border-gray-200">
            <div className="w-10 h-10 bg-primary-50 rounded-lg flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{doc.title}</h1>
              <p className="text-sm text-gray-600 mt-1">{doc.subtitle}</p>
              <p className="text-xs text-gray-400 mt-2">最近更新：{doc.updatedAt}</p>
            </div>
          </div>

          <div className="space-y-6">
            {doc.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-lg font-semibold text-gray-900 mb-2">{section.heading}</h2>
                <div className="space-y-3">
                  {section.paragraphs.map((text, idx) => (
                    <p key={idx} className="text-gray-700 leading-relaxed text-sm sm:text-base">
                      {text}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>
      </main>

      <footer className="bg-white border-t border-gray-200 py-6 text-center text-sm text-gray-500">
        <p>&copy; 2026 AI写作助手 · 联系支持：<a href="mailto:tony@zturnsgo.com" className="text-primary-600 hover:underline">tony@zturnsgo.com</a></p>
      </footer>
    </div>
  );
};

export default LegalPage;
