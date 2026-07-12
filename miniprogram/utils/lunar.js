// 农历计算工具
// 纯数学算法，无需网络请求，完全免费

// 农历数据 1900-2100
// 每个数字代表一年：前4位(0-3)表示闰月月份(0=无闰月)，后12位(4-15)表示该月大小(1=30天,0=29天)
const LUNAR_INFO = [
  0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,
  0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,
  0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,
  0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,
  0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,
  0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0,
  0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,
  0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b6a0,0x195a6,
  0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,
  0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,
  0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,
  0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,
  0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,
  0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,
  0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0,
  0x14b63,0x09370,0x049f8,0x04970,0x064b0,0x168a6,0x0ea50,0x06aa0,0x1a6c4,0x0aae0,
  0x0a2e0,0x0d2e3,0x0c960,0x0d557,0x0d4a0,0x0da50,0x05d55,0x056a0,0x0a6d0,0x055d4,
  0x052d0,0x0a9b8,0x0a950,0x0b4a0,0x0b6a6,0x0ad50,0x055a0,0x0aba4,0x0a5b0,0x052b0,
  0x0b273,0x06930,0x07337,0x06aa0,0x0ad50,0x14b55,0x04b60,0x0a570,0x054e4,0x0d160,
  0x0e968,0x0d520,0x0daa0,0x16aa6,0x056d0,0x04ae0,0x0a9d4,0x0a4d0,0x0d150,0x0f252,
  0x0d520
];

// 天干
const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
// 地支
const ZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
// 生肖
const SHENG_XIAO = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪'];
// 农历月份
const LUNAR_MONTH = ['正','二','三','四','五','六','七','八','九','十','冬','腊'];
// 农历日期
const LUNAR_DAY = [
  '','初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
  '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
  '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'
];

// ===== 核心算法 =====

/** 获取农历年的总天数 */
function getLunarYearDays(year) {
  let sum = 348; // 12个月 * 29天
  for (let i = 0; i < 12; i++) {
    sum += (LUNAR_INFO[year - 1900] >> (15 - i)) & 1 ? 1 : 0;
  }
  const leap = getLeapMonth(year);
  if (leap) sum += (LUNAR_INFO[year - 1900] >> (15 - leap)) & 1 ? 30 : 29;
  return sum;
}

/** 获取农历年闰月月份，0=无闰月 */
function getLeapMonth(year) {
  return LUNAR_INFO[year - 1900] & 0xf;
}

/** 获取农历月天数，month=1..12，leap=false表示平月 */
function getLunarMonthDays(year, month, leap) {
  if (leap && month === getLeapMonth(year)) {
    return (LUNAR_INFO[year - 1900] >> (15 - month)) & 1 ? 30 : 29;
  }
  return (LUNAR_INFO[year - 1900] >> (15 - month)) & 1 ? 30 : 29;
}

/**
 * 公历转农历
 * @param {Date|Number} solarDate - Date对象或时间戳
 * @returns {{ year, month, day, leap, yearName, monthName, dayName, zodiac, fullName }}
 */
function solarToLunar(solarDate) {
  if (!(solarDate instanceof Date)) {
    solarDate = new Date(solarDate);
  }

  const baseDate = new Date(1900, 0, 31);
  let offset = Math.floor((solarDate - baseDate) / 86400000);

  // 确定农历年
  let year, daysCount;
  for (year = 1900; year <= 2100 && offset > 0; year++) {
    daysCount = getLunarYearDays(year);
    offset -= daysCount;
  }
  if (offset < 0) { offset += daysCount; year--; }

  // 确定农历月（含闰月）
  const leapMonth = getLeapMonth(year);
  let isLeap = false;
  let month;
  for (month = 1; month <= 12 && offset > 0; month++) {
    let monthDays;
    if (leapMonth > 0 && month === leapMonth + 1 && !isLeap) {
      month--;
      isLeap = true;
      monthDays = getLunarMonthDays(year, month, true);
    } else {
      monthDays = getLunarMonthDays(year, month, false);
    }
    offset -= monthDays;
    if (isLeap && month === leapMonth + 1) isLeap = false;
    if (offset < 0) { offset += monthDays; break; }
  }

  const day = offset + 1;
  const leap = (leapMonth > 0 && month > leapMonth);

  const zodiac = GAN[(year - 4) % 10] + ZHI[(year - 4) % 12];
  const shengxiao = SHENG_XIAO[(year - 4) % 12];

  const monthName = (leap ? '闰' : '') + LUNAR_MONTH[month - 1] + '月';
  const dayName = LUNAR_DAY[day];
  const yearName = zodiac + '年（' + shengxiao + '）';

  return {
    year,           // 农历年
    month,          // 农历月(1-12)
    day,            // 农历日(1-30)
    leap: leap,     // 是否闰月
    yearName,       // 如 "丙午年（马）"
    monthName,      // 如 "五月" 或 "闰五月"
    dayName,        // 如 "初一"
    zodiac,         // 天干地支 如 "丙午"
    shengxiao,      // 生肖 如 "马"
    fullName: monthName + dayName  // 如 "五月初五"
  };
}

// ===== 传统农历节日 =====
const LUNAR_FESTIVALS = {
  '1-1':  { name: '春节', emoji: '🧧' },
  '1-15': { name: '元宵节', emoji: '🏮' },
  '2-2':  { name: '龙抬头', emoji: '🐉' },
  '5-5':  { name: '端午节', emoji: '🐲' },
  '7-7':  { name: '七夕', emoji: '🌟' },
  '7-15': { name: '中元节', emoji: '🕯️' },
  '8-15': { name: '中秋节', emoji: '🌕' },
  '9-9':  { name: '重阳节', emoji: '🌼' },
  '12-30':{ name: '除夕', emoji: '🧨' },
  '12-29':{ name: '除夕', emoji: '🧨' }  // 小月除夕廿九
};

// ===== 公历节日 =====
const SOLAR_FESTIVALS = {
  '1-1':   { name: '元旦', emoji: '🎉' },
  '2-14':  { name: '情人节', emoji: '💕' },
  '3-8':   { name: '妇女节', emoji: '👩' },
  '3-12':  { name: '植树节', emoji: '🌳' },
  '4-1':   { name: '愚人节', emoji: '😜' },
  '5-1':   { name: '劳动节', emoji: '👷' },
  '5-4':   { name: '青年节', emoji: '🎓' },
  '6-1':   { name: '儿童节', emoji: '👶' },
  '7-1':   { name: '建党节', emoji: '🏛️' },
  '8-1':   { name: '建军节', emoji: '🪖' },
  '9-10':  { name: '教师节', emoji: '📚' },
  '10-1':  { name: '国庆节', emoji: '🇨🇳' },
  '10-31': { name: '万圣节', emoji: '🎃' },
  '12-24': { name: '平安夜', emoji: '🎄' },
  '12-25': { name: '圣诞节', emoji: '🎅' }
};

// ===== 法定节假日（含调休）=====
// 格式: { date: 'YYYY-M-D', name: '名称', isOffDay: true(放假)/false(上班) }
// 2026年中国法定节假日安排（实际使用时需每年更新）
const STATUTORY_HOLIDAYS_2026 = {
  // 元旦: 1月1日放假1天
  '2026-1-1':  { name: '元旦', text: '休', isOffDay: true },
  // 春节: 2月16日(除夕)~2月23日放假
  '2026-2-16': { name: '除夕', text: '休', isOffDay: true },
  '2026-2-17': { name: '春节', text: '休', isOffDay: true },
  '2026-2-18': { name: '春节', text: '休', isOffDay: true },
  '2026-2-19': { name: '春节', text: '休', isOffDay: true },
  '2026-2-20': { name: '春节', text: '休', isOffDay: true },
  '2026-2-21': { name: '春节', text: '休', isOffDay: true },
  '2026-2-22': { name: '春节', text: '休', isOffDay: true },
  '2026-2-23': { name: '春节', text: '休', isOffDay: true },
  '2026-2-14': { name: '春节调班', text: '班', isOffDay: false },
  '2026-2-28': { name: '春节调班', text: '班', isOffDay: false },
  // 清明节: 4月5日放假，与周末连休
  '2026-4-5':  { name: '清明节', text: '休', isOffDay: true },
  // 劳动节: 5月1日~5月5日放假
  '2026-5-1':  { name: '劳动节', text: '休', isOffDay: true },
  '2026-5-2':  { name: '劳动节', text: '休', isOffDay: true },
  '2026-5-3':  { name: '劳动节', text: '休', isOffDay: true },
  '2026-5-4':  { name: '劳动节', text: '休', isOffDay: true },
  '2026-5-5':  { name: '劳动节', text: '休', isOffDay: true },
  '2026-4-26': { name: '劳动节调班', text: '班', isOffDay: false },
  '2026-5-9':  { name: '劳动节调班', text: '班', isOffDay: false },
  // 端午节: 6月19日放假，与周末连休
  '2026-6-19': { name: '端午节', text: '休', isOffDay: true },
  // 中秋节: 9月27日放假（中秋调班日期待国务院公布，此处为估算）
  '2026-9-27': { name: '中秋节', text: '休', isOffDay: true },
  // 国庆节: 10月1日~10月7日放假
  '2026-10-1': { name: '国庆节', text: '休', isOffDay: true },
  '2026-10-2': { name: '国庆节', text: '休', isOffDay: true },
  '2026-10-3': { name: '国庆节', text: '休', isOffDay: true },
  '2026-10-4': { name: '国庆节', text: '休', isOffDay: true },
  '2026-10-5': { name: '国庆节', text: '休', isOffDay: true },
  '2026-10-6': { name: '国庆节', text: '休', isOffDay: true },
  '2026-10-7': { name: '国庆节', text: '休', isOffDay: true },
  '2026-9-20': { name: '国庆调班', text: '班', isOffDay: false },
  '2026-10-10':{ name: '国庆调班', text: '班', isOffDay: false }
};

// 2027年法定节假日（预置）
const STATUTORY_HOLIDAYS_2027 = {
  '2027-1-1':  { name: '元旦', text: '休', isOffDay: true },
  '2027-2-5':  { name: '除夕', text: '休', isOffDay: true },
  '2027-2-6':  { name: '春节', text: '休', isOffDay: true },
  '2027-2-7':  { name: '春节', text: '休', isOffDay: true },
  '2027-2-8':  { name: '春节', text: '休', isOffDay: true },
  '2027-2-9':  { name: '春节', text: '休', isOffDay: true },
  '2027-2-10': { name: '春节', text: '休', isOffDay: true },
  '2027-2-11': { name: '春节', text: '休', isOffDay: true },
  '2027-2-12': { name: '春节', text: '休', isOffDay: true },
  '2027-4-25': { name: '清明节', text: '休', isOffDay: true },
  '2027-5-1':  { name: '劳动节', text: '休', isOffDay: true },
  '2027-5-2':  { name: '劳动节', text: '休', isOffDay: true },
  '2027-5-3':  { name: '劳动节', text: '休', isOffDay: true },
  '2027-5-4':  { name: '劳动节', text: '休', isOffDay: true },
  '2027-5-5':  { name: '劳动节', text: '休', isOffDay: true },
  '2027-6-9':  { name: '端午节', text: '休', isOffDay: true },
  '2027-9-15': { name: '中秋节', text: '休', isOffDay: true },
  '2027-10-1': { name: '国庆节', text: '休', isOffDay: true },
  '2027-10-2': { name: '国庆节', text: '休', isOffDay: true },
  '2027-10-3': { name: '国庆节', text: '休', isOffDay: true },
  '2027-10-4': { name: '国庆节', text: '休', isOffDay: true },
  '2027-10-5': { name: '国庆节', text: '休', isOffDay: true },
  '2027-10-6': { name: '国庆节', text: '休', isOffDay: true },
  '2027-10-7': { name: '国庆节', text: '休', isOffDay: true }
};

// 合并所有年份的法定节假日
const ALL_HOLIDAYS = Object.assign(
  {},
  STATUTORY_HOLIDAYS_2026,
  STATUTORY_HOLIDAYS_2027
);

/**
 * 获取法定节假日信息
 * @param {Date} date
 * @returns {Object|null}
 */
function getStatutoryHoliday(date) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const key = `${y}-${m}-${d}`;
  return ALL_HOLIDAYS[key] || null;
}

/**
 * 获取指定日期的完整节日/假日信息
 * @param {Date} date
 * @returns {{ solarFestival, lunarFestival, statutory, lunar }}
 */
function getDateInfo(date) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();

  // 公历节日
  const solarKey = `${m}-${d}`;
  const solarFestival = SOLAR_FESTIVALS[solarKey] || null;

  // 法定节假日
  const statutory = getStatutoryHoliday(date);

  // 农历
  const lunar = solarToLunar(date);
  const lunarFestivalKey = `${lunar.month}-${lunar.day}`;
  const lunarFestival = LUNAR_FESTIVALS[lunarFestivalKey] || null;

  return {
    solarFestival,
    lunarFestival,
    statutory,
    lunar
  };
}

module.exports = {
  solarToLunar,
  getDateInfo,
  getStatutoryHoliday,
  LUNAR_FESTIVALS,
  SOLAR_FESTIVALS,
  STATUTORY_HOLIDAYS_2026
};
