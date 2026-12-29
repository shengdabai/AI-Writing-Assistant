import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Eye,
  Edit,
  Trash2,
  TrendingUp,
  FileText,
  BarChart3,
  Mail,
  Share2,
  Users,
  X,
  Lock,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { Template, ContentType, GenerationParams } from '../types';

interface TemplateFormState {
  name: string;
  description: string;
  categoryId: string;
  promptTemplate: string;
  isPublic: boolean;
  defaultParams: GenerationParams;
}

const DEFAULT_FORM_STATE: TemplateFormState = {
  name: '',
  description: '',
  categoryId: '1',
  promptTemplate: '',
  isPublic: false,
  defaultParams: {
    length: 'medium',
    tone: 'professional',
    audience: 'general',
    language: 'zh',
  },
};

const TYPE_TO_CATEGORY_ID: Record<ContentType, string> = {
  article: '1',
  report: '2',
  email: '3',
  social: '4',
};

/**
 * 模板库页面
 * 展示公共模板与个人自定义模板，支持真实 POST/PUT/DELETE /api/templates 操作
 */
const TemplatesPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<ContentType | 'all'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'usage' | 'created'>('usage');
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [formState, setFormState] = useState<TemplateFormState>(DEFAULT_FORM_STATE);
  const [formError, setFormError] = useState<string | null>(null);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    templates,
    categories,
    isLoading,
    error,
    loadTemplates,
    loadCategories,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    clearError,
  } = useAppStore();

  useEffect(() => {
    void loadTemplates();
    void loadCategories();
  }, [loadTemplates, loadCategories, isAuthenticated]);

  const contentTypeIcons = {
    article: FileText,
    report: BarChart3,
    email: Mail,
    social: Share2,
  };

  const contentTypeNames = {
    article: '文章写作',
    report: '商务报告',
    email: '邮件沟通',
    social: '社交媒体',
  };

  const filteredTemplates = templates
    .filter((template) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        template.name.toLowerCase().includes(q) ||
        template.description.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === 'all' || template.category === selectedCategory;
      const matchesType =
        selectedType === 'all' || template.contentType === selectedType;
      return matchesSearch && matchesCategory && matchesType;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'usage':
          return b.usageCount - a.usageCount;
        case 'created':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        default:
          return 0;
      }
    });

  const handleUseTemplate = (template: Template) => {
    navigate('/workspace', { state: { templateId: template.id } });
  };

  const handleOpenCreateModal = () => {
    if (!isAuthenticated) {
      setPermissionNotice('请先登录后再创建自定义模板（无权限执行写操作）。');
      return;
    }
    setPermissionNotice(null);
    clearError();
    setFormError(null);
    setEditingTemplateId(null);
    setFormState(DEFAULT_FORM_STATE);
    setShowEditorModal(true);
  };

  const handleOpenEditModal = (template: Template) => {
    if (!isAuthenticated) {
      setPermissionNotice('请先登录后再编辑或复制自定义模板（无权限执行写操作）。');
      return;
    }
    setPermissionNotice(null);
    clearError();
    setFormError(null);

    const isOwner = Boolean(template.userId && user && template.userId === user.id);
    setEditingTemplateId(isOwner ? template.id : null);
    setFormState({
      name: isOwner ? template.name : `${template.name}（自定义副本）`,
      description: template.description,
      categoryId: template.categoryId || TYPE_TO_CATEGORY_ID[template.contentType] || '1',
      promptTemplate: template.promptTemplate,
      isPublic: isOwner ? template.isPublic : false,
      defaultParams: { ...template.defaultParams },
    });
    setShowEditorModal(true);
  };

  const handleDeleteTemplate = async (template: Template) => {
    if (!isAuthenticated || !user || template.userId !== user.id) return;
    if (window.confirm(`确定要删除自定义模板「${template.name}」吗？`)) {
      await deleteTemplate(template.id);
    }
  };

  const handleSubmitTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formState.name.trim() || !formState.description.trim() || !formState.promptTemplate.trim()) {
      setFormError('请完整填写模板名称、简介与提示词模板内容。');
      return;
    }

    const saved = editingTemplateId
      ? await updateTemplate(editingTemplateId, {
          name: formState.name.trim(),
          description: formState.description.trim(),
          categoryId: formState.categoryId,
          promptTemplate: formState.promptTemplate.trim(),
          defaultParams: formState.defaultParams,
          isPublic: formState.isPublic,
        })
      : await createTemplate({
          name: formState.name.trim(),
          description: formState.description.trim(),
          categoryId: formState.categoryId,
          promptTemplate: formState.promptTemplate.trim(),
          defaultParams: formState.defaultParams,
          isPublic: formState.isPublic,
        });

    if (saved) {
      setShowEditorModal(false);
      setEditingTemplateId(null);
      setFormState(DEFAULT_FORM_STATE);
    }
  };

  return (
    <div className="h-full flex flex-col min-w-0">
      {/* 页面头部 */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">模板库</h1>
            <p className="text-sm text-gray-600 mt-1">
              选择预设模板或创建个人自定义提示词模板，快速带入工作台生成
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors inline-flex items-center space-x-2 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>创建模板</span>
          </button>
        </div>

        {permissionNotice && (
          <div
            role="alert"
            className="mb-4 bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm text-purple-900 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 flex-shrink-0 text-purple-600" />
              <span>{permissionNotice}</span>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/login" className="text-xs font-medium underline text-purple-800">
                前往登录
              </Link>
              <button
                type="button"
                onClick={() => setPermissionNotice(null)}
                className="text-xs text-purple-700 hover:underline"
              >
                关闭
              </button>
            </div>
          </div>
        )}

        {error && !showEditorModal && (
          <div
            role="alert"
            className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            <button type="button" onClick={clearError} className="text-xs underline">
              关闭
            </button>
          </div>
        )}

        {/* 搜索和筛选 */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1 relative min-w-0">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              aria-label="搜索模板"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                }
              }}
              placeholder="搜索模板名称或描述..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="按分类筛选"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <option value="all">所有分类</option>
              {categories.map((category) => (
                <option key={category.id} value={category.name}>
                  {category.name}
                </option>
              ))}
            </select>

            <select
              aria-label="按内容类型筛选"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as ContentType | 'all')}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <option value="all">所有类型</option>
              <option value="article">文章写作</option>
              <option value="report">商务报告</option>
              <option value="email">邮件沟通</option>
              <option value="social">社交媒体</option>
            </select>

            <select
              aria-label="排序方式"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'usage' | 'created')}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <option value="usage">按使用量排序</option>
              <option value="name">按名称排序</option>
              <option value="created">按创建时间排序</option>
            </select>
          </div>
        </div>
      </div>

      {/* 统计栏 */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between text-xs sm:text-sm text-gray-600">
          <span>找到 {filteredTemplates.length} 个模板</span>
          <div className="flex items-center space-x-1">
            <TrendingUp className="w-4 h-4" />
            <span>{isAuthenticated ? '已同步云端模板库' : '公共预设模板'}</span>
          </div>
        </div>
      </div>

      {/* 模板网格 */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        {isLoading && filteredTemplates.length === 0 ? (
          <div className="flex items-center justify-center h-64" aria-busy="true">
            <div className="flex items-center gap-3 text-gray-500">
              <div className="spinner" />
              <span>正在加载模板...</span>
            </div>
          </div>
        ) : filteredTemplates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTemplates.map((template) => {
              const Icon = contentTypeIcons[template.contentType] || FileText;
              const isOwner = Boolean(template.userId && user && template.userId === user.id);

              return (
                <article
                  key={template.id}
                  className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md card-hover flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Icon className="w-5 h-5 text-primary-600" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-base font-semibold text-gray-900 truncate">
                            {template.name}
                          </h2>
                          <p className="text-xs text-gray-500">
                            {contentTypeNames[template.contentType]}
                            {isOwner ? ' · 我的模板' : ' · 公共预设'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1 flex-shrink-0">
                        <button
                          type="button"
                          aria-label={`预览模板 ${template.name}`}
                          onClick={() => setSelectedTemplate(template)}
                          className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={isOwner ? `编辑模板 ${template.name}` : `基于 ${template.name} 创建副本`}
                          title={isOwner ? '编辑模板' : '基于此模板新建副本'}
                          onClick={() => handleOpenEditModal(template)}
                          className="p-2 text-gray-400 hover:text-primary-600 hover:bg-gray-50 rounded-lg transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            aria-label={`删除模板 ${template.name}`}
                            onClick={() => handleDeleteTemplate(template)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-gray-600 mb-4 line-clamp-2">{template.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <div className="flex items-center space-x-1 text-xs text-gray-500">
                      <Users className="w-4 h-4" />
                      <span>已使用 {template.usageCount} 次</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUseTemplate(template)}
                      className="bg-primary-600 text-white px-3.5 py-1.5 rounded-lg hover:bg-primary-700 transition-colors text-xs sm:text-sm font-medium"
                    >
                      使用模板
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">没有找到匹配的模板</h3>
              <p className="text-sm text-gray-500 mb-4">尝试调整筛选条件，或新建个人模板</p>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm"
              >
                创建模板
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 预览模态框 */}
      {selectedTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="模板详情预览"
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-gray-900 truncate">
                  {selectedTemplate.name}
                </h2>
                <p className="text-xs text-gray-500">
                  {contentTypeNames[selectedTemplate.contentType]}
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭预览"
                onClick={() => setSelectedTemplate(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-1">模板描述</h3>
                <p className="text-sm text-gray-600">{selectedTemplate.description}</p>
              </div>

              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-1">提示词模板</h3>
                <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-200">
                  <code className="text-sm text-gray-800 whitespace-pre-wrap break-words">
                    {selectedTemplate.promptTemplate}
                  </code>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-xs text-gray-500 block">长度</span>
                  <span className="font-medium">{selectedTemplate.defaultParams.length}</span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-xs text-gray-500 block">语调</span>
                  <span className="font-medium">{selectedTemplate.defaultParams.tone}</span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-xs text-gray-500 block">受众</span>
                  <span className="font-medium">{selectedTemplate.defaultParams.audience}</span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-xs text-gray-500 block">语言</span>
                  <span className="font-medium">{selectedTemplate.defaultParams.language}</span>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-gray-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
              >
                关闭
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedTemplate;
                  setSelectedTemplate(null);
                  handleUseTemplate(target);
                }}
                className="bg-primary-600 text-white px-4 py-2 text-sm rounded-lg hover:bg-primary-700 transition-colors"
              >
                使用模板
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 创建 / 编辑模板模态框（真实接入 POST / PUT /api/templates） */}
      {showEditorModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingTemplateId ? '编辑模板' : '创建新模板'}
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        >
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingTemplateId ? '编辑自定义模板' : '创建自定义模板'}
              </h2>
              <button
                type="button"
                aria-label="关闭模板弹窗"
                onClick={() => setShowEditorModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTemplate} className="p-5 overflow-y-auto space-y-4">
              {(formError || error) && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
                >
                  {formError || error}
                </div>
              )}

              <div>
                <label htmlFor="tpl-name" className="block text-sm font-medium text-gray-700 mb-1">
                  模板名称
                </label>
                <input
                  id="tpl-name"
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="例如：产品迭代周报模板"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                />
              </div>

              <div>
                <label htmlFor="tpl-category" className="block text-sm font-medium text-gray-700 mb-1">
                  模板分类
                </label>
                <select
                  id="tpl-category"
                  value={formState.categoryId}
                  onChange={(e) => setFormState((prev) => ({ ...prev, categoryId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tpl-desc" className="block text-sm font-medium text-gray-700 mb-1">
                  模板描述
                </label>
                <input
                  id="tpl-desc"
                  type="text"
                  required
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="简要说明适用场景与输出结构"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                />
              </div>

              <div>
                <label htmlFor="tpl-prompt" className="block text-sm font-medium text-gray-700 mb-1">
                  提示词模板
                </label>
                <textarea
                  id="tpl-prompt"
                  required
                  rows={4}
                  value={formState.promptTemplate}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, promptTemplate: e.target.value }))
                  }
                  placeholder="例如：请围绕 {topic} 撰写结构化周报，包含本周进展、风险与下周计划。"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tpl-length" className="block text-xs font-medium text-gray-700 mb-1">
                    默认篇幅
                  </label>
                  <select
                    id="tpl-length"
                    value={formState.defaultParams.length}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        defaultParams: {
                          ...prev.defaultParams,
                          length: e.target.value as GenerationParams['length'],
                        },
                      }))
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="short">简短</option>
                    <option value="medium">中等</option>
                    <option value="long">详细</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl-tone" className="block text-xs font-medium text-gray-700 mb-1">
                    默认语调
                  </label>
                  <select
                    id="tpl-tone"
                    value={formState.defaultParams.tone}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        defaultParams: {
                          ...prev.defaultParams,
                          tone: e.target.value as GenerationParams['tone'],
                        },
                      }))
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="formal">正式</option>
                    <option value="casual">轻松</option>
                    <option value="professional">专业</option>
                    <option value="friendly">友好</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={formState.isPublic}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, isPublic: e.target.checked }))
                  }
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span>公开此模板（所有用户可见）</span>
              </label>

              <div className="pt-3 border-t border-gray-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditorModal(false)}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  aria-busy={isLoading}
                  className="bg-primary-600 text-white px-5 py-2 text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
                >
                  {isLoading ? '保存中...' : editingTemplateId ? '保存修改' : '创建模板'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TemplatesPage;
