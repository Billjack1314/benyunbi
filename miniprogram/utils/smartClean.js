// 智能清理工具
// 一键清理超N天未编辑的空笔记 / 已完成的待办

const dateUtil = require('./dateUtil');

// 延迟获取数据库实例，避免模块加载时云环境未就绪导致报错
function getDB() {
  return wx.cloud.database();
}

/**
 * 执行智能扫描（不删除，仅返回统计信息）
 * @param {Object} options
 * @param {Number} options.noteDays 笔记未编辑天数阈值，默认 30 天
 * @param {Number} options.todoDays 待办完成天数阈值，默认 7 天
 * @returns {Promise<Object>} 统计结果
 */
function scan(options = {}) {
  const noteDays = options.noteDays || 30;
  const todoDays = options.todoDays || 7;
  
  const cutoffDate = new Date();
  const noteCutoff = new Date(cutoffDate.getTime() - noteDays * 86400000);
  const todoCutoff = new Date(cutoffDate.getTime() - todoDays * 86400000);
  
  return new Promise((resolve, reject) => {
    const db = getDB();
    // 并行查询笔记和待办
    Promise.all([
      // 1. 空笔记（无内容或内容极短）且超 N 天未编辑、未删除
      db.collection('notes')
        .where({
          content: db.command.in(['', null]),
          updatedAt: db.command.lt(noteCutoff),
          deleted: db.command.neq(true)
        })
        .limit(100)
        .get(),
      
      // 2. 已完成的待办且超 N 天
      db.collection('todos')
        .where({
          completed: true,
          updatedAt: db.command.lt(todoCutoff)
        })
        .limit(100)
        .get()
    ]).then(([noteRes, todoRes]) => {
      // 过滤空笔记（内容为空或长度 < 5）
      const emptyNotes = (noteRes.data || []).filter(n => 
        (!n.content || n.content.trim().length < 5) && n.updatedAt
      );
      
      resolve({
        noteCount: emptyNotes.length,
        todoCount: (todoRes.data || []).length,
        emptyNotes,
        completedTodos: todoRes.data || [],
        noteCutoff: dateUtil.localDateStr(noteCutoff),
        todoCutoff: dateUtil.localDateStr(todoCutoff),
        totalSizeEstimate: calculateSize(emptyNotes, todoRes.data || [])
      });
    }).catch(err => {
      console.error('扫描失败:', err);
      reject(err);
    });
  });
}

/**
 * 执行清理操作
 * @param {Object} result scan() 返回的结果
 * @param {Object} options
 * @param {Boolean} options.clearNotes 是否清理空笔记
 * @param {Boolean} options.clearTodos 是否清理已完成待办
 * @param {Boolean} options.moveToTrash 是否移入回收站而非永久删除
 */
async function cleanUp(result, options = {}) {
  const { clearNotes = true, clearTodos = true, moveToTrash = true } = options;
  const db = getDB();
  let clearedNotes = 0;
  let clearedTodos = 0;
  const errors = [];
  
  if (clearNotes && result.emptyNotes.length > 0) {
    for (const note of result.emptyNotes) {
      try {
        if (moveToTrash) {
          await db.collection('notes').doc(note._id).update({
            data: { deleted: true, deletedAt: db.serverDate() }
          });
        } else {
          // 删除关联的云存储文件
          if ((note.images || []).length > 0) {
            wx.cloud.deleteFile({ fileList: note.images }).catch(() => {});
          }
          await db.collection('notes').doc(note._id).remove();
        }
        clearedNotes++;
      } catch (e) {
        errors.push(`笔记 ${note._id}: ${e.message}`);
      }
    }
  }
  
  if (clearTodos && result.completedTodos.length > 0) {
    for (const todo of result.completedTodos) {
      try {
        if (moveToTrash) {
          await db.collection('todos').doc(todo._id).update({
            data: { deleted: true, deletedAt: db.serverDate() }
          });
        } else {
          await db.collection('todos').doc(todo._id).remove();
        }
        clearedTodos++;
      } catch (e) {
        errors.push(`待办 ${todo._id}: ${e.message}`);
      }
    }
  }
  
  return { clearedNotes, clearedTodos, errors };
}

function calculateSize(notes, todos) {
  let sizeBytes = 0;
  notes.forEach(n => {
    sizeBytes += (n.content || '').length * 2; // UTF-16 近似
    sizeBytes += (n.images || []).length * 500000; // 假设每张图片 500KB
  });
  todos.forEach(t => {
    sizeBytes += (t.title || '').length * 2 + (t.desc || '').length * 2;
  });
  return sizeBytes;
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

module.exports = { scan, cleanUp, formatSize };
