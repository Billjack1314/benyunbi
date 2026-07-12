// 白噪音生成器 - 程序化生成 WAV 音频
const SAMPLE_RATE = 22050;
const CHUNK_SEC = 4; // 每次生成4秒循环

// WAV 文件写入工具
function writeString(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function makeWav(samples) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);
  for (let i = 0; i < numSamples; i++) {
    view.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, samples[i] * 32767)), true);
  }
  return buffer;
}

// 生成不同音效的采样数组
const generators = {
  // 白噪音
  white(samples) {
    for (let i = 0; i < samples; i++) {
      this._buf[i] = (Math.random() * 2 - 1) * 0.15;
    }
  },
  // 雨声 - 带包络的随机脉冲
  rain(samples) {
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      const base = Math.random() * 2 - 1;
      const envelope = 0.12 + 0.03 * Math.sin(t * 0.7) * Math.sin(t * 1.3);
      this._buf[i] = base * envelope;
    }
  },
  // 森林 - 低频嗡 + 随机虫鸣
  forest(samples) {
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      const wind = (Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.1) * 0.3 + Math.sin(t * 5.7) * 0.2) * 0.06;
      const bugs = Math.random() * 0.03 * (0.5 + 0.5 * Math.sin(t * 8));
      this._buf[i] = wind + bugs;
    }
  },
  // 咖啡馆 - 低频背景+随机人声模拟
  cafe(samples) {
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      const bg = (Math.random() * 2 - 1) * 0.08;
      const murmur = Math.random() < 0.03 ? (Math.random() * 2 - 1) * 0.15 : 0;
      this._buf[i] = bg + murmur;
    }
  },
  // 钢琴简单旋律 - 单音重复
  piano(samples) {
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      const note = 440 * (1 + Math.floor(t / 0.8) % 4 * 0.15);
      const tone = Math.sin(2 * Math.PI * note * t) * Math.exp(-((t % 0.8) * 3));
      this._buf[i] = tone * 0.15;
    }
  }
};

// 类型配置
const NOISE_TYPES = [
  { key: 'none', name: '无音效', icon: '🔇' },
  { key: 'white', name: '白噪音', icon: '🌫️' },
  { key: 'rain', name: '雨声', icon: '🌧️' },
  { key: 'forest', name: '森林', icon: '🌲' },
  { key: 'cafe', name: '咖啡馆', icon: '☕' },
  { key: 'piano', name: '钢琴', icon: '🎹' },
];

function generateNoise(typeKey) {
  const gen = generators[typeKey];
  if (!gen) return null;
  const numSamples = SAMPLE_RATE * CHUNK_SEC;
  // 使用 Float32Array 直接生成，避免 Array.from() 的大数组内存分配
  try {
    gen._buf = new Float32Array(numSamples);
    gen.call(gen, numSamples);
    return makeWav(gen._buf);
  } catch (e) {
    console.error('白噪音采样生成失败', typeKey, e);
    return null;
  }
}

function getNoiseTypes() {
  return NOISE_TYPES;
}

module.exports = { generateNoise, getNoiseTypes, NOISE_TYPES };
