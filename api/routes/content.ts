import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import Anthropic from '@anthropic-ai/sdk';
import {
  GenerateContentRequest,
  GenerateContentResponse,
  ApiResponse,
  ContentType,
  GenerationParams,
} from '../types/index.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  moderateText,
  rejectByokMiddleware,
} from '../middleware/moderation.js';
import { isGenerationParams } from '../validation.js';
import { contentStore } from '../data/contentStore.js';
import { userRepository } from '../data/userRepository.js';

const router = express.Router();

export const MAX_PROMPT_LENGTH = 4000;
const VALID_TYPES: ContentType[] = ['article', 'report', 'email', 'social'];
const FREE_DAILY_LIMIT = 10;

export type ContentGeneratorFn = (
  type: ContentType,
  prompt: string,
  params: GenerationParams
) => Promise<string>;

export class ServiceUnavailableError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'AI_SERVICE_UNAVAILABLE';
  constructor(message = 'AI 内容生成服务当前未就绪，请稍后再试。') {
    super(message);
    this.name = 'ServiceUnavailableError';
  }
}

/**
 * Default AI内容生成 - 使用 Anthropic Claude API（缺少密钥时严格 fail-closed 503）
 */
const defaultGenerateAIContent: ContentGeneratorFn = async (
  type: ContentType,
  prompt: string,
  params: GenerationParams
): Promise<string> => {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || apiKey === 'your-anthropic-api-key') {
    throw new ServiceUnavailableError('AI 内容生成服务当前未就绪，请稍后再试。');
  }

  const typeNames: Record<ContentType, string> = {
    article: '文章',
    report: '报告',
    email: '邮件',
    social: '社交媒体文案',
  };

  const toneDescriptions: Record<GenerationParams['tone'], string> = {
    formal: '正式严谨',
    casual: '轻松随意',
    professional: '专业权威',
    friendly: '友好亲切',
  };

  const lengthDescriptions: Record<GenerationParams['length'], string> = {
    short: '简短精炼(300-500字)',
    medium: '适中详细(800-1200字)',
    long: '深入全面(1500-2200字)',
  };

  const systemPrompt = `你是一个专业的中文写作助手。请根据用户的要求生成高质量的${typeNames[type]}内容。
要求：
- 使用${toneDescriptions[params.tone]}的语调
- 面向${params.audience}读者
- 内容长度为${lengthDescriptions[params.length]}
- 使用Markdown格式
- 严格遵守内容安全政策，拒绝任何色情、暴力、自残或违法内容
- 内容要有深度和实用性，避免空洞的套话`;

  const keywordInstruction =
    params.keywords && params.keywords.length > 0
      ? `\n- 关键词：${params.keywords.slice(0, 10).join('、')}`
      : '';

  const userPrompt = `请为我生成一篇关于"${prompt}"的${typeNames[type]}。\n\n具体要求：\n- 语调：${toneDescriptions[params.tone]}\n- 目标受众：${params.audience}\n- 长度：${lengthDescriptions[params.length]}\n- 输出语言：${params.language === 'en' ? 'English' : '简体中文'}${keywordInstruction}\n\n请直接输出内容，不要包含解释或说明。`;

  const anthropic = new Anthropic({ apiKey });
  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const content = message.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('\n\n')
    .trim();

  if (!content) {
    throw new ServiceUnavailableError('AI 内容生成服务暂时返回空结果，请稍后再试。');
  }

  return content;
};

let activeGenerator: ContentGeneratorFn = defaultGenerateAIContent;

/**
 * Internal test hook for injecting a deterministic generator in automated tests.
 */
export function setContentGeneratorForTesting(fn: ContentGeneratorFn | null): void {
  activeGenerator = fn ?? defaultGenerateAIContent;
}

/**
 * 生成内容
 * POST /api/content/generate
 */
router.post(
  '/generate',
  authMiddleware,
  rejectByokMiddleware,
  async (req: express.Request, res: express.Response) => {
    try {
      const { type, template_id, prompt, parameters } = (req.body ?? {}) as Partial<GenerateContentRequest>;
      const userId = req.user!.id;

      // 严格参数验证
      if (typeof type !== 'string' || !VALID_TYPES.includes(type as ContentType)) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: '无效的内容类型，支持 article、report、email、social',
        } as ApiResponse);
      }

      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: '请提供有效的写作提示词',
        } as ApiResponse);
      }

      const trimmedPrompt = prompt.trim();
      if (trimmedPrompt.length > MAX_PROMPT_LENGTH) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: `提示词长度不能超过 ${MAX_PROMPT_LENGTH} 个字符`,
        } as ApiResponse);
      }

      if (template_id !== undefined && (typeof template_id !== 'string' || !template_id.trim())) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: '无效的模板ID',
        } as ApiResponse);
      }

      if (!isGenerationParams(parameters)) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: '请提供有效的生成参数（length、tone、audience、language）',
        } as ApiResponse);
      }

      // 服务端输入安全审核（含关键词与受众字段）
      const inputToModerate = [
        trimmedPrompt,
        parameters.audience,
        ...(parameters.keywords ?? []),
      ].join('\n');
      const inputVerdict = await moderateText(inputToModerate, 'input');
      if (!inputVerdict.allowed) {
        return res.status(inputVerdict.status ?? 422).json({
          success: false,
          error: inputVerdict.code ?? 'MODERATION_BLOCKED',
          message: inputVerdict.message ?? '输入内容未通过安全审核',
        } as ApiResponse);
      }

      // 免费用户每日配额检查
      if (req.user!.plan === 'free') {
        const todayCount = contentStore.countTodayByUser(userId);
        if (todayCount >= FREE_DAILY_LIMIT) {
          return res.status(429).json({
            success: false,
            error: 'QUOTA_EXCEEDED',
            message: '免费用户每日生成次数已达上限（10次/天），请升级方案获得无限生成',
          } as ApiResponse);
        }
      }

      // 调用生成服务
      const generatedContent = await activeGenerator(type as ContentType, trimmedPrompt, parameters);

      // 服务端输出安全审核（拦截模型侧越狱/违规输出，不落库）
      const outputVerdict = await moderateText(generatedContent, 'output');
      if (!outputVerdict.allowed) {
        return res.status(outputVerdict.status ?? 422).json({
          success: false,
          error: outputVerdict.code ?? 'MODERATION_BLOCKED',
          message: outputVerdict.message ?? '生成内容未通过输出安全审核',
        } as ApiResponse);
      }

      // 统一写入单一数据源并更新用户用量计数
      const saved = contentStore.add({
        id: uuidv4(),
        user_id: userId,
        template_id: template_id?.trim(),
        content_type: type as ContentType,
        prompt: trimmedPrompt,
        generated_content: generatedContent,
        parameters,
      });
      userRepository.incrementUsage(userId);

      res.json({
        success: true,
        data: {
          content: saved.generated_content,
          word_count: saved.word_count,
          generation_id: saved.id,
        } as GenerateContentResponse,
        message: '内容生成成功',
      } as ApiResponse<GenerateContentResponse>);
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        return res.status(503).json({
          success: false,
          error: error.code,
          message: error.message,
        } as ApiResponse);
      }
      console.error('内容生成错误:', error);
      res.status(500).json({
        success: false,
        error: 'SERVER_ERROR',
        message: '内容生成失败，请稍后重试',
      } as ApiResponse);
    }
  }
);

/**
 * 重新生成内容
 * POST /api/content/regenerate/:id
 */
router.post(
  '/regenerate/:id',
  authMiddleware,
  rejectByokMiddleware,
  async (req: express.Request, res: express.Response) => {
    try {
      const generationId = req.params.id;
      const userId = req.user!.id;

      const originalGeneration = contentStore.findByIdForUser(generationId, userId);
      if (!originalGeneration) {
        return res.status(404).json({
          success: false,
          message: '生成记录未找到',
        } as ApiResponse);
      }

      // 服务端输入复核（含原提示词、标题、受众与关键词）
      const regenerateInputToModerate = [
        originalGeneration.prompt,
        originalGeneration.title,
        originalGeneration.parameters.audience,
        ...(originalGeneration.parameters.keywords ?? []),
      ]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join('\n');
      const inputVerdict = await moderateText(regenerateInputToModerate, 'input');
      if (!inputVerdict.allowed) {
        return res.status(inputVerdict.status ?? 422).json({
          success: false,
          error: inputVerdict.code ?? 'MODERATION_BLOCKED',
          message: inputVerdict.message ?? '输入内容未通过安全审核',
        } as ApiResponse);
      }

      if (req.user!.plan === 'free') {
        const todayCount = contentStore.countTodayByUser(userId);
        if (todayCount >= FREE_DAILY_LIMIT) {
          return res.status(429).json({
            success: false,
            error: 'QUOTA_EXCEEDED',
            message: '免费用户每日生成次数已达上限',
          } as ApiResponse);
        }
      }

      const generatedContent = await activeGenerator(
        originalGeneration.content_type,
        originalGeneration.prompt,
        originalGeneration.parameters
      );

      // 服务端输出安全审核
      const outputVerdict = await moderateText(generatedContent, 'output');
      if (!outputVerdict.allowed) {
        return res.status(outputVerdict.status ?? 422).json({
          success: false,
          error: outputVerdict.code ?? 'MODERATION_BLOCKED',
          message: outputVerdict.message ?? '生成内容未通过输出安全审核',
        } as ApiResponse);
      }

      const saved = contentStore.add({
        id: uuidv4(),
        user_id: userId,
        template_id: originalGeneration.template_id,
        content_type: originalGeneration.content_type,
        prompt: originalGeneration.prompt,
        title: originalGeneration.title,
        generated_content: generatedContent,
        parameters: originalGeneration.parameters,
      });
      userRepository.incrementUsage(userId);

      res.json({
        success: true,
        data: {
          content: saved.generated_content,
          word_count: saved.word_count,
          generation_id: saved.id,
        } as GenerateContentResponse,
        message: '内容重新生成成功',
      } as ApiResponse<GenerateContentResponse>);
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        return res.status(503).json({
          success: false,
          error: error.code,
          message: error.message,
        } as ApiResponse);
      }
      console.error('内容重新生成错误:', error);
      res.status(500).json({
        success: false,
        error: 'SERVER_ERROR',
        message: '内容重新生成失败，请重试',
      } as ApiResponse);
    }
  }
);

/**
 * 获取生成统计
 * GET /api/content/stats
 */
router.get('/stats', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const userGenerations = contentStore.listByUser(userId);

    const totalGenerations = userGenerations.length;
    const totalWords = userGenerations.reduce((sum, g) => sum + g.word_count, 0);
    const favoriteCount = userGenerations.filter((g) => g.is_favorite).length;

    const typeStats: Record<ContentType, number> = {
      article: userGenerations.filter((g) => g.content_type === 'article').length,
      report: userGenerations.filter((g) => g.content_type === 'report').length,
      email: userGenerations.filter((g) => g.content_type === 'email').length,
      social: userGenerations.filter((g) => g.content_type === 'social').length,
    };

    const mostUsedType = (Object.entries(typeStats).reduce((a, b) =>
      a[1] >= b[1] ? a : b
    )[0] || 'article') as ContentType;

    const dailyUsage = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateString = date.toISOString().split('T')[0];

      const count = userGenerations.filter(
        (g) => g.created_at.split('T')[0] === dateString
      ).length;

      dailyUsage.push({ date: dateString, count });
    }

    const typeDistribution = (Object.entries(typeStats) as Array<[ContentType, number]>).map(
      ([type, count]) => ({
        type,
        count,
        percentage: totalGenerations > 0 ? Math.round((count / totalGenerations) * 100) : 0,
      })
    );

    res.json({
      success: true,
      data: {
        total_generations: totalGenerations,
        total_words: totalWords,
        favorite_count: favoriteCount,
        most_used_type: mostUsedType,
        daily_usage: dailyUsage,
        type_distribution: typeDistribution,
      },
      message: '统计数据获取成功',
    } as ApiResponse);
  } catch (error) {
    console.error('获取统计数据错误:', error);
    res.status(500).json({
      success: false,
      message: '获取统计数据失败',
    } as ApiResponse);
  }
});

export { router as contentRoutes };
