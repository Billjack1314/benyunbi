const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

/**
 * 获取「我的」页面统计数据
 * 
 * 策略：服务端拉取全部 trash → 获取全部 notes/todos 的真实 ID 列表 → 内存中排除 → 精确计数
 * 与客户端 fetchAll + 排除 trash 的逻辑完全对齐
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const currentOpenid = wxContext.OPENID;

    // 计算本周范围（周一 00:00:00 ~ 周日 23:59:59.999）
    // 云函数运行在腾讯云服务器（UTC+8），new Date() 即为北京时间
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    // ===== 第一步：拉取当前用户的全部回收站记录 =====
    const allTrash = [];
    let skip = 0;
    const BATCH_SIZE = 100;
    while (true) {
      const res = await db.collection('trash')
        .where({ _openid: currentOpenid })
        .field({ originalId: true, originalCollection: true })
        .skip(skip)
        .limit(BATCH_SIZE)
        .get();

      if (!res.data || res.data.length === 0) break;
      allTrash.push(...res.data);
      if (res.data.length < BATCH_SIZE) break;
      skip += BATCH_SIZE;
    }

    // 收集需要排除的 ID（与客户端逻辑完全一致）
    const trashedNoteIds = new Set();
    const trashedTodoIds = new Set();
    allTrash.forEach(t => {
      if (t.originalCollection === 'notes') trashedNoteIds.add(t.originalId);
      if (t.originalCollection === 'todos') trashedTodoIds.add(t.originalId);
    });

    console.log('[getStats] 回收站: 总=', allTrash.length,
      '需排除笔记=', trashedNoteIds.size, '需排除待办=', trashedTodoIds.size);

    // ===== 第二步：拉取当前用户的全部笔记和待办完整数据 =====
    const [allNotes, allTodos] = await Promise.all([
      fetchAllDocs(db.collection('notes'), currentOpenid),
      fetchAllDocs(db.collection('todos'), currentOpenid)
    ]);

    // 内存中排除已进回收站的
    const validNotes = allNotes.filter(n => !trashedNoteIds.has(n._id));
    const validTodos = allTodos.filter(t => !trashedTodoIds.has(t._id));

    console.log('[getStats] 笔记: 原始=', allNotes.length, '有效=', validNotes.length,
      '待办: 原始=', allTodos.length, '有效=', validTodos.length);

    // ===== 第三步：各维度精确计数（基于有效数据集） =====
    const activeTodos = validTodos.filter(t => !t.completed);
    const doneTodos = validTodos.filter(t => t.completed);

    // 本周新建（createdAt 在本周范围内）
    const weekNotes = validNotes.filter(n => {
      if (!n.createdAt) return false;
      const d = new Date(n.createdAt);
      return d >= monday && d <= sunday;
    });

    const weekTodos = validTodos.filter(t => {
      if (!t.createdAt) return false;
      const d = new Date(t.createdAt);
      return d >= monday && d <= sunday;
    });

    // 本周完成（updatedAt 在本周范围内 && completed === true）
    const weekDone = doneTodos.filter(t => {
      if (!t.updatedAt) return false;
      const d = new Date(t.updatedAt);
      return d >= monday && d <= sunday;
    });

    // 收藏数
    const starredCount = validNotes.filter(n => n.starred === true).length;

    const result = {
      success: true,
      noteCount: validNotes.length,
      todoCount: validTodos.length,
      activeTodoCount: activeTodos.length,
      weekNoteCount: weekNotes.length,
      weekTodoCount: weekTodos.length,
      weekDoneCount: weekDone.length,
      starredCount: starredCount,
      // 调试信息
      _debug: {
        rawNoteTotal: allNotes.length,
        rawTodoTotal: allTodos.length,
        totalTrash: allTrash.length,
        excludedNotes: trashedNoteIds.size,
        excludedTodos: trashedTodoIds.size
      }
    };

    console.log('[getStats] 最终:', JSON.stringify(result));
    return result;

  } catch (err) {
    console.error('[getStats] 统计失败:', err);
    return { success: false, error: err.message };
  }
};

/**
 * 辅助函数：服务端分页拉取集合的全部文档（无 100 条限制）
 */
async function fetchAllDocs(collectionRef, openid) {
  const all = [];
  let skip = 0;
  const BATCH = 100;
  
  while (true) {
    const res = await collectionRef
      .where({ _openid: openid })
      .skip(skip)
      .limit(BATCH)
      .get();

    if (!res.data || res.data.length === 0) break;
    all.push(...res.data);
    if (res.data.length < BATCH) break;
    skip += BATCH;
  }

  return all;
}
