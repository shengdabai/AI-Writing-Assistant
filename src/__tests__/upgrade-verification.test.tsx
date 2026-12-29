import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../stores/useAppStore';
import {
  buildMarkdownExport,
  buildPrintableHtmlExport,
  buildTextExport,
  escapeHtml,
} from '../lib/export';
import HomePage from '../pages/HomePage';
import PricingPage from '../pages/PricingPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import HistoryPage from '../pages/HistoryPage';

describe('zero mock leakage in initial auth state', () => {
  it('starts unauthenticated with no fake premium mockUser', () => {
    const state = useAppStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.history).toEqual([]);
  });
});

describe('safe multi-format export helpers', () => {
  it('escapes raw HTML/script payloads in printable HTML export', () => {
    const malicious = '<script>alert("xss")</script> & <b>bold</b>';
    expect(escapeHtml(malicious)).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &lt;b&gt;bold&lt;/b&gt;'
    );
    const html = buildPrintableHtmlExport(malicious, {
      title: '"><script>evil()</script>',
      contentTypeLabel: '文章写作',
    });
    expect(html).toContain('<!doctype html>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('produces valid UTF-8 Markdown and plain text exports', () => {
    const md = buildMarkdownExport('正文内容', {
      title: '季度报告',
      contentTypeLabel: '商务报告',
    });
    expect(md).toContain('# 季度报告');
    expect(md).toContain('正文内容');

    const txt = buildTextExport('正文内容', { title: '季度报告' });
    expect(txt).toContain('季度报告');
    expect(txt).toContain('正文内容');
  });
});

describe('UI CJK IME guard, dead-link elimination, unified pricing, and History viewMode', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it('guards Enter keydown during CJK IME composition on HomePage', async () => {
    const LocationProbe = () => {
      const loc = useLocation();
      return (
        <div data-testid="loc">
          {loc.pathname}|{(loc.state as { prompt?: string } | null)?.prompt || ''}
        </div>
      );
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/workspace" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      );
    });

    const input = container.querySelector('input[aria-label="输入写作主题"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    // Fill prompt using native React value setter
    const valueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )!.set!;
    await act(async () => {
      valueSetter.call(input, '人工智能写作指南');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // Simulate IME composition Enter (isComposing: true) -> must NOT navigate
    await act(async () => {
      const composingEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(composingEvent, 'isComposing', { value: true });
      input.dispatchEvent(composingEvent);
    });
    expect(container.querySelector('[data-testid="loc"]')).toBeNull();

    // Simulate committed Enter (isComposing: false) -> navigates to /workspace with prompt state
    await act(async () => {
      const committedEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      });
      input.dispatchEvent(committedEvent);
    });
    expect(container.querySelector('[data-testid="loc"]')?.textContent).toBe(
      '/workspace|人工智能写作指南'
    );
  });

  it('renders unified pure-digital pricing with zero dead href="#" links across public pages', async () => {
    for (const Component of [HomePage, PricingPage, LoginPage, RegisterPage]) {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <Component />
          </MemoryRouter>
        );
      });
      expect(container.querySelectorAll('a[href="#"]').length).toBe(0);
      expect(container.textContent).not.toContain('sales@example.com');
      expect(container.textContent).not.toContain('10,000+');
      expect(container.textContent).not.toContain('微信登录');
      expect(container.textContent).not.toContain('QQ登录');
    }

    await act(async () => {
      root.render(
        <MemoryRouter>
          <PricingPage />
        </MemoryRouter>
      );
    });
    expect(container.textContent).toContain('$0');
    expect(container.textContent).toContain('$19');
    expect(container.textContent).toContain('$49');
    expect(container.textContent).not.toContain('专属客户经理');
  });

  it('switches HistoryPage layout between list and grid on viewMode toggle', async () => {
    useAppStore.setState({
      isAuthenticated: true,
      history: [
        {
          id: 'h-1',
          userId: 'u-1',
          contentType: 'article',
          prompt: '测试历史条目',
          generatedContent: '测试历史正文内容',
          parameters: {
            length: 'short',
            tone: 'formal',
            audience: 'general',
            language: 'zh',
          },
          wordCount: 8,
          isFavorite: false,
          createdAt: '2026-12-29T00:00:00Z',
        },
      ],
      loadHistory: async () => {},
    });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <HistoryPage />
        </MemoryRouter>
      );
    });

    expect(container.querySelector('[data-testid="history-list"]')?.className).toContain('space-y-4');
    const toggleBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('网格视图')
    )!;
    await act(async () => {
      toggleBtn.click();
    });
    const gridEl = container.querySelector('[data-testid="history-grid"]');
    expect(gridEl?.className).toContain('grid-cols-1');
    expect(gridEl?.className).toContain('md:grid-cols-2');

    // Reset store cleanly inside act so React state updates stay clean
    await act(async () => {
      useAppStore.setState({ isAuthenticated: false, history: [] });
    });
  });
});
