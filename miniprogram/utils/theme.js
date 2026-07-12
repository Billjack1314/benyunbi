// 主题工具
const app = getApp();

// CSS 变量映射
const themeMap = {
  light: {
    '--bg-color': '#f5f5f5',
    '--card-bg': '#ffffff',
    '--card-shadow': '0 2rpx 12rpx rgba(0,0,0,0.06)',
    '--text-primary': '#333333',
    '--text-secondary': '#666666',
    '--text-hint': '#999999',
    '--text-placeholder': '#cccccc',
    '--border-color': '#eeeeee',
    '--border-light': '#f5f5f5',
    '--accent-color': '#2D8B7A',
    '--danger-color': '#E74C3C',
    '--success-color': '#27AE60',
    '--warning-color': '#F39C12',
    '--input-bg': '#fafafa',
    '--toolbar-bg': '#ffffff',
    '--fab-shadow': '0 8rpx 24rpx rgba(45,139,122,0.4)',
    '--overdue-bg': '#FFF5F5',
    '--tab-active-bg': 'rgba(45,139,122,0.06)'
  },
  dark: {
    '--bg-color': '#1a1a2e',
    '--card-bg': '#16213e',
    '--card-shadow': '0 2rpx 12rpx rgba(0,0,0,0.3)',
    '--text-primary': '#e0e0e0',
    '--text-secondary': '#aaaaaa',
    '--text-hint': '#777777',
    '--text-placeholder': '#555555',
    '--border-color': '#2a2a4a',
    '--border-light': '#1e1e3a',
    '--accent-color': '#48A892',
    '--danger-color': '#E74C3C',
    '--success-color': '#2ECC71',
    '--warning-color': '#F39C12',
    '--input-bg': '#1a1a2e',
    '--toolbar-bg': '#16213e',
    '--fab-shadow': '0 8rpx 24rpx rgba(72,168,146,0.2)',
    '--overdue-bg': 'rgba(231,76,60,0.15)',
    '--tab-active-bg': 'rgba(72,168,146,0.12)'
  }
};

// 应用主题到页面
function applyTheme(pageInstance) {
  const theme = app.globalData.theme || 'light';
  const vars = themeMap[theme];
  if (pageInstance && pageInstance.setData) {
    pageInstance.setData({ theme, themeVars: vars });
  }
  return theme;
}

// 获取当前主题
function getTheme() {
  return app.globalData.theme || 'light';
}

// 切换主题
function toggleTheme() {
  return app.switchTheme();
}

module.exports = {
  applyTheme,
  getTheme,
  toggleTheme,
  themeMap
};
