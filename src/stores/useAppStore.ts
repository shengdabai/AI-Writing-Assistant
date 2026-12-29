import { create } from 'zustand';
import {
  Achievement,
  Category,
  ContentType,
  Generation,
  GenerationParams,
  SearchFilters,
  Template,
  UsageStats,
  User,
  UserSettings,
} from '../types';
import {
  apiClient,
  ApiClientError,
  ApiErrorCode,
  getStoredToken,
  setStoredToken,
} from '../lib/api';

// Built-in public starter categories & templates for guest preview before sign-in
const STARTER_CATEGORIES: Category[] = [
  { id: '1', name: '文章写作', description: '新闻文章、博客文章、学术文章等', icon: 'FileText', sortOrder: 1 },
  { id: '2', name: '商务报告', description: '商业分析、项目报告、总结报告等', icon: 'BarChart3', sortOrder: 2 },
  { id: '3', name: '邮件沟通', description: '商务邮件、营销邮件、客服邮件等', icon: 'Mail', sortOrder: 3 },
  { id: '4', name: '社交媒体', description: '微博文案、朋友圈、广告文案等', icon: 'Share2', sortOrder: 4 },
];

const STARTER_TEMPLATES: Template[] = [
  {
    id: '1',
    categoryId: '1',
    name: '新闻文章模板',
    description: '适用于新闻报道和时事分析的专业模板',
    category: '文章写作',
    contentType: 'article',
    promptTemplate: '请写一篇关于{topic}的新闻文章，要求客观、准确、有新闻价值。文章应包含背景介绍、事件经过、影响分析和相关评论。',
    defaultParams: { length: 'medium', tone: 'formal', audience: 'general', language: 'zh' },
    isPublic: true,
    usageCount: 156,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: '2',
    categoryId: '1',
    name: '博客文章模板',
    description: '个人博客和技术文章的写作模板',
    category: '文章写作',
    contentType: 'article',
    promptTemplate: '请写一篇关于{topic}的博客文章，语调轻松友好，包含个人见解和实用建议。',
    defaultParams: { length: 'medium', tone: 'casual', audience: 'general', language: 'zh' },
    isPublic: true,
    usageCount: 203,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: '3',
    categoryId: '2',
    name: '商业分析报告模板',
    description: '专业的商业分析报告格式模板',
    category: '商务报告',
    contentType: 'report',
    promptTemplate: '请撰写一份关于{topic}的商业分析报告，包含市场分析、竞争分析、SWOT分析和战略建议。',
    defaultParams: { length: 'long', tone: 'professional', audience: 'professional', language: 'zh' },
    isPublic: true,
    usageCount: 89,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: '4',
    categoryId: '3',
    name: '营销邮件模板',
    description: '高转化率的营销邮件写作模板',
    category: '邮件沟通',
    contentType: 'email',
    promptTemplate: '请写一封关于{product}的营销邮件，要有吸引力的标题、清晰的价值主张和明确的行动号召。',
    defaultParams: { length: 'medium', tone: 'friendly', audience: 'marketing', language: 'zh' },
    isPublic: true,
    usageCount: 234,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: '5',
    categoryId: '3',
    name: '商务邮件模板',
    description: '正式商务沟通邮件模板',
    category: '邮件沟通',
    contentType: 'email',
    promptTemplate: '请写一封关于{topic}的正式商务邮件，语调专业礼貌，结构清晰。',
    defaultParams: { length: 'medium', tone: 'formal', audience: 'professional', language: 'zh' },
    isPublic: true,
    usageCount: 167,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: '6',
    categoryId: '4',
    name: '社交媒体文案模板',
    description: '吸引眼球的社交媒体内容模板',
    category: '社交媒体',
    contentType: 'social',
    promptTemplate: '请为{brand}创作一条社交媒体文案，要求有趣、有互动性，能够引起用户关注和分享。',
    defaultParams: { length: 'short', tone: 'casual', audience: 'general', language: 'zh' },
    isPublic: true,
    usageCount: 312,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-15T10:00:00Z',
  },
];

let activeAbortController: AbortController | null = null;

function extractError(err: unknown, fallback: string): { message: string; code: ApiErrorCode } {
  if (err instanceof ApiClientError) {
    return { message: err.message, code: err.code };
  }
  if (err instanceof Error) {
    return { message: err.message || fallback, code: 'SERVER_ERROR' };
  }
  return { message: fallback, code: 'SERVER_ERROR' };
}

interface AppStore {
  // 用户状态
  user: User | null;
  isAuthenticated: boolean;
  authChecked: boolean;

  // 内容生成状态
  currentGeneration: Generation | null;
  isGenerating: boolean;
  wasInterrupted: boolean;

  // 数据状态
  templates: Template[];
  categories: Category[];
  history: Generation[];
  usageStats: UsageStats | null;
  achievements: Achievement[];
  settings: UserSettings | null;

  // UI状态
  isLoading: boolean;
  error: string | null;
  errorCode: ApiErrorCode | null;
  searchFilters: SearchFilters;

  // 用户操作
  setUser: (user: User | null) => void;
  verifySession: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;

  // 内容生成操作
  generateContent: (
    type: ContentType,
    prompt: string,
    params: GenerationParams,
    templateId?: string
  ) => Promise<Generation | null>;
  regenerateContent: (generationId: string) => Promise<Generation | null>;
  cancelGeneration: () => void;
  setCurrentGeneration: (generation: Generation | null) => void;

  // 模板操作
  loadTemplates: () => Promise<void>;
  loadCategories: () => Promise<void>;
  createTemplate: (payload: {
    name: string;
    description: string;
    categoryId: string;
    promptTemplate: string;
    defaultParams: GenerationParams;
    isPublic: boolean;
  }) => Promise<Template | null>;
  updateTemplate: (
    id: string,
    payload: {
      name?: string;
      description?: string;
      categoryId?: string;
      promptTemplate?: string;
      defaultParams?: GenerationParams;
      isPublic?: boolean;
    }
  ) => Promise<Template | null>;
  deleteTemplate: (id: string) => Promise<boolean>;

  // 历史与个人中心操作
  loadHistory: () => Promise<void>;
  loadUsageStats: () => Promise<void>;
  loadAchievements: () => Promise<void>;
  loadSettings: () => Promise<void>;
  updateProfile: (payload: { name?: string; avatarUrl?: string }) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  updateSettings: (settings: Partial<UserSettings>) => Promise<boolean>;

  // 历史记录操作
  toggleFavorite: (generationId: string) => Promise<void>;
  deleteGeneration: (generationId: string) => Promise<void>;

  // 搜索和过滤
  setSearchFilters: (filters: SearchFilters) => void;
  getFilteredHistory: () => Generation[];

  // UI操作
  setLoading: (loading: boolean) => void;
  setError: (error: string | null, code?: ApiErrorCode | null) => void;
  clearError: () => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  // 真实默认未登录状态（无伪造高级用户）
  user: null,
  isAuthenticated: false,
  authChecked: false,

  currentGeneration: null,
  isGenerating: false,
  wasInterrupted: false,

  templates: STARTER_TEMPLATES,
  categories: STARTER_CATEGORIES,
  history: [],
  usageStats: null,
  achievements: [],
  settings: null,

  isLoading: false,
  error: null,
  errorCode: null,
  searchFilters: {},

  setUser: (user) => set({ user, isAuthenticated: Boolean(user) }),

  verifySession: async () => {
    const token = getStoredToken();
    if (!token) {
      set({ user: null, isAuthenticated: false, authChecked: true });
      return;
    }
    try {
      const user = await apiClient.verifySession();
      set({ user, isAuthenticated: true, authChecked: true });
    } catch {
      setStoredToken(null);
      set({ user: null, isAuthenticated: false, authChecked: true });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const { user } = await apiClient.login(email, password);
      set({ user, isAuthenticated: true, authChecked: true, isLoading: false });
      return true;
    } catch (err) {
      const { message, code } = extractError(err, '登录失败，请重试');
      set({ error: message, errorCode: code, isLoading: false });
      return false;
    }
  },

  register: async (name, email, password) => {
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const { user } = await apiClient.register(name, email, password);
      set({ user, isAuthenticated: true, authChecked: true, isLoading: false });
      return true;
    } catch (err) {
      const { message, code } = extractError(err, '注册失败，请重试');
      set({ error: message, errorCode: code, isLoading: false });
      return false;
    }
  },

  logout: async () => {
    activeAbortController?.abort();
    activeAbortController = null;
    await apiClient.logout();
    set({
      user: null,
      isAuthenticated: false,
      currentGeneration: null,
      history: [],
      usageStats: null,
      achievements: [],
      settings: null,
      templates: STARTER_TEMPLATES,
      error: null,
      errorCode: null,
      isGenerating: false,
    });
  },

  generateContent: async (type, prompt, params, templateId) => {
    if (!get().isAuthenticated) {
      set({
        error: '请先登录后再调用服务端 AI 内容生成。',
        errorCode: 'UNAUTHORIZED',
      });
      return null;
    }

    activeAbortController?.abort();
    const controller = new AbortController();
    activeAbortController = controller;

    set({ isGenerating: true, wasInterrupted: false, error: null, errorCode: null });

    try {
      const response = await apiClient.generateContent(
        { type, prompt, parameters: params, templateId },
        controller.signal
      );

      const generation: Generation = {
        id: response.generationId,
        userId: get().user?.id || '',
        templateId,
        contentType: type,
        prompt,
        generatedContent: response.content,
        parameters: params,
        wordCount: response.wordCount,
        isFavorite: false,
        createdAt: new Date().toISOString(),
      };

      set((state) => ({
        currentGeneration: generation,
        history: [generation, ...state.history],
        user: state.user
          ? { ...state.user, usageCount: state.user.usageCount + 1 }
          : state.user,
        isGenerating: false,
        wasInterrupted: false,
      }));

      return generation;
    } catch (err) {
      const { message, code } = extractError(err, '内容生成失败，请重试');
      set({
        error: message,
        errorCode: code,
        isGenerating: false,
        wasInterrupted: code === 'ABORTED',
      });
      return null;
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  },

  regenerateContent: async (generationId) => {
    if (!get().isAuthenticated) {
      set({
        error: '请先登录后再重新生成内容。',
        errorCode: 'UNAUTHORIZED',
      });
      return null;
    }

    activeAbortController?.abort();
    const controller = new AbortController();
    activeAbortController = controller;

    set({ isGenerating: true, wasInterrupted: false, error: null, errorCode: null });

    try {
      const response = await apiClient.regenerateContent(generationId, controller.signal);
      const prev = get().currentGeneration;
      const generation: Generation = {
        id: response.generationId,
        userId: get().user?.id || '',
        templateId: prev?.templateId,
        contentType: prev?.contentType || 'article',
        prompt: prev?.prompt || '',
        generatedContent: response.content,
        parameters: prev?.parameters || {
          length: 'medium',
          tone: 'professional',
          audience: 'general',
          language: 'zh',
        },
        wordCount: response.wordCount,
        isFavorite: false,
        createdAt: new Date().toISOString(),
      };

      set((state) => ({
        currentGeneration: generation,
        history: [generation, ...state.history],
        user: state.user
          ? { ...state.user, usageCount: state.user.usageCount + 1 }
          : state.user,
        isGenerating: false,
        wasInterrupted: false,
      }));

      return generation;
    } catch (err) {
      const { message, code } = extractError(err, '重新生成失败，请重试');
      set({
        error: message,
        errorCode: code,
        isGenerating: false,
        wasInterrupted: code === 'ABORTED',
      });
      return null;
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  },

  cancelGeneration: () => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
      set({
        isGenerating: false,
        wasInterrupted: true,
        error: '已取消本次生成，您的提示词和草稿已保留。',
        errorCode: 'ABORTED',
      });
    }
  },

  setCurrentGeneration: (generation) => set({ currentGeneration: generation }),

  loadTemplates: async () => {
    if (!get().isAuthenticated) {
      set({ templates: STARTER_TEMPLATES, isLoading: false });
      return;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const templates = await apiClient.getTemplates();
      set({ templates, isLoading: false });
    } catch (err) {
      const { message, code } = extractError(err, '加载模板失败');
      set({ error: message, errorCode: code, isLoading: false });
    }
  },

  loadCategories: async () => {
    if (!get().isAuthenticated) {
      set({ categories: STARTER_CATEGORIES });
      return;
    }
    try {
      const categories = await apiClient.getCategories();
      set({ categories });
    } catch {
      set({ categories: STARTER_CATEGORIES });
    }
  },

  createTemplate: async (payload) => {
    if (!get().isAuthenticated) {
      set({ error: '请先登录后再创建自定义模板。', errorCode: 'UNAUTHORIZED' });
      return null;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const created = await apiClient.createTemplate(payload);
      set((state) => ({
        templates: [created, ...state.templates],
        isLoading: false,
      }));
      return created;
    } catch (err) {
      const { message, code } = extractError(err, '创建模板失败');
      set({ error: message, errorCode: code, isLoading: false });
      return null;
    }
  },

  updateTemplate: async (id, payload) => {
    if (!get().isAuthenticated) {
      set({ error: '请先登录后再编辑模板。', errorCode: 'UNAUTHORIZED' });
      return null;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const updated = await apiClient.updateTemplate(id, payload);
      set((state) => ({
        templates: state.templates.map((t) => (t.id === id ? updated : t)),
        isLoading: false,
      }));
      return updated;
    } catch (err) {
      const { message, code } = extractError(err, '更新模板失败');
      set({ error: message, errorCode: code, isLoading: false });
      return null;
    }
  },

  deleteTemplate: async (id) => {
    if (!get().isAuthenticated) {
      set({ error: '请先登录后再删除模板。', errorCode: 'UNAUTHORIZED' });
      return false;
    }
    try {
      await apiClient.deleteTemplate(id);
      set((state) => ({
        templates: state.templates.filter((t) => t.id !== id),
      }));
      return true;
    } catch (err) {
      const { message, code } = extractError(err, '删除模板失败');
      set({ error: message, errorCode: code });
      return false;
    }
  },

  loadHistory: async () => {
    if (!get().isAuthenticated) {
      set({ history: [], isLoading: false });
      return;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const history = await apiClient.getHistory();
      set({ history, isLoading: false });
    } catch (err) {
      const { message, code } = extractError(err, '加载历史记录失败');
      set({ error: message, errorCode: code, isLoading: false });
    }
  },

  loadUsageStats: async () => {
    if (!get().isAuthenticated) {
      set({ usageStats: null });
      return;
    }
    try {
      const usageStats = await apiClient.getContentStats();
      set({ usageStats });
    } catch (err) {
      const { message, code } = extractError(err, '加载使用统计失败');
      set({ error: message, errorCode: code });
    }
  },

  loadAchievements: async () => {
    if (!get().isAuthenticated) {
      set({ achievements: [] });
      return;
    }
    try {
      const achievements = await apiClient.getAchievements();
      set({ achievements });
    } catch (err) {
      const { message, code } = extractError(err, '加载成就失败');
      set({ error: message, errorCode: code });
    }
  },

  loadSettings: async () => {
    if (!get().isAuthenticated) {
      set({ settings: null });
      return;
    }
    try {
      const settings = await apiClient.getSettings();
      set({ settings });
    } catch (err) {
      const { message, code } = extractError(err, '加载用户设置失败');
      set({ error: message, errorCode: code });
    }
  },

  updateProfile: async (payload) => {
    if (!get().isAuthenticated) {
      set({ error: '请先登录', errorCode: 'UNAUTHORIZED' });
      return false;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const updated = await apiClient.updateProfile(payload);
      set({ user: updated, isLoading: false });
      return true;
    } catch (err) {
      const { message, code } = extractError(err, '更新个人资料失败');
      set({ error: message, errorCode: code, isLoading: false });
      return false;
    }
  },

  changePassword: async (currentPassword, newPassword) => {
    if (!get().isAuthenticated) {
      set({ error: '请先登录', errorCode: 'UNAUTHORIZED' });
      return false;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      await apiClient.changePassword(currentPassword, newPassword);
      set({ isLoading: false });
      return true;
    } catch (err) {
      const { message, code } = extractError(err, '修改密码失败');
      set({ error: message, errorCode: code, isLoading: false });
      return false;
    }
  },

  updateSettings: async (settingsPatch) => {
    if (!get().isAuthenticated) {
      set({ error: '请先登录', errorCode: 'UNAUTHORIZED' });
      return false;
    }
    set({ isLoading: true, error: null, errorCode: null });
    try {
      const updated = await apiClient.updateSettings(settingsPatch);
      set({ settings: updated, isLoading: false });
      return true;
    } catch (err) {
      const { message, code } = extractError(err, '保存设置失败');
      set({ error: message, errorCode: code, isLoading: false });
      return false;
    }
  },

  toggleFavorite: async (generationId) => {
    const target = get().history.find((item) => item.id === generationId);
    const nextFavorite = target ? !target.isFavorite : !get().currentGeneration?.isFavorite;

    // Optimistic update
    set((state) => ({
      history: state.history.map((item) =>
        item.id === generationId ? { ...item, isFavorite: nextFavorite } : item
      ),
      currentGeneration:
        state.currentGeneration?.id === generationId
          ? { ...state.currentGeneration, isFavorite: nextFavorite }
          : state.currentGeneration,
    }));

    if (!get().isAuthenticated) return;

    try {
      await apiClient.updateHistory(generationId, { isFavorite: nextFavorite });
    } catch (err) {
      const { message, code } = extractError(err, '更新收藏状态失败');
      // Roll back on failure
      set((state) => ({
        history: state.history.map((item) =>
          item.id === generationId ? { ...item, isFavorite: !nextFavorite } : item
        ),
        currentGeneration:
          state.currentGeneration?.id === generationId
            ? { ...state.currentGeneration, isFavorite: !nextFavorite }
            : state.currentGeneration,
        error: message,
        errorCode: code,
      }));
    }
  },

  deleteGeneration: async (generationId) => {
    try {
      if (get().isAuthenticated) {
        await apiClient.deleteHistory(generationId);
      }
      set((state) => ({
        history: state.history.filter((item) => item.id !== generationId),
        currentGeneration:
          state.currentGeneration?.id === generationId ? null : state.currentGeneration,
      }));
    } catch (err) {
      const { message, code } = extractError(err, '删除记录失败');
      set({ error: message, errorCode: code });
    }
  },

  setSearchFilters: (filters) => set({ searchFilters: filters }),

  getFilteredHistory: () => {
    const { history, searchFilters } = get();
    let filtered = [...history];

    if (searchFilters.query) {
      const query = searchFilters.query.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.prompt.toLowerCase().includes(query) ||
          (item.title && item.title.toLowerCase().includes(query)) ||
          item.generatedContent.toLowerCase().includes(query)
      );
    }

    if (searchFilters.contentType) {
      filtered = filtered.filter((item) => item.contentType === searchFilters.contentType);
    }

    if (searchFilters.isFavorite !== undefined) {
      filtered = filtered.filter((item) => item.isFavorite === searchFilters.isFavorite);
    }

    return filtered;
  },

  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error, code = null) => set({ error, errorCode: code }),
  clearError: () => set({ error: null, errorCode: null }),
}));

export default useAppStore;
