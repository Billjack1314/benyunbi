// 分享卡片生成工具 - 生成精美分享图片
// 使用 Canvas 绘制，无需第三方 API，完全免费

const dateUtil = require('./dateUtil');

const SHARE_CONFIG = {
  width: 500,
  height: 680,
  padding: 40,
  cardRadius: 16,
  // 预设主题配色
  themes: [
    { name: '翠绿', bg: '#2D8B7A', subBg: '#1F6E5C', accent: '#A8E6CF' },
    { name: '海洋蓝', bg: '#4A90D9', subBg: '#357ABD', accent: '#B3D9FF' },
    { name: '玫瑰粉', bg: '#E74C3C', subBg: '#C0392B', accent: '#FFB3B3' },
    { name: '暖橙', bg: '#F39C12', subBg: '#D68910', accent: '#FFE0A3' },
    { name: '薰衣草', bg: '#8E44AD', subBg: '#7D3C98', accent: '#D7BDE2' }
  ],
  // 日程卡片主题（偏商务蓝）
  scheduleTheme: { name: '商务蓝', bg: '#2C3E50', subBg: '#1A252F', accent: '#5DADE2' }
};

/**
 * 生成笔记分享卡片
 * @param {Object} note 笔记数据 { title, content, category, createdAt, tags }
 * @param {String} type 'note' | 'todo'
 * @returns {Promise<String>} 临时文件路径
 */
function generateShareCard(note, type = 'note') {
  return new Promise((resolve, reject) => {
    const { width, height, padding, cardRadius } = SHARE_CONFIG;
    
    // 根据标题哈希选择主题（保证同一笔记每次主题一致）
    const themeIndex = (note.title ? hashCode(note.title) : Date.now()) % SHARE_CONFIG.themes.length;
    const theme = SHARE_CONFIG.themes[themeIndex];
    
    // 创建离屏 canvas
    const canvas = wx.createOffscreenCanvas({ type: '2d', width, height });
    const ctx = canvas.getContext('2d');
    
    try {
      // === 背景渐变 ===
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, theme.bg);
      gradient.addColorStop(1, theme.subBg);
      ctx.fillStyle = gradient;
      roundRect(ctx, 0, 0, width, height, cardRadius);
      ctx.fill();
      
      // === 顶部装饰圆 ===
      ctx.fillStyle = `rgba(255,255,255,0.08)`;
      ctx.beginPath();
      ctx.arc(width - 30, 60, 100, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = `rgba(255,255,255,0.05)`;
      ctx.beginPath();
      ctx.arc(width + 20, height - 40, 120, 0, Math.PI * 2);
      ctx.fill();
      
      // === App 名称 ===
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `bold ${24}px -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('📝 奔云笔 · 精选笔记', padding, 50);
      
      // === 卡片内容区域（白色底） ===
      const cardX = 25;
      const cardY = 70;
      const cardW = width - 50;
      const cardH = height - 140;
      
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      roundRect(ctx, cardX, cardY, cardW, cardH, 16);
      ctx.fill();
      
      // === 类型标签 ===
      ctx.fillStyle = theme.bg;
      roundRect(ctx, cardX, cardY, 100, 36, 8);
      ctx.fill();
      
      ctx.fillStyle = '#ffffff';
      ctx.font = `${18}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      const typeLabel = type === 'todo' ? '✅ 待办事项' : '📔 笔记';
      ctx.fillText(typeLabel, cardX + 50, cardY + 25);
      
      // === 分类标签 ===
      if (note.category || (type === 'todo' && note.priority)) {
        const catLabel = type === 'todo'
          ? ['低优先级', '中优先级', '高优先级'][note.priority] || ''
          : getCategoryLabel(note.category);
        if (catLabel) {
          ctx.fillStyle = '#f0f0f0';
          roundRect(ctx, cardX + 110, cardY, 90, 36, 8);
          ctx.fill();
          ctx.fillStyle = '#888';
          ctx.font = `17px -apple-system, sans-serif`;
          ctx.fillText(catLabel, cardX + 155, cardY + 25);
        }
      }
      
      // === 标题 ===
      let currentY = cardY + 65;
      ctx.fillStyle = '#1a1a1a';
      ctx.textAlign = 'left';
      
      const titleText = truncateText(note.title || '(无标题)', 22);
      ctx.font = `bold ${28}px -apple-system, sans-serif`;
      ctx.fillText(titleText, cardX + 28, currentY);
      currentY += 38;
      
      // 分隔线
      ctx.strokeStyle = '#f0f0f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 28, currentY);
      ctx.lineTo(cardX + cardW - 28, currentY);
      ctx.stroke();
      currentY += 15;
      
      // === 正文内容（多行截断） ===
      const content = (note.content || '').replace(/\n/g, ' ').trim();
      const lines = wrapText(ctx, content || '(暂无内容)', cardW - 56, { fontSize: 21, maxLines: 8 });
      
      ctx.fillStyle = '#555';
      ctx.font = `21px -apple-system, sans-serif`;
      lines.forEach(line => {
        ctx.fillText(line, cardX + 28, currentY);
        currentY += 32;
      });
      
      // === 标签 ===
      if ((note.tags || []).length > 0) {
        currentY += 10;
        let tagX = cardX + 28;
        (note.tags).slice(0, 5).forEach(tag => {
          ctx.fillStyle = `${theme.bg}15`;
          const tw = ctx.measureText(tag).width + 20;
          roundRect(ctx, tagX, currentY, tw, 28, 14);
          ctx.fill();
          ctx.fillStyle = theme.bg;
          ctx.font = `${17}px -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(tag, tagX + tw / 2, currentY + 19);
          tagX += tw + 10;
        });
      }
      
      // === 底部信息 ===
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bbb';
      ctx.font = `${16}px -apple-system, sans-serif`;
      const timeStr = formatShareTime(note.createdAt || new Date());
      const bottomText = timeStr + ' · 来自奔云笔';
      ctx.fillText(bottomText, cardX + 28, cardY + cardH - 25);
      
      // === 底部二维码提示 ===
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = `14px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('长按识别或打开小程序查看详情', width / 2, height - 18);
      
      // 导出为临时文件
      wx.canvasToTempFilePath({
        canvas,
        success(res) { resolve(res.tempFilePath); },
        fail(err) {
          console.error('生成分享卡片失败:', err);
          reject(err);
        }
      });
    } catch (e) {
      console.error('绘制分享卡片异常:', e);
      reject(e);
    }
  });
}

/**
 * 分享笔记到好友/朋友圈（调用微信分享）
 */
function shareNote(note, type) {
  return generateShareCard(note, type).then(tempPath => ({
    title: (note.title || '我的笔记') + ' - 奔云笔',
    path: `/pages/note/list?shareId=${note._id}&type=${type}`,
    imageUrl: tempPath
  }));
}

// ===== 工具函数 =====

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getCategoryLabel(key) {
  const map = { daily: '日记', work: '工作', study: '学习', idea: '灵感', other: '其他' };
  return map[key] || key || '';
}

function formatShareTime(dateStr) {
  if (!dateStr) return '';
  const d = dateStr.toDate ? dateStr.toDate() : new Date(dateStr);
  return dateUtil.relativeTime(d) || dateUtil.dateTimeSlash(d);
}

function truncateText(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + '…';
}

function wrapText(ctx, text, maxWidth, opts) {
  const { fontSize = 21, maxLines = 8 } = opts;
  ctx.font = `${fontSize}px -apple-system, sans-serif`;
  const words = [];
  for (let i = 0; i < text.length; i++) words.push(text[i]);
  
  const lines = [];
  let line = '';
  words.forEach(char => {
    const testLine = line + char;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line.length > 0) {
      lines.push(line);
      line = char;
    } else {
      line = testLine;
    }
  });
  if (line) lines.push(line);
  
  if (lines.length > maxLines) {
    const truncated = lines.slice(0, maxLines);
    const last = truncated[maxLines - 1];
    truncated[maxLines - 1] = last.slice(0, -3) + '…';
    return truncated;
  }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getScheduleCatLabel(key) {
  const map = { work: '💼 工作', study: '📚 学习', exercise: '🏃 运动', personal: '👤 个人', other: '📌 其他' };
  return map[key] || key || '其他';
}

/**
 * 生成日程分享卡片
 * @param {Object} schedule 日程数据 { title, time, note, category, date }
 * @returns {Promise<String>} 临时文件路径
 */
function generateScheduleCard(schedule) {
  return new Promise((resolve, reject) => {
    const { width, height, padding, cardRadius, scheduleTheme } = SHARE_CONFIG;
    const theme = scheduleTheme;

    const canvas = wx.createOffscreenCanvas({ type: '2d', width, height });
    const ctx = canvas.getContext('2d');

    try {
      // === 背景渐变 ===
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, theme.bg);
      gradient.addColorStop(1, theme.subBg);
      ctx.fillStyle = gradient;
      roundRect(ctx, 0, 0, width, height, cardRadius);
      ctx.fill();

      // === 顶部装饰 ===
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.arc(width - 30, 80, 120, 0, Math.PI * 2);
      ctx.fill();

      // === App 名称 ===
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `bold ${24}px -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('📅 奔云笔 · 日程安排', padding, 50);

      // === 卡片底色 ===
      const cardX = 25, cardY = 75, cardW = width - 50, cardH = height - 145;
      ctx.fillStyle = 'rgba(255,255,255,0.93)';
      roundRect(ctx, cardX, cardY, cardW, cardH, 16);
      ctx.fill();

      // === 类型标签 ===
      ctx.fillStyle = theme.bg;
      roundRect(ctx, cardX, cardY, 110, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `18px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('📅 日程事项', cardX + 55, cardY + 25);

      // === 时间信息 ===
      let currentY = cardY + 65;
      if (schedule.time) {
        ctx.fillStyle = theme.accent;
        ctx.font = `bold ${24}px -apple-system, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText('⏰ ' + schedule.time, cardX + 28, currentY);
        currentY += 38;
      }

      if (schedule.date) {
        ctx.fillStyle = '#999';
        ctx.font = `18px -apple-system, sans-serif`;
        ctx.fillText('📅 ' + schedule.date, cardX + 28, currentY);
        currentY += 34;
      }

      // === 标题 ===
      currentY += 8;
      ctx.strokeStyle = '#f0f0f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 28, currentY);
      ctx.lineTo(cardX + cardW - 28, currentY);
      ctx.stroke();
      currentY += 20;

      ctx.fillStyle = '#1a1a1a';
      ctx.font = `bold ${26}px -apple-system, sans-serif`;
      const titleText = truncateText(schedule.title || '(无标题)', 24);
      ctx.fillText(titleText, cardX + 28, currentY);
      currentY += 42;

      // === 备注 ===
      if (schedule.note) {
        ctx.fillStyle = '#555';
        ctx.font = `21px -apple-system, sans-serif`;
        const noteLines = wrapText(ctx, schedule.note, cardW - 56, { fontSize: 21, maxLines: 5 });
        noteLines.forEach(line => {
          ctx.fillText(line, cardX + 28, currentY);
          currentY += 32;
        });
      }

      // === 分类标签 ===
      if (schedule.category) {
        currentY += 10;
        const catLabel = getScheduleCatLabel(schedule.category);
        ctx.fillStyle = `${theme.bg}15`;
        const tw = ctx.measureText(catLabel).width + 24;
        roundRect(ctx, cardX + 28, currentY, tw, 30, 15);
        ctx.fill();
        ctx.fillStyle = theme.bg;
        ctx.font = `18px -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(catLabel, cardX + 28 + tw / 2, currentY + 21);
      }

      // === 底部信息 ===
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bbb';
      ctx.font = `16px -apple-system, sans-serif`;
      ctx.fillText('来自奔云笔 · 日程管理', cardX + 28, cardY + cardH - 22);

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = `14px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('长按识别或打开小程序查看详情', width / 2, height - 15);

      wx.canvasToTempFilePath({
        canvas,
        success(res) { resolve(res.tempFilePath); },
        fail(err) { console.error('生成日程卡片失败:', err); reject(err); }
      });
    } catch (e) {
      console.error('绘制日程卡片异常:', e);
      reject(e);
    }
  });
}

/**
 * 分享日程到好友
 */
function shareSchedule(schedule) {
  return generateScheduleCard(schedule).then(tempPath => ({
    title: (schedule.title || '我的日程') + ' - 奔云笔',
    path: '/pages/schedule/schedule',
    imageUrl: tempPath
  }));
}

/**
 * 保存分享卡片到相册
 * @param {String} tempPath 临时图片路径
 */
/** 隐私授权缓存：已同意过则后续跳过弹窗 */
let _privacyOk = false;

function saveToAlbum(tempPath) {
  return new Promise((resolve, reject) => {
    if (!tempPath) {
      wx.showToast({ title: '图片生成失败', icon: 'none' });
      return reject(new Error('empty path'));
    }

    const doSave = () => {
      wx.saveImageToPhotosAlbum({
        filePath: tempPath,
        success() {
          wx.showToast({ title: '已保存到相册', icon: 'success' });
          resolve();
        },
        fail(err) {
          const msg = (err && err.errMsg) || '';
          if (/deny|reject|auth|permission|allow|authorize/i.test(msg)) {
            wx.showModal({
              title: '需要相册权限',
              content: '保存图片需要访问您的相册，请在设置中允许后重试',
              confirmText: '去设置',
              success(res) { if (res.confirm) wx.openSetting(); }
            });
          } else {
            wx.previewImage({
              urls: [tempPath],
              complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
            });
          }
          reject(err);
        }
      });
    };

    // 已通过隐私检查 → 直接保存
    if (_privacyOk) { return doSave(); }

    // 先用 getPrivacySetting 判断是否已授权，避免重复弹窗
    if (wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (privacyRes) => {
          if (!privacyRes.needAuthorization) {
            // 已授权，不再弹窗
            _privacyOk = true;
            doSave();
          } else if (wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              success() {
                _privacyOk = true;
                doSave();
              },
              fail() {
                wx.previewImage({
                  urls: [tempPath],
                  complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
                });
                reject(new Error('privacy denied'));
              }
            });
          } else {
            doSave();
          }
        },
        fail: () => {
          // 降级：走原有隐私授权流程
          if (wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              success() { _privacyOk = true; doSave(); },
              fail() {
                wx.previewImage({
                  urls: [tempPath],
                  complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
                });
                reject(new Error('privacy denied'));
              }
            });
          } else {
            doSave();
          }
        }
      });
    } else if (wx.requirePrivacyAuthorize) {
      // 低版本基础库：走隐私授权
      wx.requirePrivacyAuthorize({
        success() {
          _privacyOk = true;
          doSave();
        },
        fail() {
          wx.previewImage({
            urls: [tempPath],
            complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
          });
          reject(new Error('privacy denied'));
        }
      });
    } else {
      doSave();
    }
  });
}

module.exports = { generateShareCard, shareNote, generateScheduleCard, shareSchedule, saveToAlbum };
