import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { useAppStore } from './stores/useAppStore';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import WorkspacePage from './pages/WorkspacePage';
import TemplatesPage from './pages/TemplatesPage';
import HistoryPage from './pages/HistoryPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PricingPage from './pages/PricingPage';
import LegalPage from './pages/LegalPage';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
          <div className="bg-white border border-gray-200 rounded-xl p-8 max-w-md text-center shadow-sm">
            <h1 className="text-xl font-bold text-gray-900 mb-2">页面渲染遇到异常</h1>
            <p className="text-sm text-gray-600 mb-6">
              您的本地草稿仍保存在浏览器中，请刷新页面恢复使用。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-primary-600 text-white px-5 py-2 rounded-lg hover:bg-primary-700 transition-colors"
            >
              刷新页面
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * 主应用组件
 * 配置路由、会话校验与全局错误边界
 */
function App() {
  const verifySession = useAppStore((state) => state.verifySession);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  return (
    <AppErrorBoundary>
      <Router>
        <div className="min-h-screen bg-gray-50">
          <Routes>
            {/* 公开路由 */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/legal/privacy" element={<LegalPage />} />
            <Route path="/legal/terms" element={<LegalPage />} />
            <Route path="/legal/aup" element={<LegalPage />} />

            {/* 工作台与功能区路由（支持访客体验与登录态同步） */}
            <Route
              path="/workspace"
              element={
                <Layout>
                  <WorkspacePage />
                </Layout>
              }
            />
            <Route
              path="/templates"
              element={
                <Layout>
                  <TemplatesPage />
                </Layout>
              }
            />
            <Route
              path="/history"
              element={
                <Layout>
                  <HistoryPage />
                </Layout>
              }
            />
            <Route
              path="/profile"
              element={
                <Layout>
                  <ProfilePage />
                </Layout>
              }
            />

            {/* 404页面 */}
            <Route
              path="*"
              element={
                <div className="min-h-screen flex items-center justify-center px-4">
                  <div className="text-center">
                    <h1 className="text-4xl font-bold text-gray-900 mb-4">404</h1>
                    <p className="text-gray-600 mb-8">页面未找到</p>
                    <Link
                      to="/"
                      className="bg-primary-600 text-white px-6 py-2 rounded-lg hover:bg-primary-700 transition-colors"
                    >
                      返回首页
                    </Link>
                  </div>
                </div>
              }
            />
          </Routes>
        </div>
      </Router>
    </AppErrorBoundary>
  );
}

export default App;
