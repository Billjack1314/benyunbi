/**
 * 统一日期时间工具模块
 * 
 * 所有格式化函数基于本地时区（用户设备时区）。
 * 微信小程序中 new Date() 返回用户设备本地时间，无需额外偏移。
 * 
 * 时区说明：
 * - 显示层：使用用户设备本地时间（new Date()），符合用户直觉
 * - 存储层：使用 db.serverDate() 写入云数据库（服务端 UTC+8 时间）
 * - 导出层：使用 localDateTimeStr() 输出本地时间字符串，避免 ISO UTC 混淆
 */

const WEEK_DAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/**
 * 补零
 */
function pad(n) {
  return String(n).padStart(2, '0');
}

/** 安全转为 Date 对象 */
function _toDate(v) {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 日期键 YYYY-MM-DD（用于分组、比较、存储键）
 */
function dateKey(date) {
  const d = _toDate(date);
  if (!d) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 当前日期键 */
function todayKey() {
  return dateKey(new Date());
}

/**
 * 相对时间（简洁版）
 * 刚刚 / X分钟前 / X小时前 / X天前 / MM-DD
 */
function relativeTime(date, nowDate) {
  const d = _toDate(date);
  if (!d) return '';
  const now = nowDate || new Date();
  const diff = now.getTime() - d.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';

  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 智能时间（完整版）
 * 刚刚 / X分钟前 / 今天 HH:MM / 昨天 HH:MM / M月D日 HH:MM / YYYY年M月D日
 */
function smartTime(date, nowDate) {
  const d = _toDate(date);
  if (!d) return '未设置';
  const now = nowDate || new Date();
  const diff = now - d;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';

  if (d.toDateString() === now.toDateString()) {
    return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return '昨天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  if (d.getFullYear() === now.getFullYear()) {
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

/** 时间字符串 HH:MM */
function timeStr(date) {
  const d = _toDate(date);
  if (!d) return '';
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/** 完整时间 HH:MM:SS */
function timeFull(date) {
  const d = _toDate(date);
  if (!d) return '';
  return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

/** 中文日期时间 M月D日 HH:MM */
function dateTimeCN(date) {
  const d = _toDate(date);
  if (!d) return '';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/** 斜杠日期时间 M/D HH:MM */
function dateTimeSlash(date) {
  const d = _toDate(date);
  if (!d) return '';
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/** 日期路径 YYYY/MM/DD */
function datePath(date) {
  const d = _toDate(date);
  if (!d) return '';
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}

/** 中文日期 YYYY年M月D日 */
function datePathCN(date) {
  const d = _toDate(date);
  if (!d) return '';
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 完整中文日期 M月DD日 周X */
function dateFullCN(date) {
  const d = _toDate(date);
  if (!d) return '';
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEK_DAYS[d.getDay()]}`;
}

/** 短日期 M/D */
function dateShort(date) {
  const d = _toDate(date);
  if (!d) return '';
  return (d.getMonth() + 1) + '/' + d.getDate();
}

/**
 * 完整日期时间 YYYY-MM-DD HH:MM:SS（本地时间，替代 toISOString）
 */
function localDateTimeStr(date) {
  const d = _toDate(date);
  if (!d) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * 本地日期字符串 YYYY-MM-DD（替代 toISOString().slice(0,10)）
 */
function localDateStr(date) {
  return dateKey(date);
}

/**
 * 获取周范围（周一 00:00:00 ~ 周日 23:59:59.999）
 */
function getWeekRange(baseDate) {
  const now = baseDate ? new Date(baseDate) : new Date();
  const dayOfWeek = now.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday, sunday };
}

/** 判断是否为今天 */
function isToday(date) {
  const d = _toDate(date);
  return d ? d.toDateString() === new Date().toDateString() : false;
}

/** 判断是否为昨天 */
function isYesterday(date) {
  const d = _toDate(date);
  if (!d) return false;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return d.toDateString() === yesterday.toDateString();
}

module.exports = {
  pad,
  dateKey,
  todayKey,
  relativeTime,
  smartTime,
  timeStr,
  timeFull,
  dateTimeCN,
  dateTimeSlash,
  datePath,
  datePathCN,
  dateFullCN,
  dateShort,
  localDateTimeStr,
  localDateStr,
  getWeekRange,
  isToday,
  isYesterday,
  WEEK_DAYS
};
