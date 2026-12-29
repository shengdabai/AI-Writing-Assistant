import type {
  Achievement,
  Category,
  ContentType,
  Generation,
  GenerationParams,
  Template,
  UsageStats,
  User,
  UserSettings,
} from '../types';

export type ApiErrorCode =
  | 'OFFLINE'
  | 'ABORTED'
  | 'UNAUTHORIZED'
  | 'PERMISSION_DENIED'
  | 'MODERATION_BLOCKED'
  | 'BYOK_NOT_ALLOWED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'BILLING_NOT_CONFIGURED'
  | 'VALIDATION_ERROR'
  | 'SERVER_ERROR';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly data?: unknown;

  constructor(message: string, status: number, code: ApiErrorCode, data?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const TOKEN_STORAGE_KEY = 'ai_writing_auth_token';
const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '/api';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

interface BackendUser {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  plan: 'free' | 'premium';
  usage_count: number;
  created_at: string;
  updated_at: string;
}

interface BackendTemplate {
  id: string;
  user_id?: string;
  category_id: string;
  category?: string;
  name: string;
  description: string;
  prompt_template: string;
  default_parameters: GenerationParams;
  is_public: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

interface BackendHistoryRecord {
  id: string;
  user_id: string;
  template_id?: string;
  content_type: ContentType;
  title?: string;
  prompt?: string;
  input_text?: string;
  generated_content: string;
  parameters: GenerationParams;
  word_count?: number;
  is_favorite?: boolean;
  created_at: string;
}

const CATEGORY_TO_TYPE: Record<string, ContentType> = {
  '1': 'article',
  '2': 'report',
  '3': 'email',
  '4': 'social',
};

const CATEGORY_NAMES: Record<string, string> = {
  '1': '文章写作',
  '2': '商务报告',
  '3': '邮件沟通',
  '4': '社交媒体',
};

function mapUser(u: BackendUser): User {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatar_url,
    plan: u.plan,
    usageCount: u.usage_count ?? 0,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

function mapTemplate(t: BackendTemplate): Template {
  return {
    id: t.id,
    userId: t.user_id,
    categoryId: t.category_id,
    name: t.name,
    description: t.description,
    category: t.category || CATEGORY_NAMES[t.category_id] || '文章写作',
    contentType: CATEGORY_TO_TYPE[t.category_id] || 'article',
    promptTemplate: t.prompt_template,
    defaultParams: t.default_parameters,
    isPublic: t.is_public,
    usageCount: t.usage_count ?? 0,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  };
}

function mapHistoryRecord(r: BackendHistoryRecord): Generation {
  return {
    id: r.id,
    userId: r.user_id,
    templateId: r.template_id,
    contentType: r.content_type,
    title: r.title,
    prompt: r.prompt || r.input_text || r.title || '',
    generatedContent: r.generated_content,
    parameters: r.parameters,
    wordCount: r.word_count ?? r.generated_content.length,
    isFavorite: Boolean(r.is_favorite),
    createdAt: r.created_at,
  };
}

function resolveErrorCode(status: number, errorField?: string): ApiErrorCode {
  if (errorField === 'MODERATION_BLOCKED') return 'MODERATION_BLOCKED';
  if (errorField === 'BYOK_NOT_ALLOWED') return 'BYOK_NOT_ALLOWED';
  if (errorField === 'BILLING_NOT_CONFIGURED') return 'BILLING_NOT_CONFIGURED';
  if (errorField === 'MODERATION_UNAVAILABLE' || errorField === 'AI_SERVICE_UNAVAILABLE') {
    return 'SERVICE_UNAVAILABLE';
  }
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'PERMISSION_DENIED';
  if (status === 422) return 'MODERATION_BLOCKED';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 503) return 'SERVICE_UNAVAILABLE';
  if (status === 400 || status === 409) return 'VALIDATION_ERROR';
  return 'SERVER_ERROR';
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    signal?: AbortSignal;
    auth?: boolean;
  } = {}
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiClientError('当前处于离线状态，请检查网络连接后重试。', 0, 'OFFLINE');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.auth !== false) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('操作已取消，您的输入和草稿已保留。', 0, 'ABORTED');
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError('操作已取消，您的输入和草稿已保留。', 0, 'ABORTED');
    }
    throw new ApiClientError('无法连接到后端服务，请检查网络或确认 API 服务已启动。', 0, 'OFFLINE');
  }

  let payload: { success?: boolean; data?: T; message?: string; error?: string } | null = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok || (payload && payload.success === false)) {
    const code = resolveErrorCode(response.status, payload?.error);
    const defaultMessages: Record<ApiErrorCode, string> = {
      OFFLINE: '当前网络不可用，请稍后重试。',
      ABORTED: '操作已取消。',
      UNAUTHORIZED: '请先登录您的账户以使用此功能。',
      PERMISSION_DENIED: '权限不足，无权执行此操作。',
      MODERATION_BLOCKED: '内容未通过安全审核策略，请修改后重试。',
      BYOK_NOT_ALLOWED: '不支持客户端自定义 API Key 或端点。',
      RATE_LIMITED: '请求过于频繁或已达当日免费配额上限，请稍后再试或升级套餐。',
      SERVICE_UNAVAILABLE: '服务端当前暂不可用，请稍后重试。',
      BILLING_NOT_CONFIGURED: '在线实时结账暂未开启，请通过官方结账链接订阅。',
      VALIDATION_ERROR: '请求参数有误，请检查输入内容。',
      SERVER_ERROR: '服务器处理失败，请稍后重试。',
    };
    throw new ApiClientError(
      payload?.message || defaultMessages[code],
      response.status,
      code,
      payload?.data
    );
  }

  if (!payload) {
    throw new ApiClientError('后端返回了非预期响应格式，请确认 API 服务可用。', response.status, 'SERVICE_UNAVAILABLE');
  }

  return payload.data as T;
}

export const apiClient = {
  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const data = await apiRequest<{ user: BackendUser; token: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    setStoredToken(data.token);
    return { user: mapUser(data.user), token: data.token };
  },

  async register(name: string, email: string, password: string): Promise<{ user: User; token: string }> {
    const data = await apiRequest<{ user: BackendUser; token: string }>('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      auth: false,
    });
    setStoredToken(data.token);
    return { user: mapUser(data.user), token: data.token };
  },

  async verifySession(): Promise<User> {
    const data = await apiRequest<{ user: BackendUser }>('/auth/verify');
    return mapUser(data.user);
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session even if server unreachable
    } finally {
      setStoredToken(null);
    }
  },

  async generateContent(
    payload: {
      type: ContentType;
      prompt: string;
      parameters: GenerationParams;
      templateId?: string;
    },
    signal?: AbortSignal
  ): Promise<{ content: string; wordCount: number; generationId: string }> {
    const data = await apiRequest<{
      content: string;
      word_count: number;
      generation_id: string;
    }>('/content/generate', {
      method: 'POST',
      body: {
        type: payload.type,
        prompt: payload.prompt,
        parameters: payload.parameters,
        ...(payload.templateId ? { template_id: payload.templateId } : {}),
      },
      signal,
    });
    return {
      content: data.content,
      wordCount: data.word_count,
      generationId: data.generation_id,
    };
  },

  async regenerateContent(
    id: string,
    signal?: AbortSignal
  ): Promise<{ content: string; wordCount: number; generationId: string }> {
    const data = await apiRequest<{
      content: string;
      word_count: number;
      generation_id: string;
    }>(`/content/regenerate/${encodeURIComponent(id)}`, {
      method: 'POST',
      signal,
    });
    return {
      content: data.content,
      wordCount: data.word_count,
      generationId: data.generation_id,
    };
  },

  async getContentStats(): Promise<UsageStats> {
    const data = await apiRequest<{
      total_generations: number;
      total_words: number;
      favorite_count: number;
      most_used_type: ContentType;
      daily_usage: Array<{ date: string; count: number }>;
      type_distribution: Array<{ type: ContentType; count: number; percentage: number }>;
    }>('/content/stats');
    return {
      totalGenerations: data.total_generations,
      totalWords: data.total_words,
      favoriteCount: data.favorite_count,
      mostUsedType: data.most_used_type,
      dailyUsage: data.daily_usage,
      typeDistribution: data.type_distribution,
    };
  },

  async getCategories(): Promise<Category[]> {
    const data = await apiRequest<
      Array<{ id: string; name: string; description: string; icon: string; sort_order: number }>
    >('/templates/categories');
    return data.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      icon: c.icon,
      sortOrder: c.sort_order,
    }));
  },

  async getTemplates(): Promise<Template[]> {
    const data = await apiRequest<BackendTemplate[]>('/templates?limit=100');
    return data.map(mapTemplate);
  },

  async createTemplate(payload: {
    name: string;
    description: string;
    categoryId: string;
    promptTemplate: string;
    defaultParams: GenerationParams;
    isPublic: boolean;
  }): Promise<Template> {
    const data = await apiRequest<BackendTemplate>('/templates', {
      method: 'POST',
      body: {
        name: payload.name,
        description: payload.description,
        category_id: payload.categoryId,
        prompt_template: payload.promptTemplate,
        default_parameters: payload.defaultParams,
        is_public: payload.isPublic,
      },
    });
    return mapTemplate(data);
  },

  async updateTemplate(
    id: string,
    payload: {
      name?: string;
      description?: string;
      categoryId?: string;
      promptTemplate?: string;
      defaultParams?: GenerationParams;
      isPublic?: boolean;
    }
  ): Promise<Template> {
    const data = await apiRequest<BackendTemplate>(`/templates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.categoryId !== undefined ? { category_id: payload.categoryId } : {}),
        ...(payload.promptTemplate !== undefined ? { prompt_template: payload.promptTemplate } : {}),
        ...(payload.defaultParams !== undefined ? { default_parameters: payload.defaultParams } : {}),
        ...(payload.isPublic !== undefined ? { is_public: payload.isPublic } : {}),
      },
    });
    return mapTemplate(data);
  },

  async deleteTemplate(id: string): Promise<void> {
    await apiRequest(`/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async getHistory(): Promise<Generation[]> {
    const data = await apiRequest<BackendHistoryRecord[]>('/history?limit=100');
    return data.map(mapHistoryRecord);
  },

  async updateHistory(
    id: string,
    patch: { title?: string; generatedContent?: string; isFavorite?: boolean }
  ): Promise<Generation> {
    const data = await apiRequest<BackendHistoryRecord>(`/history/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: {
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.generatedContent !== undefined
          ? { generated_content: patch.generatedContent }
          : {}),
        ...(patch.isFavorite !== undefined ? { is_favorite: patch.isFavorite } : {}),
      },
    });
    return mapHistoryRecord(data);
  },

  async deleteHistory(id: string): Promise<void> {
    await apiRequest(`/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async getAchievements(): Promise<Achievement[]> {
    const data = await apiRequest<{
      achievements: Array<{
        id: string;
        name: string;
        description: string;
        icon: string;
        condition: string;
        earned: boolean;
        earned_at: string | null;
      }>;
    }>('/user/achievements');
    return data.achievements.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      icon: a.icon,
      condition: a.condition,
      unlockedAt: a.earned && a.earned_at ? a.earned_at : undefined,
    }));
  },

  async updateProfile(payload: { name?: string; avatarUrl?: string }): Promise<User> {
    const data = await apiRequest<BackendUser>('/user/profile', {
      method: 'PUT',
      body: {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.avatarUrl !== undefined ? { avatar_url: payload.avatarUrl } : {}),
      },
    });
    return mapUser(data);
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest('/user/password', {
      method: 'PUT',
      body: { current_password: currentPassword, new_password: newPassword },
    });
  },

  async getSettings(): Promise<UserSettings> {
    return apiRequest<UserSettings>('/user/settings');
  },

  async updateSettings(settings: Partial<UserSettings>): Promise<UserSettings> {
    return apiRequest<UserSettings>('/user/settings', {
      method: 'PUT',
      body: settings,
    });
  },

  async createCheckout(
    plan: 'pro' | 'team',
    billingCycle: 'monthly' | 'yearly'
  ): Promise<{
    status: string;
    checkout_url: string;
    support_email?: string;
  }> {
    return apiRequest<{
      status: string;
      checkout_url: string;
      support_email?: string;
    }>('/billing/checkout', {
      method: 'POST',
      body: { plan, billing_cycle: billingCycle },
    });
  },
};
