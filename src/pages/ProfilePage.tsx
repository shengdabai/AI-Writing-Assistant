import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Settings,
  Crown,
  TrendingUp,
  FileText,
  Heart,
  Calendar,
  Award,
  BarChart3,
  Activity,
  Target,
  Star,
  Trophy,
  Medal,
  Gift,
  Lock,
  CheckCircle,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Cell,
  LineChart,
  Line,
  Pie,
} from 'recharts';

type ProfileTabId = 'overview' | 'stats' | 'achievements' | 'settings';

/**
 * 用户中心页面
 * 展示真实用户资料、统计分析、成就进度，并提供真实落库的资料/密码/偏好设置保存
 */
const ProfilePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as ProfileTabId) || 'overview';
  const [activeTab, setActiveTab] = useState<ProfileTabId>(
    ['overview', 'stats', 'achievements', 'settings'].includes(initialTab)
      ? initialTab
      : 'overview'
  );

  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    usageStats,
    achievements,
    settings: storedSettings,
    isLoading,
    error,
    loadUsageStats,
    loadAchievements,
    loadSettings,
    updateProfile,
    changePassword,
    updateSettings,
    clearError,
  } = useAppStore();

  // Settings form state
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [avatarInput, setAvatarInput] = useState(user?.avatarUrl || '');
  const [pushNotify, setPushNotify] = useState(storedSettings?.notifications.push ?? false);
  const [emailUpdates, setEmailUpdates] = useState(
    storedSettings?.notifications.marketing ?? false
  );
  const [autoSave, setAutoSave] = useState(storedSettings?.preferences.auto_save ?? true);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Password form state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab') as ProfileTabId | null;
    if (paramTab && ['overview', 'stats', 'achievements', 'settings'].includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadUsageStats();
    void loadAchievements();
    void loadSettings();
  }, [isAuthenticated, loadUsageStats, loadAchievements, loadSettings]);

  useEffect(() => {
    if (user) {
      setNameInput(user.name);
      setAvatarInput(user.avatarUrl || '');
    }
  }, [user]);

  useEffect(() => {
    if (storedSettings) {
      setPushNotify(storedSettings.notifications.push);
      setEmailUpdates(storedSettings.notifications.marketing);
      setAutoSave(storedSettings.preferences.auto_save);
    }
  }, [storedSettings]);

  const handleTabChange = (tabId: ProfileTabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    clearError();

    const profileOk = await updateProfile({
      name: nameInput.trim(),
      avatarUrl: avatarInput.trim(),
    });
    if (!profileOk) return;

    const settingsOk = await updateSettings({
      notifications: {
        email: storedSettings?.notifications.email ?? true,
        push: pushNotify,
        marketing: emailUpdates,
      },
      preferences: {
        default_content_type: storedSettings?.preferences.default_content_type ?? 'article',
        default_length: storedSettings?.preferences.default_length ?? 'medium',
        default_tone: storedSettings?.preferences.default_tone ?? 'professional',
        auto_save: autoSave,
      },
    });
    if (settingsOk) {
      setSaveMessage('个人资料与偏好设置已保存。');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    clearError();
    if (!currentPassword || newPassword.length < 6) {
      setPasswordMessage('请输入当前密码与至少 6 位新密码。');
      return;
    }
    const ok = await changePassword(currentPassword, newPassword);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setShowPasswordForm(false);
      setPasswordMessage('密码修改成功。');
    }
  };

  const tabs: Array<{ id: ProfileTabId; name: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', name: '概览', icon: BarChart3 },
    { id: 'stats', name: '统计', icon: TrendingUp },
    { id: 'achievements', name: '成就', icon: Award },
    { id: 'settings', name: '设置', icon: Settings },
  ];

  const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b'];

  if (!isAuthenticated || !user) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="bg-white border border-gray-200 rounded-xl p-8 max-w-md w-full text-center shadow-sm">
          <Lock className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">请先登录查看用户中心</h2>
          <p className="text-sm text-gray-600 mb-6">
            个人统计、成就进度与账户偏好受权限保护（未登录无权限访问），登录后可实时同步管理。
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/login"
              className="bg-primary-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-primary-700"
            >
              立即登录
            </Link>
            <Link
              to="/register"
              className="border border-gray-300 text-gray-700 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              免费注册
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const safeStats = usageStats ?? {
    totalGenerations: user.usageCount,
    totalWords: 0,
    favoriteCount: 0,
    mostUsedType: 'article' as const,
    dailyUsage: [],
    typeDistribution: [],
  };

  const avgWords =
    safeStats.totalGenerations > 0
      ? Math.round(safeStats.totalWords / safeStats.totalGenerations)
      : 0;
  const favRate =
    safeStats.totalGenerations > 0
      ? Math.round((safeStats.favoriteCount / safeStats.totalGenerations) * 100)
      : 0;
  const dailyAvg =
    safeStats.dailyUsage.length > 0
      ? Math.round(safeStats.totalGenerations / safeStats.dailyUsage.length)
      : 0;

  return (
    <div className="h-full flex flex-col min-w-0">
      {/* 标签导航 */}
      <div className="bg-white border-b border-gray-200 overflow-x-auto">
        <div className="px-4 sm:px-6">
          <nav className="flex space-x-6 sm:space-x-8 min-w-max">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center space-x-4 min-w-0">
                  <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-7 h-7" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-xl sm:text-2xl font-bold truncate">{user.name}</h2>
                    <p className="text-primary-100 text-sm truncate">{user.email}</p>
                    <div className="flex items-center space-x-2 mt-1.5">
                      <Crown className="w-4 h-4" />
                      <span className="text-xs sm:text-sm">
                        {user.plan === 'premium' ? 'Pro / Team 会员' : 'Free 免费版'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-3xl font-bold">{user.usageCount}</div>
                  <div className="text-primary-100 text-xs sm:text-sm">累计生成次数</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {[
                { name: '总生成次数', value: safeStats.totalGenerations, icon: FileText, color: 'bg-blue-500' },
                { name: '总字数', value: safeStats.totalWords.toLocaleString(), icon: Activity, color: 'bg-green-500' },
                { name: '收藏内容', value: safeStats.favoriteCount, icon: Heart, color: 'bg-red-500' },
                { name: '统计周期天数', value: safeStats.dailyUsage.length || 7, icon: Calendar, color: 'bg-purple-500' },
              ].map((stat, idx) => {
                const Icon = stat.icon;
                return (
                  <div key={idx} className="bg-white rounded-lg p-5 border border-gray-200">
                    <div className={`w-11 h-11 ${stat.color} rounded-lg flex items-center justify-center mb-3`}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
                    <div className="text-sm text-gray-500 mt-1">{stat.name}</div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">最近7天使用情况</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={safeStats.dailyUsage}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(value) =>
                        new Date(value).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
                      }
                    />
                    <YAxis allowDecimals={false} />
                    <Tooltip
                      labelFormatter={(value) => new Date(value).toLocaleDateString('zh-CN')}
                      formatter={(value) => [value, '生成次数']}
                    />
                    <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">内容类型分布</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPieChart>
                      <Pie
                        data={safeStats.typeDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={95}
                        paddingAngle={4}
                        dataKey="count"
                      >
                        {safeStats.typeDistribution.map((_entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value, name) => [value, `${name}`]} />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 space-y-2">
                  {safeStats.typeDistribution.map((item, index) => (
                    <div key={item.type} className="flex items-center justify-between text-sm">
                      <div className="flex items-center space-x-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span className="text-gray-600">
                          {item.type === 'article'
                            ? '文章写作'
                            : item.type === 'report'
                              ? '商务报告'
                              : item.type === 'email'
                                ? '邮件沟通'
                                : '社交媒体'}
                        </span>
                      </div>
                      <span className="font-medium text-gray-900">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">使用趋势</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={safeStats.dailyUsage}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(value) =>
                          new Date(value).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
                        }
                      />
                      <YAxis allowDecimals={false} />
                      <Tooltip
                        labelFormatter={(value) => new Date(value).toLocaleDateString('zh-CN')}
                        formatter={(value) => [value, '生成次数']}
                      />
                      <Line
                        type="monotone"
                        dataKey="count"
                        stroke="#2563eb"
                        strokeWidth={2}
                        dot={{ fill: '#2563eb', strokeWidth: 2, r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">详细指标</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
                <div>
                  <div className="text-3xl font-bold text-primary-600 mb-1">{avgWords}</div>
                  <div className="text-sm text-gray-500">平均每次生成字数</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-green-600 mb-1">{favRate}%</div>
                  <div className="text-sm text-gray-500">内容收藏率</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-purple-600 mb-1">{dailyAvg}</div>
                  <div className="text-sm text-gray-500">日均生成次数</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'achievements' && (
          <div className="space-y-6">
            {(() => {
              const unlocked = achievements.filter((a) => a.unlockedAt);
              const locked = achievements.filter((a) => !a.unlockedAt);
              const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
                Star,
                Trophy,
                Heart,
                Medal,
                Gift,
                Target,
              };
              const completion =
                achievements.length > 0
                  ? Math.round((unlocked.length / achievements.length) * 100)
                  : 0;

              return (
                <>
                  <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900">成就概览</h3>
                      <span className="text-sm text-gray-500">
                        {unlocked.length} / {achievements.length} 已解锁
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                      <div>
                        <div className="text-3xl font-bold text-yellow-600">{unlocked.length}</div>
                        <div className="text-sm text-gray-500">已获得成就</div>
                      </div>
                      <div>
                        <div className="text-3xl font-bold text-blue-600">{completion}%</div>
                        <div className="text-sm text-gray-500">完成度</div>
                      </div>
                      <div>
                        <div className="text-3xl font-bold text-green-600">{locked.length}</div>
                        <div className="text-sm text-gray-500">待解锁</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {achievements.map((achievement) => {
                      const isUnlocked = Boolean(achievement.unlockedAt);
                      const Icon = iconMap[achievement.icon] || Star;
                      return (
                        <div
                          key={achievement.id}
                          className={`rounded-lg p-5 border-2 ${
                            isUnlocked
                              ? 'border-yellow-200 bg-yellow-50'
                              : 'border-gray-200 bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center space-x-4">
                            <div
                              className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${
                                isUnlocked
                                  ? 'bg-yellow-100 text-yellow-600'
                                  : 'bg-gray-200 text-gray-400'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4
                                className={`font-semibold ${
                                  isUnlocked ? 'text-gray-900' : 'text-gray-500'
                                }`}
                              >
                                {achievement.name}
                              </h4>
                              <p className="text-sm text-gray-600">{achievement.description}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-3xl space-y-6">
            {error && (
              <div
                role="alert"
                className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {saveMessage && (
              <div
                role="status"
                className="p-4 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800 flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                <span>{saveMessage}</span>
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* 账户资料 */}
              <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">账户资料</h3>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="profile-name" className="block text-sm font-medium text-gray-700 mb-1">
                      用户名
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-email" className="block text-sm font-medium text-gray-700 mb-1">
                      邮箱地址（只读）
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full px-3 py-2 border border-gray-200 bg-gray-50 text-gray-500 rounded-lg text-sm cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-avatar" className="block text-sm font-medium text-gray-700 mb-1">
                      头像链接（仅支持公开 HTTPS URL，选填）
                    </label>
                    <input
                      id="profile-avatar"
                      type="url"
                      value={avatarInput}
                      onChange={(e) => setAvatarInput(e.target.value)}
                      placeholder="https://example.com/avatar.png"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    />
                  </div>
                </div>
              </div>

              {/* 偏好设置 */}
              <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">偏好设置</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-gray-900 text-sm">生成完成通知</div>
                      <div className="text-xs text-gray-500">启用浏览器提醒</div>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="生成完成通知"
                      checked={pushNotify}
                      onChange={(e) => setPushNotify(e.target.checked)}
                      className="h-4 w-4 text-primary-600 rounded border-gray-300"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-gray-900 text-sm">产品更新邮件</div>
                      <div className="text-xs text-gray-500">接收功能更新说明</div>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="产品更新邮件"
                      checked={emailUpdates}
                      onChange={(e) => setEmailUpdates(e.target.checked)}
                      className="h-4 w-4 text-primary-600 rounded border-gray-300"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-gray-900 text-sm">自动保存草稿</div>
                      <div className="text-xs text-gray-500">实时在本地保留写作草稿</div>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="自动保存草稿"
                      checked={autoSave}
                      onChange={(e) => setAutoSave(e.target.checked)}
                      className="h-4 w-4 text-primary-600 rounded border-gray-300"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isLoading}
                  aria-busy={isLoading}
                  className="bg-primary-600 text-white px-6 py-2 rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors text-sm font-medium"
                >
                  {isLoading ? '保存中...' : '保存设置'}
                </button>
              </div>
            </form>

            {/* 修改密码 */}
            <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">账户安全</h3>
                  <p className="text-xs text-gray-500 mt-1">定期更新密码以保护您的账户</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm((prev) => !prev);
                    setPasswordMessage(null);
                  }}
                  className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                >
                  {showPasswordForm ? '收起' : '修改密码'}
                </button>
              </div>

              {passwordMessage && (
                <p className="mt-3 text-sm text-green-700">{passwordMessage}</p>
              )}

              {showPasswordForm && (
                <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3 pt-4 border-t border-gray-100">
                  <input
                    type="password"
                    aria-label="当前密码"
                    placeholder="请输入当前密码"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                  <input
                    type="password"
                    aria-label="新密码"
                    placeholder="请输入新密码（至少6位）"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
                  >
                    确认修改密码
                  </button>
                </form>
              )}
            </div>

            {/* 订阅管理 */}
            <div className="bg-white rounded-lg border border-gray-200 p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">订阅管理</h3>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-primary-50 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900 text-sm">当前套餐</div>
                  <div className="text-xs sm:text-sm text-gray-600">
                    {user.plan === 'premium' ? 'Pro / Team 纯数字软件会员' : 'Free 免费版（每日 10 次）'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                >
                  {user.plan === 'premium' ? '查看订阅方案' : '升级套餐'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
