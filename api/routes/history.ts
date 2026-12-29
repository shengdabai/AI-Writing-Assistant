import express from 'express';
import {
  GenerationRecord,
  ApiResponse,
  HistoryQueryParams,
} from '../types/index.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  moderateBodyFields,
  rejectByokMiddleware,
} from '../middleware/moderation.js';
import { contentStore } from '../data/contentStore.js';

const router = express.Router();

export function escapeCsv(str: string): string {
  const safe = /^(?:[\t\r]|\s*[=+\-@])/.test(str) ? "'" + str : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * 获取用户的历史记录列表
 * GET /api/history
 */
router.get('/', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const {
      page = 1,
      limit = 20,
      content_type,
      is_favorite,
      search,
      start_date,
      end_date,
      sort_by = 'created_at',
      sort_order = 'desc',
    }: HistoryQueryParams = req.query as HistoryQueryParams;

    let userRecords = [...contentStore.listByUser(userId)];

    if (content_type) {
      userRecords = userRecords.filter((record) => record.content_type === content_type);
    }

    if (is_favorite !== undefined) {
      const wantFavorite = String(is_favorite) === 'true';
      userRecords = userRecords.filter((record) => record.is_favorite === wantFavorite);
    }

    if (search) {
      const searchTerm = String(search).toLowerCase();
      userRecords = userRecords.filter(
        (record) =>
          record.title.toLowerCase().includes(searchTerm) ||
          record.input_text.toLowerCase().includes(searchTerm) ||
          record.generated_content.toLowerCase().includes(searchTerm)
      );
    }

    if (start_date) {
      userRecords = userRecords.filter(
        (record) => new Date(record.created_at) >= new Date(start_date)
      );
    }

    if (end_date) {
      userRecords = userRecords.filter(
        (record) => new Date(record.created_at) <= new Date(end_date)
      );
    }

    userRecords.sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sort_by) {
        case 'title':
          aValue = a.title;
          bValue = b.title;
          break;
        case 'content_type':
          aValue = a.content_type;
          bValue = b.content_type;
          break;
        case 'created_at':
        default:
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
      }

      if (sort_order === 'asc') {
        return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
      }
      return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
    });

    const pageNum = Math.max(1, Number.isSafeInteger(Number(page)) ? Number(page) : 1);
    const limitNum = Math.min(100, Math.max(1, Number.isSafeInteger(Number(limit)) ? Number(limit) : 20));
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;

    const paginatedRecords = userRecords.slice(startIndex, endIndex);
    const totalPages = Math.ceil(userRecords.length / limitNum);

    res.json({
      success: true,
      data: paginatedRecords,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: userRecords.length,
        total_pages: totalPages,
      },
      message: '历史记录获取成功',
    } as ApiResponse<GenerationRecord[]> & { pagination: unknown });
  } catch (error) {
    console.error('获取历史记录错误:', error);
    res.status(500).json({
      success: false,
      message: '获取历史记录失败',
    } as ApiResponse);
  }
});

/**
 * 更新历史记录（标题、内容或收藏状态），强制通过服务端安全审核
 * PUT /api/history/:id
 */
router.put(
  '/:id',
  authMiddleware,
  rejectByokMiddleware,
  moderateBodyFields(['title', 'generated_content', 'content']),
  (req: express.Request, res: express.Response) => {
    try {
      const recordId = req.params.id;
      const userId = req.user!.id;
      const body = (req.body ?? {}) as {
        title?: unknown;
        generated_content?: unknown;
        content?: unknown;
        is_favorite?: unknown;
      };

      const patch: {
        title?: string;
        generated_content?: string;
        is_favorite?: boolean;
      } = {};

      if (body.title !== undefined) {
        if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 200) {
          return res.status(400).json({
            success: false,
            message: '请提供有效的标题（1-200字符）',
          } as ApiResponse);
        }
        patch.title = body.title.trim();
      }

      const rawContent = body.generated_content ?? body.content;
      if (rawContent !== undefined) {
        if (typeof rawContent !== 'string' || !rawContent.trim() || rawContent.length > 50000) {
          return res.status(400).json({
            success: false,
            message: '请提供有效的正文内容',
          } as ApiResponse);
        }
        patch.generated_content = rawContent;
      }

      if (body.is_favorite !== undefined) {
        if (typeof body.is_favorite !== 'boolean') {
          return res.status(400).json({
            success: false,
            message: '无效的收藏状态',
          } as ApiResponse);
        }
        patch.is_favorite = body.is_favorite;
      }

      if (Object.keys(patch).length === 0) {
        return res.status(400).json({
          success: false,
          message: '请提供有效的标题或更新内容',
        } as ApiResponse);
      }

      const updated = contentStore.update(recordId, userId, patch);
      if (!updated) {
        return res.status(404).json({
          success: false,
          message: '历史记录未找到',
        } as ApiResponse);
      }

      res.json({
        success: true,
        data: updated,
        message: '历史记录更新成功',
      } as ApiResponse<GenerationRecord>);
    } catch (error) {
      console.error('更新历史记录错误:', error);
      res.status(500).json({
        success: false,
        message: '更新历史记录失败',
      } as ApiResponse);
    }
  }
);

/**
 * 删除单个历史记录
 * DELETE /api/history/:id
 */
router.delete('/:id', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const recordId = req.params.id;
    const userId = req.user!.id;

    if (!contentStore.deleteOne(recordId, userId)) {
      return res.status(404).json({
        success: false,
        message: '历史记录未找到',
      } as ApiResponse);
    }

    res.json({
      success: true,
      message: '历史记录删除成功',
    } as ApiResponse);
  } catch (error) {
    console.error('删除历史记录错误:', error);
    res.status(500).json({
      success: false,
      message: '删除历史记录失败',
    } as ApiResponse);
  }
});

/**
 * 批量删除历史记录
 * DELETE /api/history
 */
router.delete('/', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const { ids } = (req.body ?? {}) as { ids?: unknown };

    if (!Array.isArray(ids) || ids.length === 0 || !ids.every((id) => typeof id === 'string')) {
      return res.status(400).json({
        success: false,
        message: '请提供要删除的记录ID列表',
      } as ApiResponse);
    }

    const result = contentStore.deleteMany(ids, userId);
    if (result.invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: `无效的记录ID: ${result.invalidIds.join(', ')}`,
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: { deleted_count: result.deletedCount },
      message: `成功删除 ${result.deletedCount} 条历史记录`,
    } as ApiResponse);
  } catch (error) {
    console.error('批量删除历史记录错误:', error);
    res.status(500).json({
      success: false,
      message: '批量删除历史记录失败',
    } as ApiResponse);
  }
});

/**
 * 获取历史记录统计信息
 * GET /api/history/stats
 */
router.get('/stats', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const userRecords = contentStore.listByUser(userId);

    const contentTypeStats: Record<string, number> = {};
    userRecords.forEach((record) => {
      contentTypeStats[record.content_type] = (contentTypeStats[record.content_type] || 0) + 1;
    });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentRecords = userRecords.filter(
      (record) => new Date(record.created_at) >= thirtyDaysAgo
    );

    const dailyStats: Record<string, number> = {};
    recentRecords.forEach((record) => {
      const date = new Date(record.created_at).toISOString().split('T')[0];
      dailyStats[date] = (dailyStats[date] || 0) + 1;
    });

    const totalWords = userRecords.reduce((sum, record) => sum + record.generated_content.length, 0);

    res.json({
      success: true,
      data: {
        total_records: userRecords.length,
        total_words: totalWords,
        content_type_distribution: contentTypeStats,
        daily_generation_count: dailyStats,
        recent_records_count: recentRecords.length,
      },
      message: '统计信息获取成功',
    } as ApiResponse);
  } catch (error) {
    console.error('获取统计信息错误:', error);
    res.status(500).json({
      success: false,
      message: '获取统计信息失败',
    } as ApiResponse);
  }
});

/**
 * 导出历史记录
 * GET /api/history/export
 */
router.get('/export', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const userId = req.user!.id;
    const { format = 'json', content_type, start_date, end_date } = req.query;

    let userRecords = [...contentStore.listByUser(userId)];

    if (content_type) {
      userRecords = userRecords.filter((record) => record.content_type === content_type);
    }

    if (start_date) {
      userRecords = userRecords.filter(
        (record) => new Date(record.created_at) >= new Date(start_date as string)
      );
    }

    if (end_date) {
      userRecords = userRecords.filter(
        (record) => new Date(record.created_at) <= new Date(end_date as string)
      );
    }

    userRecords.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    if (format === 'csv') {
      const csvHeader = 'ID,标题,内容类型,输入文本,生成内容,创建时间\n';
      const csvRows = userRecords
        .map((record) =>
          [
            record.id,
            escapeCsv(record.title),
            record.content_type,
            escapeCsv(record.input_text),
            escapeCsv(record.generated_content),
            record.created_at,
          ].join(',')
        )
        .join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="history_export.csv"');
      res.send('\uFEFF' + csvHeader + csvRows);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="history_export.json"');
      res.json({
        export_date: new Date().toISOString(),
        total_records: userRecords.length,
        records: userRecords,
      });
    }
  } catch (error) {
    console.error('导出历史记录错误:', error);
    res.status(500).json({
      success: false,
      message: '导出历史记录失败',
    } as ApiResponse);
  }
});

/**
 * 获取单个历史记录详情
 * GET /api/history/:id
 */
router.get('/:id', authMiddleware, (req: express.Request, res: express.Response) => {
  try {
    const recordId = req.params.id;
    const userId = req.user!.id;

    const record = contentStore.findByIdForUser(recordId, userId);
    if (!record) {
      return res.status(404).json({
        success: false,
        message: '历史记录未找到',
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: record,
      message: '历史记录详情获取成功',
    } as ApiResponse<GenerationRecord>);
  } catch (error) {
    console.error('获取历史记录详情错误:', error);
    res.status(500).json({
      success: false,
      message: '获取历史记录详情失败',
    } as ApiResponse);
  }
});

export { router as historyRoutes };
