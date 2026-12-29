import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Heart,
  Eye,
  Edit,
  Trash2,
  Download,
  Copy,
  FileText,
  BarChart3,
  Mail,
  Share2,
  Clock,
  Lock,
  LayoutGrid,
  List,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { Generation, ContentType, SearchFilters } from '../types';

const PAGE_SIZE = 10;

/**
 * 历史记录页面
 * 展示、筛选、分页与管理真实生成历史，支持列表/网格双视图切换
 */
const HistoryPage: React.FC = () => {
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [selectedGeneration, setSelectedGeneration] = useState<Generation | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);

  const navigate = useNavigate();
  const {
    isAuthenticated,
    isLoading,
    error,
    searchFilters,
    loadHistory,
    setSearchFilters,
    getFilteredHistory,
    toggleFavorite,
    deleteGeneration,
  } = useAppStore();

  useEffect(() => {
    if (isAuthenticated !== false) {
      void loadHistory();
    }
  }, [loadHistory, isAuthenticated]);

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

  const contentTypeColors = {
    article: 'bg-blue-100 text-blue-800',
    report: 'bg-green-100 text-green-800',
    email: 'bg-purple-100 text-purple-800',
    social: 'bg-pink-100 text-pink-800',
  };

  const filteredHistory = getFilteredHistory();
  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedHistory = filteredHistory.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleSearch = (query: string) => {
    setPage(1);
    setSearchFilters({ ...searchFilters, query });
  };

  const handleFilterChange = (filters: Partial<SearchFilters>) => {
    setPage(1);
    setSearchFilters({ ...searchFilters, ...filters });
  };

  const handleSelectItem = (id: string) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedItems.length === filteredHistory.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(filteredHistory.map((item) => item.id));
    }
  };

  const handleBatchDelete = async () => {
    if (window.confirm(`确定要删除选中的 ${selectedItems.length} 项记录吗？`)) {
      for (const id of selectedItems) {
        await deleteGeneration(id);
      }
      setSelectedItems([]);
    }
  };

  const handleToggleFavorite = async (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    await toggleFavorite(id);
    setSelectedGeneration((prev) =>
      prev && prev.id === id ? { ...prev, isFavorite: !prev.isFavorite } : prev
    );
  };

  const handleDelete = async (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (window.confirm('确定要删除这条记录吗？')) {
      await deleteGeneration(id);
      if (selectedGeneration?.id === id) {
        setSelectedGeneration(null);
      }
    }
  };

  const handleEdit = (generation: Generation) => {
    navigate('/workspace', { state: { generation } });
  };

  const handleCopy = async (content: string, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(content);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  const handleExport = (generation: Generation) => {
    const blob = new Blob([generation.generatedContent], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `history-${generation.id}.txt`;
    try {
      document.body.append(link);
      link.click();
    } finally {
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 1) {
      return '今天';
    } else if (diffDays === 2) {
      return '昨天';
    } else if (diffDays <= 7) {
      return `${diffDays - 1}天前`;
    }
    return date.toLocaleDateString('zh-CN');
  };

  const HistoryItem: React.FC<{ generation: Generation; isSelected: boolean }> = ({
    generation,
    isSelected,
  }) => {
    const Icon = contentTypeIcons[generation.contentType] || FileText;

    return (
      <article
        className={`bg-white rounded-lg border p-4 transition-shadow hover:shadow-md flex flex-col justify-between ${
          isSelected ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-start space-x-3 flex-1 min-w-0">
            <input
              type="checkbox"
              aria-label={`选择记录 ${generation.prompt}`}
              checked={isSelected}
              onChange={() => handleSelectItem(generation.id)}
              className="mt-1 rounded border-gray-300 text-primary-600 focus:ring-primary-500 flex-shrink-0"
            />

            <div className="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5 text-gray-600" />
            </div>

            <button
              type="button"
              onClick={() => setSelectedGeneration(generation)}
              className="flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
            >
              <div className="flex items-center space-x-2 mb-1">
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    contentTypeColors[generation.contentType]
                  }`}
                >
                  {contentTypeNames[generation.contentType]}
                </span>
                {generation.isFavorite && (
                  <Heart className="w-3.5 h-3.5 text-red-500 fill-current" />
                )}
              </div>

              <h3 className="font-medium text-gray-900 truncate text-sm sm:text-base">
                {generation.prompt}
              </h3>

              <p className="text-xs sm:text-sm text-gray-500 line-clamp-2 mt-1">
                {generation.generatedContent}
              </p>
            </button>
          </div>

          <div className="flex items-center space-x-1 flex-shrink-0">
            <button
              type="button"
              aria-label="收藏"
              onClick={(e) => handleToggleFavorite(generation.id, e)}
              className={`p-1.5 rounded-lg transition-colors ${
                generation.isFavorite
                  ? 'text-red-600 bg-red-50 hover:bg-red-100'
                  : 'text-gray-400 hover:text-red-500 hover:bg-gray-50'
              }`}
            >
              <Heart className={`w-4 h-4 ${generation.isFavorite ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              aria-label="复制内容"
              onClick={(e) => handleCopy(generation.generatedContent, e)}
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <Copy className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="查看详情"
              onClick={() => setSelectedGeneration(generation)}
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="在工作台编辑"
              onClick={() => handleEdit(generation)}
              className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <Edit className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="删除记录"
              onClick={(e) => handleDelete(generation.id, e)}
              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1">
              <Clock className="w-3 h-3" />
              <span>{formatDate(generation.createdAt)}</span>
            </div>
            <span>{generation.wordCount} 字</span>
          </div>

          {generation.parameters?.tone && (
            <span className="px-2 py-0.5 bg-gray-100 rounded text-xs">
              {generation.parameters.tone}
            </span>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="h-full flex flex-col min-w-0">
      {/* 页面头部 */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">历史记录</h1>
            <p className="text-sm text-gray-600 mt-1">检索、编辑、导出与管理您的所有生成内容</p>
          </div>

          {selectedItems.length > 0 && (
            <div className="flex items-center space-x-3">
              <span className="text-sm text-gray-600">已选择 {selectedItems.length} 项</span>
              <button
                type="button"
                onClick={handleBatchDelete}
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors inline-flex items-center space-x-2 text-sm"
              >
                <Trash2 className="w-4 h-4" />
                <span>批量删除</span>
              </button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* 搜索和筛选 */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1 relative min-w-0">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              aria-label="搜索历史记录"
              value={searchFilters.query || ''}
              onChange={(e) => handleSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                }
              }}
              placeholder="搜索内容或提示词..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="按内容类型筛选"
              value={searchFilters.contentType || 'all'}
              onChange={(e) =>
                handleFilterChange({
                  contentType:
                    e.target.value === 'all' ? undefined : (e.target.value as ContentType),
                })
              }
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <option value="all">所有类型</option>
              <option value="article">文章写作</option>
              <option value="report">商务报告</option>
              <option value="email">邮件沟通</option>
              <option value="social">社交媒体</option>
            </select>

            <select
              aria-label="按收藏状态筛选"
              value={
                searchFilters.isFavorite === undefined
                  ? 'all'
                  : searchFilters.isFavorite
                    ? 'favorite'
                    : 'normal'
              }
              onChange={(e) =>
                handleFilterChange({
                  isFavorite:
                    e.target.value === 'all' ? undefined : e.target.value === 'favorite',
                })
              }
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <option value="all">全部内容</option>
              <option value="favorite">收藏内容</option>
              <option value="normal">普通内容</option>
            </select>
          </div>
        </div>
      </div>

      {/* 工具栏 */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-4">
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={
                  selectedItems.length === filteredHistory.length && filteredHistory.length > 0
                }
                onChange={handleSelectAll}
                className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="ml-2 text-sm text-gray-600">全选</span>
            </label>

            <span className="text-sm text-gray-600">共 {filteredHistory.length} 条记录</span>
          </div>

          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            {viewMode === 'list' ? (
              <>
                <LayoutGrid className="w-4 h-4" />
                <span>网格视图</span>
              </>
            ) : (
              <>
                <List className="w-4 h-4" />
                <span>列表视图</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 内容列表/网格 */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        {isLoading && paginatedHistory.length === 0 ? (
          <div className="flex items-center justify-center h-64" aria-busy="true">
            <div className="flex items-center gap-3 text-gray-500">
              <div className="spinner" />
              <span>正在加载历史记录...</span>
            </div>
          </div>
        ) : isAuthenticated === false && filteredHistory.length === 0 ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center max-w-sm">
              <Lock className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                需要登录以查看云端历史记录
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                历史记录受账户权限隔离保护（未登录无权限访问 401/403），登录后即可同步查看与导出。
              </p>
              <div className="flex justify-center gap-3">
                <Link
                  to="/login"
                  className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-700"
                >
                  立即登录
                </Link>
                <Link
                  to="/workspace"
                  className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50"
                >
                  前往工作台
                </Link>
              </div>
            </div>
          </div>
        ) : paginatedHistory.length > 0 ? (
          <>
            <div
              data-testid={viewMode === 'grid' ? 'history-grid' : 'history-list'}
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                  : 'space-y-4'
              }
            >
              {paginatedHistory.map((generation) => (
                <HistoryItem
                  key={generation.id}
                  generation={generation}
                  isSelected={selectedItems.includes(generation.id)}
                />
              ))}
            </div>

            {/* 分页控件 */}
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3 text-sm">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
                >
                  上一页
                </button>
                <span className="text-gray-600">
                  第 {safePage} / {totalPages} 页
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
                >
                  下一页
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <Clock className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">暂无历史记录</h3>
              <p className="text-sm text-gray-500 mb-4">在工作台生成内容后将自动归档到这里</p>
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm"
              >
                开始创作
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 详情模态框 */}
      {selectedGeneration && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-gray-200">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    {React.createElement(
                      contentTypeIcons[selectedGeneration.contentType] || FileText,
                      { className: 'w-5 h-5 text-gray-600' }
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-semibold text-gray-900 truncate">
                      {selectedGeneration.prompt}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500">
                      {contentTypeNames[selectedGeneration.contentType]} •{' '}
                      {formatDate(selectedGeneration.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 flex-shrink-0">
                  <button
                    type="button"
                    aria-label="切换收藏"
                    onClick={(event) => handleToggleFavorite(selectedGeneration.id, event)}
                    className={`p-2 rounded-lg transition-colors ${
                      selectedGeneration.isFavorite
                        ? 'text-red-600 bg-red-50 hover:bg-red-100'
                        : 'text-gray-400 hover:text-red-500 hover:bg-gray-50'
                    }`}
                  >
                    <Heart
                      className={`w-5 h-5 ${selectedGeneration.isFavorite ? 'fill-current' : ''}`}
                    />
                  </button>

                  <button
                    type="button"
                    aria-label="关闭详情"
                    onClick={() => setSelectedGeneration(null)}
                    className="text-gray-400 hover:text-gray-600 text-2xl leading-none px-1"
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-900 mb-2">生成内容</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-gray-800 leading-relaxed whitespace-pre-line text-sm sm:text-base">
                      {selectedGeneration.generatedContent}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <span className="text-xs text-gray-500">字数统计</span>
                    <p className="text-sm font-medium">{selectedGeneration.wordCount} 字</p>
                  </div>
                  <div>
                    <span className="text-xs text-gray-500">语调风格</span>
                    <p className="text-sm font-medium">{selectedGeneration.parameters.tone}</p>
                  </div>
                  <div>
                    <span className="text-xs text-gray-500">目标受众</span>
                    <p className="text-sm font-medium">{selectedGeneration.parameters.audience}</p>
                  </div>
                  <div>
                    <span className="text-xs text-gray-500">内容长度</span>
                    <p className="text-sm font-medium">{selectedGeneration.parameters.length}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 border-t border-gray-200 flex flex-wrap justify-between gap-3">
              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={(event) => handleCopy(selectedGeneration.generatedContent, event)}
                  className="flex items-center space-x-2 px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  <span>复制</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExport(selectedGeneration)}
                  className="flex items-center space-x-2 px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>导出</span>
                </button>
              </div>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setSelectedGeneration(null)}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  关闭
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleEdit(selectedGeneration);
                    setSelectedGeneration(null);
                  }}
                  className="bg-primary-600 text-white px-4 py-2 text-sm rounded-lg hover:bg-primary-700 transition-colors"
                >
                  编辑内容
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryPage;
