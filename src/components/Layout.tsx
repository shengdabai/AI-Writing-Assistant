import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Edit3,
  BookOpen,
  History,
  User,
  Menu,
  X,
  LogOut,
  LogIn,
  Bell,
  Settings,
  WifiOff,
  CreditCard,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { useOnlineStatus } from '../lib/useOnlineStatus';

interface LayoutProps {
  children: React.ReactNode;
}

/**
 * 主布局组件
 * 包含响应式侧边栏导航、离线状态提示和顶部工具栏
 */
const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAppStore();
  const isOnline = useOnlineStatus();

  const navigation = [
    { name: '工作台', href: '/workspace', icon: Edit3 },
    { name: '模板库', href: '/templates', icon: BookOpen },
    { name: '历史记录', href: '/history', icon: History },
    { name: '用户中心', href: '/profile', icon: User },
    { name: '定价方案', href: '/pricing', icon: CreditCard },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleOpenSettings = () => {
    setSidebarOpen(false);
    navigate('/profile?tab=settings');
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* 移动端侧边栏遮罩（原生按钮保证键盘可访问性） */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="关闭导航菜单"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden cursor-default"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* 侧边栏 */}
      <aside
        aria-label="主导航"
        className={`
          fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-5 border-b border-gray-200">
            <Link to="/" className="flex items-center space-x-2 min-w-0">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <Edit3 className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold text-gray-900 truncate">AI写作助手</span>
            </Link>
            <button
              type="button"
              aria-label="关闭侧边栏"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-md hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 导航菜单 */}
          <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.href;

              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`
                    flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors
                    ${
                      isActive
                        ? 'bg-primary-50 text-primary-700 border-r-2 border-primary-600'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }
                  `}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* 用户信息 */}
          <div className="p-4 border-t border-gray-200">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-5 h-5 text-primary-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {isAuthenticated && user ? user.name : '访客体验模式'}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {isAuthenticated && user
                    ? user.plan === 'premium'
                      ? 'Pro / Team 会员'
                      : 'Free 免费版'
                    : '登录后可同步云端与生成'}
                </p>
              </div>
            </div>

            <div className="flex space-x-2">
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={handleOpenSettings}
                    className="flex-1 flex items-center justify-center px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md transition-colors"
                  >
                    <Settings className="w-4 h-4 mr-1.5" />
                    设置
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 flex items-center justify-center px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md transition-colors"
                  >
                    <LogOut className="w-4 h-4 mr-1.5" />
                    退出
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="flex-1 flex items-center justify-center px-3 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-md transition-colors"
                >
                  <LogIn className="w-4 h-4 mr-1.5" />
                  登录 / 注册
                </Link>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* 主内容区域 */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* 离线状态横幅 */}
        {!isOnline && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs sm:text-sm text-amber-900 flex items-center justify-center gap-2"
          >
            <WifiOff className="w-4 h-4 flex-shrink-0" />
            <span>当前处于离线状态，草稿已自动保存在本地，网络恢复后可继续生成。</span>
          </div>
        )}

        {/* 顶部工具栏 */}
        <header className="bg-white shadow-sm border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 gap-2">
            <div className="flex items-center space-x-3 min-w-0">
              <button
                type="button"
                aria-label="打开导航菜单"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-md hover:bg-gray-100 flex-shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <h1 className="text-base sm:text-xl font-semibold text-gray-900 truncate">
                {navigation.find((item) => item.href === location.pathname)?.name || 'AI写作助手'}
              </h1>
            </div>

            <div className="flex items-center space-x-2 sm:space-x-4 flex-shrink-0">
              {/* 通知按钮 */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="查看系统通知"
                  aria-expanded={notificationsOpen}
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <Bell className="w-5 h-5" />
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-xl shadow-lg p-4 z-40">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-gray-900">系统状态与通知</span>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-xs text-gray-500 hover:text-gray-700"
                      >
                        关闭
                      </button>
                    </div>
                    <ul className="space-y-2 text-xs text-gray-600">
                      <li className="p-2 rounded-lg bg-gray-50">
                        网络状态：{isOnline ? '在线，已连接服务端安全通道' : '离线模式，草稿保存在本地'}
                      </li>
                      <li className="p-2 rounded-lg bg-gray-50">
                        所有生成内容均经过服务端安全审核，支持 Markdown / TXT / HTML / 打印 PDF 导出。
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              {/* 用户状态入口 */}
              {isAuthenticated && user ? (
                <Link
                  to="/profile"
                  className="flex items-center space-x-2.5 hover:bg-gray-50 px-2 py-1 rounded-lg transition-colors"
                >
                  <div className="hidden md:block text-right">
                    <p className="text-sm font-medium text-gray-900">{user.name}</p>
                    <p className="text-xs text-gray-500">已生成 {user.usageCount} 次</p>
                  </div>
                  <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                    <User className="w-4 h-4 text-primary-600" />
                  </div>
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  登录
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* 页面内容 */}
        <main className="flex-1 overflow-auto min-w-0">
          <div className="h-full min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
