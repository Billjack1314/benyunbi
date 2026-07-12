"""
TabBar 图标自动生成脚本
使用 Python PIL 绘制原创几何图标，100% 免费，无任何版权风险
许可证：MIT（与项目一致）
"""

from PIL import Image, ImageDraw
import os

SIZE = 81  # 微信 TabBar 图标推荐尺寸
OUTPUT_DIR = "miniprogram/images"

# 颜色定义
COLOR_GRAY = (153, 153, 153)       # 未选中 #999999
COLOR_TEAL = (45, 139, 122)        # 选中 #2D8B7A
CENTER = SIZE // 2


def create_icon_base():
    """创建透明背景的画布"""
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def draw_note_icon(draw, color):
    """笔记图标 — 文档 + 横线"""
    # 文档外框
    margin = 14
    top = 10
    fold = 22  # 折角大小
    draw.rectangle([margin, top, SIZE - margin, SIZE - margin], outline=color, width=3)
    # 折角
    draw.polygon([
        (SIZE - margin - fold, top),
        (SIZE - margin, top + fold),
        (SIZE - margin - fold, top + fold)
    ], outline=color, width=3)
    draw.line([(SIZE - margin - fold, top), (SIZE - margin - fold, top + fold)], fill=color, width=3)
    draw.line([(SIZE - margin - fold, top + fold), (SIZE - margin, top + fold)], fill=color, width=3)
    # 文字横线
    lx1 = margin + 10
    lx2 = SIZE - margin - fold - 8
    for y in range(28, 55, 11):
        draw.line([(lx1, y), (lx2, y)], fill=color, width=3)


def draw_todo_icon(draw, color):
    """待办图标 — 复选框 + 勾"""
    margin = 14
    # 方框
    box_size = 32
    box_x = (SIZE - box_size) // 2
    box_y = (SIZE - box_size) // 2 + 2
    draw.rounded_rectangle(
        [box_x, box_y, box_x + box_size, box_y + box_size],
        radius=6, outline=color, width=3
    )
    # 对勾
    cx, cy = box_x + box_size // 2, box_y + box_size // 2
    draw.line([(cx - 9, cy), (cx - 2, cy + 7), (cx + 10, cy - 8)], fill=color, width=3, joint="curve")


def draw_checkin_icon(draw, color):
    """打卡图标 — 圆形 + 对勾（签到风格）"""
    r = 22
    # 外圆
    draw.ellipse([CENTER - r, CENTER - r, CENTER + r, CENTER + r], outline=color, width=3)
    # 对勾
    draw.line([(CENTER - 9, CENTER + 1), (CENTER - 2, CENTER + 8), (CENTER + 10, CENTER - 7)],
              fill=color, width=3, joint="curve")


def draw_schedule_icon(draw, color):
    """日程图标 — 日历"""
    margin = 14
    cal_w = SIZE - margin * 2
    cal_h = SIZE - margin * 2 - 6
    # 日历外框
    draw.rounded_rectangle(
        [margin, margin + 4, margin + cal_w, margin + cal_h + 4],
        radius=6, outline=color, width=3
    )
    # 顶部横条
    draw.rectangle([margin + 2, margin + 4, margin + cal_w - 2, margin + 18], fill=color)
    # 日期数字（用方块模拟）
    dots_y = [32, 45]
    for row, y in enumerate(dots_y):
        for col in range(3):
            dx = margin + 8 + col * 17
            if row == 0:
                draw.rectangle([dx, y, dx + 8, y + 7], fill=color)
            else:
                if col == 1:
                    draw.rectangle([dx, y, dx + 8, y + 7], fill=color)
                else:
                    draw.rectangle([dx, y, dx + 8, y + 7], outline=color, width=2)


def draw_mine_icon(draw, color):
    """我的图标 — 人物轮廓"""
    # 头部（圆）
    head_r = 10
    head_y = 18
    draw.ellipse([CENTER - head_r, head_y - head_r, CENTER + head_r, head_y + head_r],
                 outline=color, width=3)
    # 身体（半圆 + 竖线）
    body_top = head_y + head_r + 3
    body_w = 26
    body_h = 28
    draw.arc([CENTER - body_w // 2, body_top, CENTER + body_w // 2, body_top + body_h * 2],
             start=0, end=180, fill=color, width=3)
    # 竖线到身体底部
    draw.line([(CENTER - body_w // 2, body_top + body_h // 2),
               (CENTER - body_w // 2, body_top + body_h + 8)], fill=color, width=3)
    draw.line([(CENTER + body_w // 2, body_top + body_h // 2),
               (CENTER + body_w // 2, body_top + body_h + 8)], fill=color, width=3)


def center_crop_square(img):
    """如果图像不是正方形，裁剪到中心正方形"""
    w, h = img.size
    if w == h:
        return img
    s = min(w, h)
    left = (w - s) // 2
    top = (h - s) // 2
    return img.crop((left, top, left + s, top + s))


def generate_icon(name, color):
    """生成一个图标并返回 Image 对象"""
    img = create_icon_base()
    draw = ImageDraw.Draw(img)

    icon_drawers = {
        "note": draw_note_icon,
        "todo": draw_todo_icon,
        "checkin": draw_checkin_icon,
        "schedule": draw_schedule_icon,
        "mine": draw_mine_icon,
    }

    drawer = icon_drawers.get(name)
    if drawer:
        drawer(draw, color)

    # 缩放到 81x81（如有需要）
    img = center_crop_square(img)
    if img.size != (SIZE, SIZE):
        img = img.resize((SIZE, SIZE), Image.LANCZOS)

    return img


def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    tabs = [
        ("note", "笔记"),
        ("todo", "待办"),
        ("checkin", "打卡"),
        ("schedule", "日程"),
        ("mine", "我的"),
    ]

    print("正在生成 TabBar 图标...")
    print(f"  未选中颜色: #{COLOR_GRAY[0]:02X}{COLOR_GRAY[1]:02X}{COLOR_GRAY[2]:02X}")
    print(f"  选中颜色:   #{COLOR_TEAL[0]:02X}{COLOR_TEAL[1]:02X}{COLOR_TEAL[2]:02X}")
    print(f"  尺寸:       {SIZE}×{SIZE} px")
    print()

    generated = []
    for name, label in tabs:
        # 未选中（灰色）
        img_normal = generate_icon(name, COLOR_GRAY)
        normal_path = os.path.join(OUTPUT_DIR, f"{name}.png")
        img_normal.save(normal_path, "PNG")

        # 选中（墨绿色）
        img_active = generate_icon(name, COLOR_TEAL)
        active_path = os.path.join(OUTPUT_DIR, f"{name}-active.png")
        img_active.save(active_path, "PNG")

        size_kb = os.path.getsize(normal_path) / 1024
        generated.append(f"  ✓ {label}: {name}.png / {name}-active.png ({size_kb:.1f} KB)")

    print()
    for g in generated:
        print(g)

    print(f"\n✅ 全部完成！共生成 {len(generated) * 2} 个图标文件")
    print(f"   输出目录: {os.path.abspath(OUTPUT_DIR)}")
    print(f"   许可证:   MIT — 100% 免费，无版权风险")


if __name__ == "__main__":
    main()
