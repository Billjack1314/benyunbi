/**
 * 个性化背景/文字设置 - 全局共享模块
 * 所有页面引入即可获得自定义背景+水印功能
 */

// 背景预设（纯色 + 渐变色）
const BG_PRESETS = [
  { name: '默认', bg: '#f5f6fa' },
  { name: '纯白', bg: '#ffffff' },
  { name: '薄荷绿', bg: 'linear-gradient(135deg, #a8e6cf, #dcedc1)' },
  { name: '暖阳橙', bg: 'linear-gradient(135deg, #ffecd2, #fcb69f)' },
  { name: '天空蓝', bg: 'linear-gradient(135deg, #a1c4fd, #c2e9fb)' },
  { name: '梦幻紫', bg: 'linear-gradient(135deg, #fbc2eb, #a6c1ee)' },
  { name: '深海蓝', bg: 'linear-gradient(135deg, #667eea, #764ba2)' },
  { name: '森林绿', bg: 'linear-gradient(135deg, #11998e, #38ef7d)' },
  { name: '落日金', bg: 'linear-gradient(135deg, #f5af19, #f12711)' }
];






// 默认值
const DEFAULT_BG = '#f5f6fa';

/**
 * 初始化个性化数据并返回
 */
function loadCustomize() {
  const customBg = wx.getStorageSync('checkin_bg') || DEFAULT_BG;
  const customText = wx.getStorageSync('checkin_text') || '';
  const customBgIndex = wx.getStorageSync('checkin_bg_index');
  const pos = loadCustomizePos();
  return {
    customBg,
    customText,
    customBgIndex: (customBgIndex !== '' && customBgIndex != null) ? Number(customBgIndex) : -1,
    showCustomizePopup: false,
    bgPresets: BG_PRESETS,
    customizeX: pos.x,
    customizeY: pos.y
  };
}

/**
 * 获取个性化按钮的默认位置（px，用于 movable-view）
 */
function getDefaultPos() {
  const info = wx.getWindowInfo();
  const r = info.windowWidth / 750;          // rpx -> px 换算比
  return {
    x: 28 * r,                                // 28rpx
    y: info.windowHeight - 280 * r            // 底部 200rpx + 自身 80rpx
  };
}

/**
 * 从本地存储加载按钮位置
 */
function loadCustomizePos() {
  const saved = wx.getStorageSync('customize_pos');
  if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
    return saved;
  }
  return getDefaultPos();
}

/**
 * 保存按钮位置到本地存储
 */
function saveCustomizePos(x, y) {
  wx.setStorageSync('customize_pos', { x, y });
}

module.exports = {
  BG_PRESETS,
  DEFAULT_BG,
  loadCustomize,
  loadCustomizePos,
  saveCustomizePos
};
