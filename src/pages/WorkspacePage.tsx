import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FileText,
  BarChart3,
  Mail,
  Share2,
  Settings,
  Download,
  Copy,
  RefreshCw,
  Heart,
  Wand2,
  X,
  Printer,
  StopCircle,
  AlertTriangle,
  ShieldAlert,
  Lock,
  Check,
  WifiOff,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { ContentType, Generation, GenerationParams } from '../types';
import { useOnlineStatus } from '../lib/useOnlineStatus';
import {
  buildMarkdownExport,
  buildPrintableHtmlExport,
  buildTextExport,
  printContentAsPdf,
  triggerFileDownload,
} from '../lib/export';

const DRAFT_STORAGE_KEY = 'ai_writing_workspace_draft_v1';
const MAX_PROMPT_LENGTH = 4000;

interface WorkspaceLocationState {
  templateId?: string;
  generation?: Generation;
  prompt?: string;
}

interface WorkspaceDraft {
  selectedType: ContentType;
  prompt: string;
  parameters: GenerationParams;
  selectedTemplate: string;
  generatedContent: string;
  savedAt: string;
}

function loadDraftFromStorage(): WorkspaceDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      selectedType:
        parsed.selectedType && ['article', 'report', 'email', 'social'].includes(parsed.selectedType)
          ? parsed.selectedType
          : 'article',
      prompt: typeof parsed.prompt === 'string' ? parsed.prompt.slice(0, MAX_PROMPT_LENGTH) : '',
      parameters:
        parsed.parameters && typeof parsed.parameters === 'object'
          ? {
              length: parsed.parameters.length || 'medium',
              tone: parsed.parameters.tone || 'professional',
              audience: parsed.parameters.audience || 'general',
              language: parsed.parameters.language || 'zh',
            }
          : { length: 'medium', tone: 'professional', audience: 'general', language: 'zh' },
      selectedTemplate: typeof parsed.selectedTemplate === 'string' ? parsed.selectedTemplate : '',
      generatedContent: typeof parsed.generatedContent === 'string' ? parsed.generatedContent : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

/**
 * 写作工作台页面
 * 接入真实服务端生成接口，支持本地草稿保护、取消中断、断网恢复与纯净多格式导出
 */
const WorkspacePage: React.FC = () => {
  const location = useLocation();
  const initialDraft = useRef<WorkspaceDraft | null>(loadDraftFromStorage()).current;

  const [selectedType, setSelectedType] = useState<ContentType>(
    initialDraft?.selectedType || 'article'
  );
  const [prompt, setPrompt] = useState(initialDraft?.prompt || '');
  const [parameters, setParameters] = useState<GenerationParams>(
    initialDraft?.parameters || {
      length: 'medium',
      tone: 'professional',
      audience: 'general',
      language: 'zh',
    }
  );
  const [selectedTemplate, setSelectedTemplate] = useState<string>(
    initialDraft?.selectedTemplate || ''
  );
  const [generatedContent, setGeneratedContent] = useState(
    initialDraft?.generatedContent || ''
  );
  const [showSettings, setShowSettings] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saved' | 'quota_exceeded'>(
    initialDraft?.prompt || initialDraft?.generatedContent ? 'saved' : 'idle'
  );

  const isOnline = useOnlineStatus();
  const {
    isAuthenticated,
    templates,
    isGenerating,
    wasInterrupted,
    currentGeneration,
    error,
    errorCode,
    generateContent,
    regenerateContent,
    cancelGeneration,
    setCurrentGeneration,
    toggleFavorite,
    clearError,
  } = useAppStore();

  const contentTypes = [
    {
      type: 'article' as ContentType,
      name: '文章写作',
      icon: FileText,
      description: '新闻文章、博客文章、行业分析',
    },
    {
      type: 'report' as ContentType,
      name: '商务报告',
      icon: BarChart3,
      description: '商业分析、项目报告、数据总结',
    },
    {
      type: 'email' as ContentType,
      name: '邮件沟通',
      icon: Mail,
      description: '商务邮件、营销邮件、客服回复',
    },
    {
      type: 'social' as ContentType,
      name: '社交媒体',
      icon: Share2,
      description: '短文案、互动话题、产品推广',
    },
  ];

  const lengthOptions = [
    { value: 'short', label: '简短 (300-500字)', description: '适合摘要、简介' },
    { value: 'medium', label: '中等 (800-1200字)', description: '适合文章、邮件' },
    { value: 'long', label: '详细 (1500-2200字)', description: '适合深度报告' },
  ] as const;

  const toneOptions = [
    { value: 'formal', label: '正式' },
    { value: 'casual', label: '轻松' },
    { value: 'professional', label: '专业' },
    { value: 'friendly', label: '友好' },
  ] as const;

  const audienceOptions = [
    { value: 'general', label: '大众读者' },
    { value: 'professional', label: '行业专业人士' },
    { value: 'academic', label: '学术研究' },
    { value: 'marketing', label: '营销与潜在客户' },
  ] as const;

  const currentTypeTemplates = templates.filter((t) => t.contentType === selectedType);
  const currentTypeLabel =
    contentTypes.find((t) => t.type === selectedType)?.name || '文章写作';
  const wordCount = generatedContent.length;

  // 消费来自 HomePage / TemplatesPage / HistoryPage 的路由状态
  useEffect(() => {
    const state = location.state as WorkspaceLocationState | null;
    if (!state) return;

    if (state.generation) {
      const gen = state.generation;
      setCurrentGeneration(gen);
      setSelectedType(gen.contentType);
      setPrompt(gen.prompt);
      setParameters(gen.parameters);
      setGeneratedContent(gen.generatedContent);
      setSelectedTemplate(gen.templateId || '');
      clearError();
      return;
    }

    if (state.templateId) {
      const matched = templates.find((t) => t.id === state.templateId);
      if (matched) {
        setSelectedTemplate(matched.id);
        setSelectedType(matched.contentType);
        setParameters(matched.defaultParams);
        setPrompt(matched.promptTemplate);
        clearError();
      }
      return;
    }

    if (state.prompt) {
      setPrompt(state.prompt.slice(0, MAX_PROMPT_LENGTH));
      clearError();
    }
  }, [location.state, templates, setCurrentGeneration, clearError]);

  // 安全持久化草稿至 localStorage（捕获 QuotaExceededError，不崩溃不丢内存草稿）
  useEffect(() => {
    if (!prompt && !generatedContent) return;
    try {
      const payload: WorkspaceDraft = {
        selectedType,
        prompt,
        parameters,
        selectedTemplate,
        generatedContent,
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      setDraftStatus('saved');
    } catch {
      setDraftStatus('quota_exceeded');
    }
  }, [selectedType, prompt, parameters, selectedTemplate, generatedContent]);

  // 正在生成时监听页面关闭/刷新，防止意外中断丢失进度
  useEffect(() => {
    if (!isGenerating) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isGenerating]);

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    if (!templateId) return;
    const matched = templates.find((t) => t.id === templateId);
    if (matched) {
      setParameters(matched.defaultParams);
      if (!prompt.trim()) {
        setPrompt(matched.promptTemplate);
      }
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating || !isOnline) return;
    const result = await generateContent(
      selectedType,
      prompt.trim(),
      parameters,
      selectedTemplate || undefined
    );
    if (result) {
      setGeneratedContent(result.generatedContent);
    }
  };

  const handleRegenerate = async () => {
    if (isGenerating || !isOnline) return;
    if (currentGeneration?.id) {
      const result = await regenerateContent(currentGeneration.id);
      if (result) {
        setGeneratedContent(result.generatedContent);
      }
    } else if (prompt.trim()) {
      await handleGenerate();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedContent);
      setCopySuccess(true);
      window.setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      setCopySuccess(false);
    }
  };

  const handleClearDraft = () => {
    setPrompt('');
    setGeneratedContent('');
    setSelectedTemplate('');
    setCurrentGeneration(null);
    setDraftStatus('idle');
    clearError();
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const exportMeta = {
    title: prompt.trim().slice(0, 60) || `${currentTypeLabel}草稿`,
    contentTypeLabel: currentTypeLabel,
    createdAt: new Date().toLocaleString('zh-CN'),
  };

  const handleExport = (format: 'md' | 'txt' | 'html') => {
    setShowExportMenu(false);
    if (!generatedContent) return;

    if (format === 'md') {
      triggerFileDownload(
        buildMarkdownExport(generatedContent, exportMeta),
        'ai-writing-export.md',
        'text/markdown;charset=utf-8'
      );
    } else if (format === 'txt') {
      triggerFileDownload(
        buildTextExport(generatedContent, exportMeta),
        'ai-writing-export.txt',
        'text/plain;charset=utf-8'
      );
    } else {
      triggerFileDownload(
        buildPrintableHtmlExport(generatedContent, exportMeta),
        'ai-writing-export.html',
        'text/html;charset=utf-8'
      );
    }
  };

  const handlePrintPdf = () => {
    setShowExportMenu(false);
    if (!generatedContent) return;
    printContentAsPdf(generatedContent, exportMeta);
  };

  const isPermissionError =
    errorCode === 'UNAUTHORIZED' ||
    errorCode === 'PERMISSION_DENIED' ||
    errorCode === 'RATE_LIMITED';

  const settingsPanelContent = (
    <div className="p-4 space-y-6 overflow-y-auto flex-1">
      {/* 内容类型选择 */}
      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-3">内容类型</h3>
        <div className="grid grid-cols-2 gap-2">
          {contentTypes.map((type) => {
            const Icon = type.icon;
            return (
              <button
                key={type.type}
                type="button"
                onClick={() => setSelectedType(type.type)}
                className={`p-3 rounded-lg border-2 transition-colors text-center ${
                  selectedType === type.type
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <Icon
                  className={`w-5 h-5 mx-auto mb-1 ${
                    selectedType === type.type ? 'text-primary-600' : 'text-gray-600'
                  }`}
                />
                <div className="text-xs font-medium text-gray-900">{type.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 模板选择 */}
      <div>
        <label htmlFor="workspace-template-select" className="block text-sm font-medium text-gray-900 mb-2">
          选择模板
        </label>
        <select
          id="workspace-template-select"
          value={selectedTemplate}
          onChange={(e) => handleTemplateSelect(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          <option value="">自定义内容</option>
          {currentTypeTemplates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name}
            </option>
          ))}
        </select>
      </div>

      {/* 长度设置 */}
      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-2">内容长度</h3>
        <div className="space-y-2">
          {lengthOptions.map((option) => (
            <label key={option.value} className="flex items-start cursor-pointer">
              <input
                type="radio"
                name="length"
                value={option.value}
                checked={parameters.length === option.value}
                onChange={() =>
                  setParameters((prev) => ({ ...prev, length: option.value }))
                }
                className="mr-2 mt-1"
              />
              <div>
                <div className="text-sm font-medium text-gray-900">{option.label}</div>
                <div className="text-xs text-gray-500">{option.description}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* 语调设置 */}
      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-2">语调风格</h3>
        <div className="grid grid-cols-2 gap-2">
          {toneOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setParameters((prev) => ({ ...prev, tone: option.value }))}
              className={`p-2 text-sm rounded-lg border transition-colors ${
                parameters.tone === option.value
                  ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
                  : 'border-gray-200 hover:border-gray-300 text-gray-700'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* 目标受众 */}
      <div>
        <label htmlFor="workspace-audience-select" className="block text-sm font-medium text-gray-900 mb-2">
          目标受众
        </label>
        <select
          id="workspace-audience-select"
          value={parameters.audience}
          onChange={(e) =>
            setParameters((prev) => ({
              ...prev,
              audience: e.target.value as GenerationParams['audience'],
            }))
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          {audienceOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {/* 输出语言 */}
      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-2">输出语言</h3>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['zh', '简体中文'],
              ['en', 'English'],
            ] as const
          ).map(([lang, label]) => (
            <button
              key={lang}
              type="button"
              onClick={() => setParameters((prev) => ({ ...prev, language: lang }))}
              className={`p-2 text-sm rounded-lg border transition-colors ${
                parameters.language === lang
                  ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
                  : 'border-gray-200 hover:border-gray-300 text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex min-w-0 relative">
      {/* 移动端参数设置抽屉（< md，避免 320px/390px 横向溢出） */}
      {showSettings && (
        <>
          <button
            type="button"
            aria-label="关闭参数面板"
            onClick={() => setShowSettings(false)}
            className="fixed inset-0 z-40 bg-black/40 md:hidden cursor-default"
          />
          <aside
            aria-label="生成参数设置"
            className="fixed inset-y-0 left-0 z-50 w-[min(100vw,20rem)] max-w-full bg-white shadow-xl flex flex-col md:hidden"
          >
            <div className="flex items-center justify-between px-4 h-14 border-b border-gray-200">
              <span className="font-semibold text-gray-900 text-sm">参数设置</span>
              <button
                type="button"
                aria-label="关闭设置抽屉"
                onClick={() => setShowSettings(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            {settingsPanelContent}
          </aside>
        </>
      )}

      {/* 桌面端可折叠参数面板（>= md） */}
      {showSettings && (
        <aside
          aria-label="生成参数面板"
          className="hidden md:flex md:flex-col w-72 lg:w-80 flex-shrink-0 bg-white border-r border-gray-200"
        >
          <div className="flex items-center justify-between px-4 h-14 border-b border-gray-200">
            <span className="font-semibold text-gray-900 text-sm">参数设置</span>
            <button
              type="button"
              aria-label="收起参数面板"
              onClick={() => setShowSettings(false)}
              className="p-1.5 rounded-lg hover:bg-gray-100"
            >
              <X className="w-4 h-4 text-gray-600" />
            </button>
          </div>
          {settingsPanelContent}
        </aside>
      )}

      {/* 主工作区 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 顶部操作栏 */}
        <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center flex-wrap gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setShowSettings((prev) => !prev)}
                aria-expanded={showSettings}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  showSettings
                    ? 'border-primary-500 bg-primary-50 text-primary-700'
                    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>参数</span>
              </button>

              <h2 className="text-base sm:text-lg font-semibold text-gray-900 truncate">
                {currentTypeLabel}
              </h2>

              {generatedContent && (
                <span className="text-xs sm:text-sm text-gray-500 whitespace-nowrap">
                  {wordCount} 字
                </span>
              )}

              {draftStatus === 'saved' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 whitespace-nowrap">
                  草稿已本地保存
                </span>
              )}
              {draftStatus === 'quota_exceeded' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                  本地存储已满（当前保留在内存）
                </span>
              )}
            </div>

            {generatedContent && (
              <div className="flex items-center flex-wrap gap-1.5">
                {currentGeneration && (
                  <button
                    type="button"
                    aria-label="收藏或取消收藏"
                    onClick={() => toggleFavorite(currentGeneration.id)}
                    className={`p-2 rounded-lg transition-colors ${
                      currentGeneration.isFavorite
                        ? 'text-red-600 bg-red-50 hover:bg-red-100'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        currentGeneration.isFavorite ? 'fill-current' : ''
                      }`}
                    />
                  </button>
                )}

                <button
                  type="button"
                  aria-label="复制生成内容"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  {copySuccess ? (
                    <>
                      <Check className="w-4 h-4 text-green-600" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span className="hidden sm:inline">复制</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  aria-label="重新生成"
                  onClick={handleRegenerate}
                  disabled={isGenerating || !isOnline}
                  className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span className="hidden sm:inline">打印 PDF</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={showExportMenu}
                    onClick={() => setShowExportMenu((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm text-gray-700 border border-gray-300 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>导出</span>
                  </button>
                  {showExportMenu && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-30 min-w-[160px] py-1"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExport('md')}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        导出 Markdown (.md)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExport('txt')}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        导出纯文本 (.txt)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExport('html')}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        导出可打印网页 (.html)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handlePrintPdf}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 border-t border-gray-100"
                      >
                        浏览器打印为 PDF
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 主体内容 */}
        <div className="flex-1 p-4 sm:p-6 overflow-auto min-w-0">
          <div className="max-w-5xl mx-auto h-full flex flex-col space-y-4">
            {/* 访客权限提示（permission_denied / 401 引导） */}
            {!isAuthenticated && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3.5 text-sm text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Lock className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <span>
                    当前为访客体验模式：可先撰写草稿与选择参数模板；调用服务端安全 AI 生成与保存云端历史记录需要登录账户（无权限访问时返回 401/403）。
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Link
                    to="/login"
                    className="px-3 py-1.5 bg-primary-600 text-white rounded-md text-xs font-medium hover:bg-primary-700 whitespace-nowrap"
                  >
                    登录
                  </Link>
                  <Link
                    to="/register"
                    className="px-3 py-1.5 bg-white border border-blue-300 text-blue-800 rounded-md text-xs font-medium hover:bg-blue-100 whitespace-nowrap"
                  >
                    免费注册
                  </Link>
                </div>
              </div>
            )}

            {/* 离线提示 */}
            {!isOnline && (
              <div
                role="alert"
                className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-sm text-amber-900 flex items-center gap-2"
              >
                <WifiOff className="w-4 h-4 flex-shrink-0" />
                <span>网络已离线：您可以继续编辑草稿与导出已有内容，恢复联网后再点击生成。</span>
              </div>
            )}

            {/* 中断 / 错误 / 审核拦截 / 权限与配额反馈 */}
            {error && (
              <div
                role="alert"
                className={`rounded-lg p-4 border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  errorCode === 'MODERATION_BLOCKED' || errorCode === 'BYOK_NOT_ALLOWED'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : wasInterrupted || errorCode === 'ABORTED'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : isPermissionError
                        ? 'bg-purple-50 border-purple-200 text-purple-900'
                        : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {errorCode === 'MODERATION_BLOCKED' ? (
                    <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
                  ) : isPermissionError ? (
                    <Lock className="w-5 h-5 flex-shrink-0 mt-0.5 text-purple-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium">{error}</p>
                    {errorCode === 'MODERATION_BLOCKED' && (
                      <p className="text-xs mt-1">
                        请参考{' '}
                        <Link to="/legal/aup" className="underline font-medium">
                          内容安全政策
                        </Link>{' '}
                        调整主题后重试。
                      </p>
                    )}
                    {isPermissionError && (
                      <p className="text-xs mt-1">
                        {errorCode === 'RATE_LIMITED' ? (
                          <>
                            免费配额已用尽，可前往{' '}
                            <Link to="/pricing" className="underline font-medium">
                              升级 Pro / Team 方案
                            </Link>
                            。
                          </>
                        ) : (
                          <>
                            权限不足或登录状态失效，请{' '}
                            <Link to="/login" className="underline font-medium">
                              重新登录
                            </Link>
                            。
                          </>
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearError}
                  className="text-xs underline self-end sm:self-center flex-shrink-0"
                >
                  关闭提示
                </button>
              </div>
            )}

            {/* 输入区域 */}
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <label htmlFor="workspace-prompt" className="text-sm font-medium text-gray-900">
                  描述您的写作需求
                </label>
                <span
                  className={`text-xs ${
                    prompt.length >= MAX_PROMPT_LENGTH ? 'text-red-600 font-medium' : 'text-gray-500'
                  }`}
                >
                  {prompt.length} / {MAX_PROMPT_LENGTH}
                </span>
              </div>
              <textarea
                id="workspace-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value.slice(0, MAX_PROMPT_LENGTH))}
                onKeyDown={(e) => {
                  if (
                    (e.metaKey || e.ctrlKey) &&
                    e.key === 'Enter' &&
                    !e.nativeEvent.isComposing &&
                    e.keyCode !== 229
                  ) {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                placeholder={`请描述您想要生成的${currentTypeLabel}内容（支持 Ctrl/Cmd + Enter 快捷提交）...`}
                className="w-full h-28 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 resize-y text-sm sm:text-base"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
                <div className="flex items-center gap-3 text-xs sm:text-sm text-gray-500 min-w-0">
                  {selectedTemplate && (
                    <span className="truncate">
                      模板：{templates.find((t) => t.id === selectedTemplate)?.name}
                    </span>
                  )}
                  {(prompt || generatedContent) && (
                    <button
                      type="button"
                      onClick={handleClearDraft}
                      className="inline-flex items-center gap-1 text-gray-500 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>清空草稿</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isGenerating && (
                    <button
                      type="button"
                      onClick={cancelGeneration}
                      className="px-4 py-2 rounded-lg border border-red-300 text-red-700 bg-red-50 hover:bg-red-100 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <StopCircle className="w-4 h-4" />
                      <span>取消生成</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={!prompt.trim() || isGenerating || !isOnline}
                    aria-busy={isGenerating}
                    className="bg-primary-600 text-white px-5 py-2 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 text-sm font-medium"
                  >
                    {isGenerating ? (
                      <>
                        <div className="spinner" />
                        <span>生成中...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>生成内容</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* 生成结果与编辑区域 */}
            <div className="flex-1 min-h-[260px] bg-white rounded-lg border border-gray-200 flex flex-col">
              {generatedContent ? (
                <>
                  <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="text-sm font-medium text-gray-900">生成结果（可直接编辑并导出）</h3>
                    <span className="text-xs text-gray-500">{wordCount} 字符</span>
                  </div>
                  <div className="flex-1 p-4">
                    <textarea
                      aria-label="生成结果编辑区"
                      value={generatedContent}
                      onChange={(e) => setGeneratedContent(e.target.value)}
                      className="editor-content w-full h-full min-h-[220px] resize-y text-gray-900 text-sm sm:text-base"
                      placeholder="生成的内容将显示在这里..."
                    />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-500 p-6">
                  <div className="text-center max-w-sm">
                    <Wand2 className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p className="text-base sm:text-lg font-medium text-gray-700 mb-2">
                      开始您的结构化写作
                    </p>
                    <p className="text-xs sm:text-sm text-gray-500">
                      输入写作需求并按需点击「参数」调整文体、语调与篇幅，所有生成内容均受服务端安全审核保护。
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkspacePage;
