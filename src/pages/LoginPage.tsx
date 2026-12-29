import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Edit3, Eye, EyeOff, Mail, Lock, Info } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

interface LoginLocationState {
  message?: string;
  email?: string;
}

/**
 * 登录页面
 * 接入真实 POST /api/auth/login，移除未实现的第三方占位按钮
 */
const LoginPage: React.FC = () => {
  const location = useLocation();
  const state = (location.state as LoginLocationState | null) ?? null;

  const [formData, setFormData] = useState({
    email: state?.email || '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showResetHelp, setShowResetHelp] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const navigate = useNavigate();
  const { login, isLoading, error, clearError } = useAppStore();

  useEffect(() => {
    clearError();
  }, [clearError]);

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.email.trim()) {
      newErrors.email = '请输入邮箱地址';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = '请输入有效的邮箱地址';
    }

    if (!formData.password) {
      newErrors.password = '请输入密码';
    } else if (formData.password.length < 6) {
      newErrors.password = '密码至少需要6个字符';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const success = await login(formData.email.trim(), formData.password);
    if (success) {
      navigate('/workspace');
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
              <Edit3 className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-gray-900">AI写作助手</span>
          </Link>
        </div>

        <h1 className="mt-6 text-center text-2xl sm:text-3xl font-bold text-gray-900">
          登录您的账户
        </h1>
        <p className="mt-2 text-center text-sm text-gray-600">
          还没有账户？{' '}
          <Link
            to="/register"
            className="font-medium text-primary-600 hover:text-primary-500 transition-colors"
          >
            立即免费注册
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-5 shadow-lg rounded-xl sm:px-10">
          {state?.message && (
            <div
              role="status"
              className="mb-5 bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-800"
            >
              {state.message}
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                邮箱地址
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className={`block w-full pl-10 pr-3 py-2 border rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                    errors.email ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="请输入您的邮箱地址"
                />
              </div>
              {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                密码
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleInputChange}
                  className={`block w-full pl-10 pr-10 py-2 border rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                    errors.password ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="请输入您的密码"
                />
                <button
                  type="button"
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  )}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center text-sm text-gray-700">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  defaultChecked
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded mr-2"
                />
                保持登录
              </label>

              <button
                type="button"
                onClick={() => setShowResetHelp((prev) => !prev)}
                className="text-sm font-medium text-primary-600 hover:text-primary-500 transition-colors"
              >
                忘记密码？
              </button>
            </div>

            {showResetHelp && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-start gap-2">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  如需重置账户密码，请发送注册邮箱至{' '}
                  <a href="mailto:tony@zturnsgo.com?subject=密码重置协助" className="underline font-medium">
                    tony@zturnsgo.com
                  </a>{' '}
                  或重新注册新账户。
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              aria-busy={isLoading}
              className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="spinner" />
                  <span>登录中...</span>
                </div>
              ) : (
                '登录'
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-200 text-center">
            <Link
              to="/workspace"
              className="text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
            >
              先以访客模式浏览工作台与模板库 →
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-8 text-center">
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-gray-500">
          <Link to="/" className="hover:text-gray-700 transition-colors">
            返回首页
          </Link>
          <Link to="/pricing" className="hover:text-gray-700 transition-colors">
            定价方案
          </Link>
          <Link to="/legal/privacy" className="hover:text-gray-700 transition-colors">
            隐私政策
          </Link>
          <Link to="/legal/terms" className="hover:text-gray-700 transition-colors">
            服务条款
          </Link>
          <Link to="/legal/aup" className="hover:text-gray-700 transition-colors">
            内容安全政策
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
