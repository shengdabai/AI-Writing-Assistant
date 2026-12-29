import type { ContentType, GenerationParams, GenerationRecord } from '../types/index.js';

export interface StoredGenerationRecord extends GenerationRecord {
  prompt: string;
  word_count: number;
  is_favorite: boolean;
  is_seed?: boolean;
}

const initialSeedRecords: StoredGenerationRecord[] = [
  {
    id: '1',
    user_id: 'user1',
    content_type: 'article',
    title: '人工智能的发展趋势',
    prompt: '请分析人工智能在未来十年的发展趋势',
    input_text: '请分析人工智能在未来十年的发展趋势',
    generated_content:
      '人工智能作为21世纪最重要的技术革命之一，正在深刻改变着我们的生活和工作方式。在未来十年，AI技术将在以下几个方面实现重大突破：\n\n1. **机器学习算法的优化**\n深度学习、强化学习等算法将更加成熟，模型的准确性和效率将显著提升。\n\n2. **自然语言处理的进步**\n大语言模型将变得更加智能，能够更好地理解和生成人类语言。\n\n3. **计算机视觉的应用扩展**\n图像识别、视频分析等技术将在医疗、安防、自动驾驶等领域得到广泛应用。\n\n4. **边缘计算与AI的结合**\nAI模型将更多地部署在边缘设备上，实现实时、低延迟的智能处理。\n\n5. **AI伦理和安全的重视**\n随着AI技术的普及，相关的伦理规范和安全标准将更加完善。\n\n总的来说，未来十年将是AI技术快速发展和广泛应用的黄金时期。',
    parameters: {
      length: 'long',
      tone: 'professional',
      audience: 'general',
      language: 'zh',
    },
    template_id: '1',
    word_count: 344,
    is_favorite: false,
    is_seed: true,
    created_at: '2026-01-20T14:30:00Z',
    updated_at: '2026-01-20T14:30:00Z',
  },
  {
    id: '2',
    user_id: 'user1',
    content_type: 'email',
    title: '产品发布邮件',
    prompt: '新产品AI写作助手即将发布，需要给用户发送邮件',
    input_text: '新产品AI写作助手即将发布，需要给用户发送邮件',
    generated_content:
      '亲爱的用户，\n\n我们很高兴地宣布，全新升级的AI写作助手现已发布！\n\n**产品亮点**\n• 智能内容生成，支持多种文体与语调\n• 专业模板库，覆盖常见写作场景\n• 多格式纯净导出与草稿保护\n\n感谢您的支持！\n\nAI写作助手团队',
    parameters: {
      length: 'medium',
      tone: 'friendly',
      audience: 'marketing',
      language: 'zh',
    },
    template_id: '4',
    word_count: 112,
    is_favorite: false,
    is_seed: true,
    created_at: '2026-01-19T16:45:00Z',
    updated_at: '2026-01-19T16:45:00Z',
  },
  {
    id: '3',
    user_id: 'user1',
    content_type: 'social',
    title: '社交媒体推广文案',
    prompt: '为AI写作助手创作一条社交媒体推广文案',
    input_text: '为AI写作助手创作一条社交媒体推广文案',
    generated_content:
      '写作灵感枯竭？AI写作助手帮你高效破题！\n\n支持文章、报告、邮件、社媒四种核心文体，搭配多语调与自定义模板，快速整理结构化初稿。\n\n#AI写作 #内容创作 #效率工具',
    parameters: {
      length: 'short',
      tone: 'casual',
      audience: 'general',
      language: 'zh',
    },
    template_id: '6',
    word_count: 85,
    is_favorite: false,
    is_seed: true,
    created_at: '2026-01-18T10:20:00Z',
    updated_at: '2026-01-18T10:20:00Z',
  },
  {
    id: '4',
    user_id: 'user1',
    content_type: 'report',
    title: '市场分析报告',
    prompt: '分析AI写作工具市场的现状和前景',
    input_text: '分析AI写作工具市场的现状和前景',
    generated_content:
      '# AI写作工具市场分析报告\n\n## 执行摘要\n\nAI写作工具正从通用问答向结构化写作工作流演进，核心驱动力包括内容产能需求提升与安全合规标准完善。\n\n## 结论\n\n产品差异化、可控的输出质量与端到端内容安全审核将成为长期竞争壁垒。',
    parameters: {
      length: 'long',
      tone: 'professional',
      audience: 'professional',
      language: 'zh',
    },
    template_id: '3',
    word_count: 116,
    is_favorite: false,
    is_seed: true,
    created_at: '2026-01-17T09:15:00Z',
    updated_at: '2026-01-17T09:15:00Z',
  },
  {
    id: '5',
    user_id: 'user1',
    content_type: 'article',
    title: '远程工作的优势与挑战',
    prompt: '写一篇关于远程工作利弊的文章',
    input_text: '写一篇关于远程工作利弊的文章',
    generated_content:
      '# 远程工作：机遇与挑战并存的新时代工作模式\n\n远程与混合办公提升了协作灵活性与时间自主权，同时也对异步沟通文档与信息边界提出了更高要求。建立清晰目标与书面协作习惯，是团队稳健运转的关键。',
    parameters: {
      length: 'long',
      tone: 'professional',
      audience: 'general',
      language: 'zh',
    },
    template_id: '2',
    word_count: 96,
    is_favorite: false,
    is_seed: true,
    created_at: '2026-01-16T13:25:00Z',
    updated_at: '2026-01-16T13:25:00Z',
  },
];

export interface CreateStoredGenerationInput {
  id: string;
  user_id: string;
  template_id?: string;
  content_type: ContentType;
  prompt: string;
  generated_content: string;
  parameters: GenerationParams;
  title?: string;
  created_at?: string;
}

/**
 * Unified single-source-of-truth in-memory store shared across
 * content generation, history management, and user analytics.
 */
export function createContentStore() {
  const records: StoredGenerationRecord[] = initialSeedRecords.map((r) => ({ ...r }));

  return {
    listByUser(userId: string): StoredGenerationRecord[] {
      return records.filter((r) => r.user_id === userId);
    },

    listLiveByUser(userId: string): StoredGenerationRecord[] {
      return records.filter((r) => r.user_id === userId && !r.is_seed);
    },

    countTodayByUser(userId: string, now = new Date()): number {
      const todayKey = now.toISOString().split('T')[0];
      return records.filter(
        (r) => r.user_id === userId && !r.is_seed && r.created_at.split('T')[0] === todayKey
      ).length;
    },

    findByIdForUser(id: string, userId: string): StoredGenerationRecord | undefined {
      return records.find((r) => r.id === id && r.user_id === userId);
    },

    add(input: CreateStoredGenerationInput): StoredGenerationRecord {
      const nowIso = input.created_at || new Date().toISOString();
      const trimmedPrompt = input.prompt.trim();
      const defaultTitle =
        trimmedPrompt.length > 48 ? `${trimmedPrompt.slice(0, 48)}...` : trimmedPrompt || '未命名内容';
      const record: StoredGenerationRecord = {
        id: input.id,
        user_id: input.user_id,
        template_id: input.template_id,
        content_type: input.content_type,
        title: (input.title || defaultTitle).trim(),
        prompt: trimmedPrompt,
        input_text: trimmedPrompt,
        generated_content: input.generated_content,
        parameters: input.parameters,
        word_count: input.generated_content.length,
        is_favorite: false,
        is_seed: false,
        created_at: nowIso,
        updated_at: nowIso,
      };
      records.push(record);
      return record;
    },

    update(
      id: string,
      userId: string,
      patch: Partial<Pick<StoredGenerationRecord, 'title' | 'generated_content' | 'is_favorite'>>
    ): StoredGenerationRecord | null {
      const index = records.findIndex((r) => r.id === id && r.user_id === userId);
      if (index === -1) return null;
      const existing = records[index];
      const nextContent = patch.generated_content ?? existing.generated_content;
      const updated: StoredGenerationRecord = {
        ...existing,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.generated_content !== undefined
          ? { generated_content: nextContent, word_count: nextContent.length }
          : {}),
        ...(patch.is_favorite !== undefined ? { is_favorite: patch.is_favorite } : {}),
        updated_at: new Date().toISOString(),
      };
      records[index] = updated;
      return updated;
    },

    deleteOne(id: string, userId: string): boolean {
      const index = records.findIndex((r) => r.id === id && r.user_id === userId);
      if (index === -1) return false;
      records.splice(index, 1);
      return true;
    },

    deleteMany(ids: string[], userId: string): { deletedCount: number; invalidIds: string[] } {
      const userRecordIds = new Set(
        records.filter((r) => r.user_id === userId).map((r) => r.id)
      );
      const invalidIds = ids.filter((id) => !userRecordIds.has(id));
      if (invalidIds.length > 0) {
        return { deletedCount: 0, invalidIds };
      }

      const idSet = new Set(ids);
      let deletedCount = 0;
      for (let i = records.length - 1; i >= 0; i--) {
        if (records[i].user_id === userId && idSet.has(records[i].id)) {
          records.splice(i, 1);
          deletedCount++;
        }
      }
      return { deletedCount, invalidIds: [] };
    },

    deleteAllForUser(userId: string): void {
      for (let i = records.length - 1; i >= 0; i--) {
        if (records[i].user_id === userId) {
          records.splice(i, 1);
        }
      }
    },
  };
}

export const contentStore = createContentStore();
