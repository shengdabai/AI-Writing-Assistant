// 用户相关类型
export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  plan: 'free' | 'premium';
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

// 内容类型枚举
export type ContentType = 'article' | 'report' | 'email' | 'social';

// 生成参数接口
export interface GenerationParams {
  length: 'short' | 'medium' | 'long';
  tone: 'formal' | 'casual' | 'professional' | 'friendly';
  audience: 'general' | 'professional' | 'academic' | 'marketing';
  keywords?: string[];
  language: 'zh' | 'en';
}

// 模板接口
export interface Template {
  id: string;
  userId?: string;
  categoryId?: string;
  name: string;
  description: string;
  category: string;
  contentType: ContentType;
  promptTemplate: string;
  defaultParams: GenerationParams;
  isPublic: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

// 生成记录接口
export interface Generation {
  id: string;
  userId: string;
  templateId?: string;
  contentType: ContentType;
  title?: string;
  prompt: string;
  generatedContent: string;
  parameters: GenerationParams;
  wordCount: number;
  isFavorite: boolean;
  createdAt: string;
}

// 分类接口
export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
}

// API响应接口
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// 生成内容请求接口
export interface GenerateContentRequest {
  type: ContentType;
  templateId?: string;
  prompt: string;
  parameters: GenerationParams;
}

// 生成内容响应接口
export interface GenerateContentResponse {
  content: string;
  wordCount: number;
  generationId: string;
}

// 使用统计接口
export interface UsageStats {
  totalGenerations: number;
  totalWords: number;
  favoriteCount: number;
  mostUsedType: ContentType;
  dailyUsage: Array<{
    date: string;
    count: number;
  }>;
  typeDistribution: Array<{
    type: ContentType;
    count: number;
    percentage: number;
  }>;
}

// 成就接口
export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: string;
  unlockedAt?: string;
}

// 用户设置接口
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

// 搜索过滤器接口
export interface SearchFilters {
  query?: string;
  contentType?: ContentType;
  category?: string;
  dateRange?: {
    start: string;
    end: string;
  };
  isFavorite?: boolean;
}

// 分页接口
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// 导出选项接口
export interface ExportOptions {
  format: 'md' | 'txt' | 'html';
  includeMetadata: boolean;
  selectedIds?: string[];
}
