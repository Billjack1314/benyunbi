const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// ★ 订阅消息模板 ID（需与前端 todo/edit.js 和 schedule/schedule.js 中保持一致）
const TODO_TPL_ID = '7Ik-5vvZXEkoI0qLF1ngXdm84s_CXpOEnkAzCj00F4U';
const SCHEDULE_TPL_ID = '-6-kPluGLk0DyMxr5WJglhru5RP4euAGtoAtS0jjdMg';

// 提醒窗口（分钟）：当前时间 ± 此范围内认定为需提醒
// 设为 3 分钟：定时触发器每 5 分钟执行一次，±3 可覆盖大部分触发间隔偏差，
// 确保平均延迟 ≤ 2.5 分钟（最坏情况约 6~7 分钟）
const REMIND_WINDOW_MIN = 3;

// 每次扫描最大发送数（避免超时和限频）
const MAX_SEND_PER_RUN = 50;

/**
 * 订阅消息提醒云函数
 * 
 * 触发方式：定时触发器（每 5 分钟执行一次）
 * 
 * 功能：
 * 1. 扫描 todos 集合中 notify=true、deadline 在提醒窗口内的未完成待办
 * 2. 扫描 schedules 集合中 notify=true、date+time 在提醒窗口内的未完成日程
 * 3. 调用 cloud.openapi.subscribeMessage.send() 推送提醒
 * 4. 标记 remindedAt 防止重复推送
 *
 * ⚠️ 使用前请确认：
 * - 已在微信公众平台申请「订阅消息」模板并获取模板 ID
 * - 模板 ID 已替换为本文件顶部的 TODO_TPL_ID 和 SCHEDULE_TPL_ID
 * - 模板字段名与下方 sendTodoReminder/sendScheduleReminder 中的 data 字段匹配
 */
exports.main = async (event, context) => {
  const now = new Date();
  console.log('[sendReminder] 开始执行，当前时间:', now.toISOString(), '北京时间:', formatLocalTime(now));

  // notifyAdvance 最大值为 60 分钟，需要扩大查询窗口
  const windowStart = new Date(now.getTime() - (REMIND_WINDOW_MIN + 60) * 60 * 1000);
  const windowEnd = new Date(now.getTime() + REMIND_WINDOW_MIN * 60 * 1000);

  let sentCount = 0;
  let errorCount = 0;

  // ========== 1. 处理待办提醒 ==========
  try {
    const todoResult = await processTodos(now, windowStart, windowEnd, sentCount);
    sentCount += todoResult.sent;
    errorCount += todoResult.errors;
  } catch (err) {
    console.error('[sendReminder] 待办扫描失败:', err);
    errorCount++;
  }

  // ========== 2. 处理日程提醒 ==========
  if (sentCount < MAX_SEND_PER_RUN) {
    try {
      const scheduleResult = await processSchedules(now, windowStart, windowEnd, sentCount);
      sentCount += scheduleResult.sent;
      errorCount += scheduleResult.errors;
    } catch (err) {
      console.error('[sendReminder] 日程扫描失败:', err);
      errorCount++;
    }
  }

  console.log(`[sendReminder] 执行完成，发送: ${sentCount} 条，错误: ${errorCount} 次`);
  return { success: true, sent: sentCount, errors: errorCount };
};

/**
 * 处理待办提醒
 */
async function processTodos(now, windowStart, windowEnd, alreadySent) {
  let sent = 0;
  let errors = 0;

  try {
    // ★ 改用与日程相同的策略：先放宽查询范围，再在 JS 中精确过滤
    // 查 deadline 在未来 24h 内或过去 2h 的未完成待办
    const futureEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const pastStart = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const query = db.collection('todos')
      .where(_.and([
        { notify: true },
        { completed: _.neq(true) },
        { deadline: _.gte(pastStart).and(_.lte(futureEnd)) }
      ]))
      .orderBy('deadline', 'asc')
      .limit(MAX_SEND_PER_RUN - alreadySent);

    const res = await query.get();

    if (!res.data || res.data.length === 0) {
      console.log('[sendReminder] 无待办需提醒 (范围: 2h前~24h后)');
      return { sent, errors };
    }

    console.log(`[sendReminder] 找到 ${res.data.length} 条待办待处理 (范围扩大至 2h前~24h后)`);

    for (const todo of res.data) {
      // ★ 用 notifyAdvance 计算实际提醒时间点
      const advanceMs = (todo.notifyAdvance || 0) * 60 * 1000;
      const effectiveTime = new Date(new Date(todo.deadline).getTime() - advanceMs);
      
      // ★ 时间判断：三种情况需要发送
      // 情况1：now 在 effectiveTime ± 5min 窗口内（正常）
      // 情况2：now 已过 effectiveTime 但同一天尚未提醒（补发迟到提醒）
      // 情况3：now 尚早 → 跳过
      const windowStartMs = effectiveTime.getTime() - REMIND_WINDOW_MIN * 60 * 1000;
      const windowEndMs = effectiveTime.getTime() + REMIND_WINDOW_MIN * 60 * 1000;
      console.log(`[sendReminder] 待办 "${todo.title}" | deadline=${todo.deadline} | notifyAdvance=${todo.notifyAdvance || 0}min | effectiveTime=${effectiveTime.toISOString()} | now=${now.toISOString()} | inWindow=[${new Date(windowStartMs).toISOString()} ~ ${new Date(windowEndMs).toISOString()}]`);
      
      const isPastWindow = now.getTime() > windowEndMs;   // 已过窗口，需补发
      const isBeforeWindow = now.getTime() < windowStartMs; // 时间未到
      if (isBeforeWindow) {
        console.log(`[sendReminder] ⏭️ 待办 "${todo.title}" 时间未到，跳过`);
        continue;
      }

      // 当天内已对同一 deadline 发送过 → 跳过
      let alreadyReminded = false;
      if (todo.remindedAt) {
        const remindedDate = new Date(todo.remindedAt).toDateString();
        const nowDate = now.toDateString();
        console.log(`[sendReminder] 待办 "${todo.title}" remindedAt=${todo.remindedAt} | remindedDeadline=${todo.remindedDeadline} | deadline=${todo.deadline} | 同日=${remindedDate === nowDate}`);
        // ★ 使用 getTime() 比较时间值，避免 Date 对象引用比较问题
        if (remindedDate === nowDate && new Date(todo.remindedDeadline).getTime() === new Date(todo.deadline).getTime()) {
          console.log(`[sendReminder] ⏭️ 待办 "${todo.title}" 今日已发送，跳过（去重）`);
          alreadyReminded = true;
          continue;
        }
      }
      
      if (isPastWindow && !alreadyReminded) {
        console.log(`[sendReminder] ⚡ 待办 "${todo.title}" 已过提醒窗口，补发迟到提醒`);
      }

      if (sent >= MAX_SEND_PER_RUN - alreadySent) break;

      try {
        await sendTodoReminder(todo);
        sent++;
      } catch (e) {
        console.warn('[sendReminder] 发送待办提醒失败:', todo._id, e.message);
        errors++;
      }
    }
  } catch (err) {
    console.error('[sendReminder] 查询待办失败:', err);
    errors++;
  }

  return { sent, errors };
}

/**
 * 处理日程提醒
 */
async function processSchedules(now, windowStart, windowEnd, alreadySent) {
  let sent = 0;
  let errors = 0;

  // 日程的 date（如 "2026-06-14"）+ time（如 "14:00"），需在客户端组装比较
  // 云函数查询策略：按日期先查今天的 schedule
  const todayStr = formatDate(now);
  const tomorrowStr = formatDate(new Date(now.getTime() + 24 * 60 * 60 * 1000));

  try {
    // 查询今天和明天的日程（日期可能在窗口边界）
    const res = await db.collection('schedules')
      .where(_.and([
        { notify: true },
        { completed: _.neq(true) },
        { date: _.or([_.eq(todayStr), _.eq(tomorrowStr)]) }
      ]))
      .limit(MAX_SEND_PER_RUN - alreadySent)
      .get();

    if (!res.data || res.data.length === 0) {
      console.log('[sendReminder] 无日程需提醒');
      return { sent, errors };
    }

    console.log(`[sendReminder] 找到 ${res.data.length} 条日程待检查`);

    for (const schedule of res.data) {
      // 解析日程的时间点
      const scheduleTime = parseScheduleTime(schedule.date, schedule.time);
      if (!scheduleTime) {
        console.log(`[sendReminder] ⏭️ 日程 "${schedule.title}" 无法解析时间 date=${schedule.date} time=${schedule.time}，跳过`);
        continue;
      }

      // ★ 精确时间判断（与待办逻辑一致）
      // 粗筛：是否在宽窗口内（避免漏查）
      const inBroadWindow = scheduleTime >= windowStart && scheduleTime <= windowEnd;
      console.log(`[sendReminder] 日程 "${schedule.title}" | date=${schedule.date} | time=${schedule.time} | scheduleTime=${scheduleTime.toISOString()} | window=[${windowStart.toISOString()} ~ ${windowEnd.toISOString()} | inWindow=${inBroadWindow}`);
      if (!inBroadWindow) {
        console.log(`[sendReminder] ⏭️ 日程 "${schedule.title}" 不在提醒窗口内，跳过`);
        continue;
      }

      // 精筛：±5min 窗口，时间未到则跳过
      const schedWindowStart = new Date(scheduleTime.getTime() - REMIND_WINDOW_MIN * 60 * 1000);
      const schedWindowEnd = new Date(scheduleTime.getTime() + REMIND_WINDOW_MIN * 60 * 1000);
      const isBeforeWindow = now < schedWindowStart;
      if (isBeforeWindow) {
        console.log(`[sendReminder] ⏭️ 日程 "${schedule.title}" 时间未到，跳过（${formatLocalTime(now)} < 窗口起始 ${formatLocalTime(schedWindowStart)}）`);
        continue;
      }

      // 当天内已对同一时间点发送过 → 跳过
      if (schedule.remindedAt) {
        const remindedDate = new Date(schedule.remindedAt).toDateString();
        const nowDate = now.toDateString();
        console.log(`[sendReminder] 日程 "${schedule.title}" remindedAt=${schedule.remindedAt} | remindedDate=${schedule.remindedDate} remindedTime=${schedule.remindedTime} | 同日=${remindedDate === nowDate}`);
        if (remindedDate === nowDate && schedule.remindedTime === schedule.time && schedule.remindedDate === schedule.date) {
          console.log(`[sendReminder] ⏭️ 日程 "${schedule.title}" 今日已发送，跳过（去重）`);
          continue;
        }
      }

      if (sent >= MAX_SEND_PER_RUN - alreadySent) break;

      try {
        await sendScheduleReminder(schedule);
        sent++;
      } catch (e) {
        console.warn('[sendReminder] 发送日程提醒失败:', schedule._id, e.message);
        errors++;
      }
    }
  } catch (err) {
    console.error('[sendReminder] 查询日程失败:', err);
    errors++;
  }

  return { sent, errors };
}

/**
 * 发送待办订阅消息
 */
async function sendTodoReminder(todo) {
  const openid = todo._openid;
  if (!openid) {
    console.warn('[sendReminder] 待办缺少 _openid，跳过:', todo._id);
    return;
  }

  const title = todo.title || '未命名待办';
  const deadlineDate = new Date(todo.deadline);
  const timeStr = formatLocalTime(deadlineDate);
  const remark = todo.remark || '点击查看详情';

  try {
    const result = await cloud.openapi.subscribeMessage.send({
      touser: openid,
      page: 'pages/todo/list',
      data: {
        // ★ 字段名必须与微信公众平台模板完全一致（共4个字段）
        thing1: { value: title.slice(0, 20) },         // 事项主题
        time10: { value: timeStr },                     // 截止时间
        thing4: { value: remark.slice(0, 20) },          // 事项描述
        short_thing20: { value: '请及时处理' }           // 剩余时间提示
      },
      templateId: TODO_TPL_ID,
      miniprogramState: 'formal'
    });
    console.log('[sendReminder] sendTodoReminder API 返回:', JSON.stringify(result));

    // 标记已提醒
    await db.collection('todos').doc(todo._id).update({
      data: {
        remindedAt: new Date(),
        remindedDeadline: todo.deadline
      }
    });

    console.log(`[sendReminder] ✅ 待办提醒已发送: ${title} → ${openid}`);
  } catch (e) {
    console.error(`[sendReminder] 待办发送失败: errCode=${e.errCode}, errMsg=${e.message}, todoId=${todo._id}`);
    // 用户未订阅或取消授权的情况（errCode 43101）
    if (e.errCode === 43101 || (e.message && e.message.includes('not subscribe'))) {
      console.log(`[sendReminder] 用户未订阅，标记 notify=false: ${openid}`);
      await db.collection('todos').doc(todo._id).update({
        data: { notify: false }
      });
      return;
    }
    throw e;
  }
}

/**
 * 发送日程订阅消息
 */
async function sendScheduleReminder(schedule) {
  const openid = schedule._openid || schedule.openid;
  if (!openid) {
    console.warn('[sendReminder] 日程缺少 openid，跳过:', schedule._id);
    return;
  }

  const title = schedule.title || '未命名日程';
  const note = schedule.note || '点击查看详情';

  try {
    const result = await cloud.openapi.subscribeMessage.send({
      touser: openid,
      page: 'pages/schedule/schedule',
      data: {
        // ★ 字段名必须与微信公众平台模板完全一致
        // 日程提醒：thing5(日程标题) / time30(提醒时间) / thing11(备注)
        thing5: { value: title.slice(0, 20) },         // 日程标题
        time30: { value: schedule.date + ' ' + (schedule.time || '') },  // 提醒时间
        thing11: { value: note.slice(0, 20) }            // 备注
      },
      templateId: SCHEDULE_TPL_ID,
      miniprogramState: 'formal'
    });
    console.log('[sendReminder] sendScheduleReminder API 返回:', JSON.stringify(result));

    // 标记已提醒
    await db.collection('schedules').doc(schedule._id).update({
      data: {
        remindedAt: new Date(),
        remindedTime: schedule.time,
        remindedDate: schedule.date
      }
    });

    console.log(`[sendReminder] ✅ 日程提醒已发送: ${title} → ${openid}`);
  } catch (e) {
    console.error(`[sendReminder] 日程发送失败: errCode=${e.errCode}, errMsg=${e.message}, scheduleId=${schedule._id}`);
    if (e.errCode === 43101 || (e.message && e.message.includes('not subscribe'))) {
      console.log(`[sendReminder] 用户未订阅，标记 notify=false: ${openid}`);
      await db.collection('schedules').doc(schedule._id).update({
        data: { notify: false }
      });
      return;
    }
    throw e;
  }
}

/**
 * 解析日程的 date + time → Date 对象
 * @param {string} dateStr - "2026-06-14"
 * @param {string} timeStr - "14:30" 或 "09:00"
 * @returns {Date|null}
 */
function parseScheduleTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  // ★ 手动构造 UTC 时间，避免 setHours() 依赖服务器本地时区
  // 北京时间 = UTC+8，转换公式: UTC = 北京时间 - 8h
  const parts = dateStr.split('-').map(Number);
  const utcHour = h - 8;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], utcHour, m, 0));
}

/**
 * 格式化日期 → "2026-06-14"
 */
function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 格式化本地时间 → "2026-06-14 14:30"（强制按 UTC+8 北京时间）
 */
function formatLocalTime(d) {
  // ★ 云函数运行在 UTC 时区，需手动 +8h 得到北京时间
  const beijingMs = d.getTime() + 8 * 60 * 60 * 1000;
  const bj = new Date(beijingMs);
  const y = bj.getFullYear();
  const m = String(bj.getMonth() + 1).padStart(2, '0');
  const day = String(bj.getDate()).padStart(2, '0');
  const h = String(bj.getHours()).padStart(2, '0');
  const min = String(bj.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}
