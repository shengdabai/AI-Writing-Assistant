import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Edit3,
  FileText,
  Mail,
  Share2,
  BarChart3,
  Zap,
  Shield,
  Layers,
  ArrowRight,
  CheckCircle,
  Download,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

/**
 * 首页组件
 * 展示产品定位、核心功能、安全机制与进入工作台入口
 */
const HomePage: React.FC = () => {
  const [quickPrompt, setQuickPrompt] = useState('');
  const navigate = useNavigate();
  const { isAuthenticated } = useAppStore();

  const features = [
    {
      icon: FileText,
      title: '文章写作',
      description: '新闻报道、技术博客、行业分析与长文初稿结构化生成',
      color: 'bg-blue-500',
    },
    {
      icon: BarChart3,
      title: '商务报告',
      description: '市场分析、阶段复盘、SWOT 拆解与项目总结报告',
      color: 'bg-green-500',
    },
    {
      icon: Mail,
      title: '邮件沟通',
      description: '正式商务函件、产品发布通知与营销转化邮件',
      color: 'bg-purple-500',
    },
    {
      icon: Share2,
      title: '社交媒体',
      description: '短文案、互动话题与多平台发布素材草稿',
      color: 'bg-pink-500',
    },
  ];

  const benefits = [
    {
      icon: Zap,
      title: '48 种参数组合',
      description: '4 类文体 × 4 种语调 × 3 种篇幅，配合受众与关键词精确控稿',
    },
    {
      icon: Shield,
      title: '服务端双重安全审核',
      description: '输入与输出均经服务端强制内容安全检查，杜绝越狱与违规文本',
    },
    {
      icon: Download,
      title: '纯净多格式导出',
      description: '支持 Markdown、纯文本、可打印 HTML 与浏览器打印 PDF，草稿本地自动保留',
    },
  ];

  const capabilities = [
    {
      icon: Layers,
      title: '自定义模板复用',
      description: '沉淀个人或团队常用提示词结构与默认参数，一键带入工作台生成。',
    },
    {
      icon: Shield,
      title: '断网与中断草稿保护',
      description: '支持生成中随时取消请求，离线状态下自动本地保存草稿，不丢写作进度。',
    },
    {
      icon: CheckCircle,
      title: '透明纯数字软件方案',
      description: '免费版每日 10 次生成；Pro ($19/月) 与 Team ($49/月) 均按纯数字软件功能明码标价。',
    },
  ];

  const handleQuickLaunch = () => {
    const trimmed = quickPrompt.trim();
    if (!trimmed) return;
    navigate('/workspace', { state: { prompt: trimmed } });
  };

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/workspace');
    } else {
      navigate('/register');
    }
  };

  return (
    <div className="min-h-screen bg-white">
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
              <Link
                to="/pricing"
                className="hidden sm:inline-block text-gray-600 hover:text-gray-900 px-3 py-2 rounded-md text-sm transition-colors"
              >
                定价
              </Link>
              {isAuthenticated ? (
                <Link
                  to="/workspace"
                  className="bg-primary-600 text-white px-3 sm:px-4 py-2 rounded-lg text-sm hover:bg-primary-700 transition-colors whitespace-nowrap"
                >
                  进入工作台
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-gray-600 hover:text-gray-900 px-2.5 sm:px-3 py-2 rounded-md text-sm transition-colors whitespace-nowrap"
                  >
                    登录
                  </Link>
                  <Link
                    to="/register"
                    className="bg-primary-600 text-white px-3 sm:px-4 py-2 rounded-lg text-sm hover:bg-primary-700 transition-colors whitespace-nowrap"
                  >
                    免费注册
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* 英雄区域 */}
      <section className="gradient-bg text-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
            AI驱动的智能写作平台
          </h1>
          <p className="text-lg sm:text-xl md:text-2xl mb-8 text-blue-100 max-w-3xl mx-auto animate-fade-in">
            围绕中文写作场景打造，结构化起草文章、商务报告、邮件与社交媒体内容
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12 animate-fade-in">
            <button
              type="button"
              onClick={handleGetStarted}
              className="w-full sm:w-auto bg-white text-primary-600 px-8 py-3.5 rounded-lg font-semibold hover:bg-gray-50 transition-colors flex items-center justify-center space-x-2"
            >
              <span>立即开始</span>
              <ArrowRight className="w-5 h-5" />
            </button>
            <Link
              to="/pricing"
              className="w-full sm:w-auto border-2 border-white text-white px-8 py-3.5 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-colors text-center"
            >
              查看定价
            </Link>
          </div>

          {/* 快速带入工作台区域（无伪造前端 mock 生成） */}
          <div className="max-w-2xl mx-auto bg-white/10 backdrop-blur-sm rounded-xl p-5 sm:p-6 animate-fade-in">
            <h2 className="text-base sm:text-lg font-semibold mb-3">
              快速起草 — 输入主题直达工作台
            </h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                aria-label="输入写作主题"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="例如：写一篇关于远程团队异步协作规范的博客文章"
                maxLength={4000}
                className="flex-1 min-w-0 px-4 py-3 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault();
                    handleQuickLaunch();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleQuickLaunch}
                disabled={!quickPrompt.trim()}
                className="bg-primary-800 text-white px-6 py-3 rounded-lg hover:bg-primary-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center whitespace-nowrap font-medium"
              >
                前往工作台
              </button>
            </div>
            <p className="text-xs text-blue-100 mt-3 text-left">
              工作台自动保存本地草稿，登录后即可调用服务端安全 AI 引擎完成生成并归档至历史记录。
            </p>
          </div>
        </div>
      </section>

      {/* 功能特性 */}
      <section className="py-16 sm:py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              四大核心写作场景
            </h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">
              覆盖常见内容起草流程，提供统一可控的参数体系与模板管理
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md card-hover"
                >
                  <div
                    className={`w-12 h-12 ${feature.color} rounded-lg flex items-center justify-center mb-4`}
                  >
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">{feature.title}</h3>
                  <p className="text-gray-600 text-sm sm:text-base">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 优势特点 */}
      <section className="py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              可靠的工作流基础能力
            </h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">
              为真实日常写作设计，聚焦可控参数、内容安全与文件导出可靠性
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {benefits.map((benefit, index) => {
              const Icon = benefit.icon;
              return (
                <div key={index} className="text-center">
                  <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Icon className="w-8 h-8 text-primary-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">{benefit.title}</h3>
                  <p className="text-gray-600 text-sm sm:text-base">{benefit.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 产品保障说明（透明可核查能力，无虚构用户背书） */}
      <section className="py-16 sm:py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              清晰透明的工程标准
            </h2>
            <p className="text-base sm:text-xl text-gray-600">
              从内容审核到数据导出，每项能力均可直接在产品中核验
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {capabilities.map((item, index) => {
              const Icon = item.icon;
              return (
                <div key={index} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <div className="w-10 h-10 bg-primary-50 rounded-lg flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-primary-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.title}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA区域 */}
      <section className="py-16 sm:py-20 gradient-bg text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4">
            准备好开始结构化写作了吗？
          </h2>
          <p className="text-lg sm:text-xl mb-8 text-blue-100">
            免费账户每日可使用 10 次生成，支持随时按需升级 Pro 或 Team 纯数字软件方案
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              type="button"
              onClick={handleGetStarted}
              className="bg-white text-primary-600 px-8 py-3.5 rounded-lg font-semibold hover:bg-gray-50 transition-colors flex items-center justify-center space-x-2"
            >
              <span>免费开始使用</span>
              <ArrowRight className="w-5 h-5" />
            </button>
            <Link
              to="/pricing"
              className="border-2 border-white text-white px-8 py-3.5 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-colors"
            >
              查看定价方案
            </Link>
          </div>
        </div>
      </section>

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
                面向中文创作者与小团队的 AI 写作软件平台，提供模板管理、多格式导出与服务端内容安全保护。
              </p>
              <p className="text-sm text-gray-400">
                联系支持：
                <a href="mailto:tony@zturnsgo.com" className="text-blue-400 hover:underline">
                  tony@zturnsgo.com
                </a>
              </p>
            </div>

            <div>
              <h3 className="font-semibold mb-4">产品入口</h3>
              <ul className="space-y-2 text-sm text-gray-400">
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
                  <Link to="/history" className="hover:text-white transition-colors">
                    历史记录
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
              <h3 className="font-semibold mb-4">政策与合规</h3>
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
                    联系我们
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
    </div>
  );
};

export default HomePage;
