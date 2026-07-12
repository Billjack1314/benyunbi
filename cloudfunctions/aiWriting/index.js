const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event, context) => {
  const { action, text } = event;

  if (!text || !text.trim()) {
    return { ok: false, error: '没有可处理的文字' };
  }

  const prompts = {
    polish: '请润色以下文字，使其更加流畅优美、通顺自然，保持原意不变。只输出结果文本：\n\n',
    condense: '请精简缩写以下文字，保留核心要点。只输出结果文本：\n\n',
    expand: '请详细扩写以下文字，增加细节和深度。只输出结果文本：\n\n',
    summarize: '请用一句话摘要以下文字的核心主旨。只输出摘要：\n\n'
  };

  const prompt = (prompts[action] || prompts.polish) + text;

  try {
    // 方式1: openapi.cloudbaseAI.callModel（旧接口，不需要AI+）
    if (cloud.openapi && cloud.openapi.cloudbaseAI) {
      const res = await cloud.openapi.cloudbaseAI.callModel({
        model: 'hunyuan-lite',
        messages: [
          { role: 'user', content: prompt }
        ]
      });
      console.log('[aiWriting] openapi 返回:', JSON.stringify(res).slice(0, 500));

      if (res && res.result && res.result.response) {
        return { ok: true, result: res.result.response.trim() };
      }
      // 尝试其他格式
      if (res && res.choices && res.choices[0]) {
        return { ok: true, result: res.choices[0].message?.content?.trim() || String(res.choices[0]).trim() };
      }
      return { ok: false, error: 'AI返回格式未知', raw: JSON.stringify(res).slice(0, 300) };
    }

    // 方式2: 尝试 extend.AI
    if (cloud.extend && cloud.extend.AI) {
      const model = cloud.extend.AI.createModel('cloudbase');
      const res = await model.generateText({
        model: 'hy3-preview',
        messages: [
          { role: 'system', content: '你是一个专业写作助手，按要求处理文字并只返回结果，不加额外说明。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      });
      
      if (res && res.choices && res.choices[0] && res.choices[0].message) {
        return { ok: true, result: res.choices[0].message.content.trim() };
      }
    }

    return { ok: false, error: '云函数环境不支持AI调用，请前往云开发控制台开通AI+能力' };

  } catch (e) {
    console.error('[aiWriting] 调用失败:', e.message, e.stack);
    return { ok: false, error: e.message || 'AI服务调用失败' };
  }
};
