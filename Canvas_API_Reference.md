# Auto.js V8 Canvas API 官方文档参考

> **来源**: [https://www.wuyunai.com/docs/v8/canvas.html](https://www.wuyunai.com/docs/v8/canvas.html)
> **提示**: Canvas 模块本质上是将 Android Canvas 进行包装后的结果。

## 画布基本信息

### canvas.getWidth()
- **返回**: `{number}`
- **描述**: 返回画布当前图层的宽度。

### canvas.getHeight()
- **返回**: `{number}`
- **描述**: 返回画布当前图层的高度。

## 填充与背景

### canvas.drawRGB(r, g, b)
- **参数**:
    - `r`: `{number}` 红色通道值
    - `g`: `{number}` 绿色通道值
    - `b`: `{number}` 蓝色通道值
- **描述**: 将整个可绘制区域填充为 r、g、b 指定的颜色。相当于 `canvas.drawColor(colors.rgb(r, g, b))`。

### canvas.drawARGB(a, r, g, b)
- **参数**:
    - `a`: `{number}` 透明通道值
    - `r`: `{number}` 红色通道值
    - `g`: `{number}` 绿色通道值
    - `b`: `{number}` 蓝色通道值
- **描述**: 将整个可绘制区域填充为 a、r、g、b 指定的颜色。相当于 `canvas.drawColor(colors.argb(a, r, g, b))`。

### canvas.drawColor(color)
- **参数**: `color`: `{number}` 颜色值
- **描述**: 将整个可绘制区域填充为指定的颜色。

### canvas.drawColor(color, mode)
- **参数**:
    - `color`: `{number}` 颜色值
    - `mode`: `{PorterDuff.Mode}` 混合模式
- **描述**: 将整个可绘制区域按指定的混合模式填充颜色。

### canvas.drawPaint(paint)
- **参数**: `paint`: `{Paint}` 画笔
- **描述**: 将整个可绘制区域用指定的画笔填充。相当于绘制一个无限大的矩形，但速度更快。常用于绘制着色器图案。

## 几何图形绘制

### canvas.drawPoint(x, y, paint)
- **参数**: `x, y`: `{number}`, `paint`: `{Paint}`
- **描述**: 绘制一个点。点的形状由 `paint.setStrokeCap(cap)` 决定，大小由 `paint.setStrokeWidth(width)` 决定。

### canvas.drawPoints(pts, paint)
- **参数**: `pts`: `{number[]}` (格式: [x0, y0, x1, y1, ...]), `paint`: `{Paint}`
- **描述**: 绘制多个点。

### canvas.drawLine(startX, startY, endX, endY, paint)
- **参数**: `startX, startY, endX, endY`: `{number}`, `paint`: `{Paint}`
- **描述**: 绘制一条直线。会忽略画笔的样式 (Style)。

### canvas.drawLines(pts, paint)
- **参数**: `pts`: `{number[]}`, `paint`: `{Paint}`
- **描述**: 绘制多条直线（每四个值定义一条线）。

### canvas.drawRect(r, paint)
- **参数**: `r`: `{Rect|RectF}`, `paint`: `{Paint}`
- **描述**: 绘制一个矩形。

### canvas.drawRect(left, top, right, bottom, paint)
- **参数**: `left, top, right, bottom`: `{number}`, `paint`: `{Paint}`
- **描述**: 按坐标绘制一个矩形。

### canvas.drawOval(oval, paint)
- **参数**: `oval`: `{RectF}`, `paint`: `{Paint}`
- **描述**: 在外接矩形范围内绘制椭圆。

### canvas.drawCircle(cx, cy, radius, paint)
- **参数**: `cx, cy`: 圆心坐标, `radius`: 半径, `paint`: `{Paint}`
- **描述**: 绘制圆。半径 ≤ 0 则不绘制。

### canvas.drawArc(oval, startAngle, sweepAngle, useCenter, paint)
- **参数**:
    - `oval`: `{RectF}` 外接矩形
    - `startAngle`: 起始角 (3点钟方向为0°)
    - `sweepAngle`: 扫过角度 (正数为顺时针)
    - `useCenter`: 是否连接圆心 (true 则为扇形)
- **描述**: 绘制圆弧。

### canvas.drawRoundRect(rect, rx, ry, paint)
- **参数**: `rx, ry`: 分别为 x, y 轴上的圆角半径
- **描述**: 绘制圆角矩形。

### canvas.drawPath(path, paint)
- **参数**: `path`: `{Path}`, `paint`: `{Paint}`
- **描述**: 绘制指定的路径。

## 媒体与位图

### canvas.drawBitmap(bitmap, left, top, paint)
- **参数**: `bitmap`: `{Bitmap}`, `left, top`: 坐标, `paint`: `{Paint}`
- **描述**: 在指定位置绘制位图。

### canvas.drawPicture(picture)
- **参数**: `picture`: `{Picture}` 图章
- **描述**: 绘制图章并自动处理变换矩阵的保存与恢复。

## 文本绘制

### canvas.drawText(text, x, y, paint)
- **参数**: `text`: `{string}`, `x, y`: 原点位置
- **描述**: 绘制文字。起点取决于 `paint` 的对齐和样式设置。

### canvas.drawTextOnPath(text, path, hOffset, vOffset, paint)
- **参数**: `hOffset`: 沿路径平移, `vOffset`: 垂直路径平移
- **描述**: 沿着路径绘制文字。

## 坐标系变换 (Matrix)

### canvas.translate(dx, dy)
- **描述**: 平移坐标系。

### canvas.scale(sx, sy[, px, py])
- **参数**: `px, py`: 缩放中心，默认为 0
- **描述**: 缩放坐标系。倍数 > 1 放大，< 1 缩小。

### canvas.rotate(degrees[, px, py])
- **参数**: `px, py`: 旋转中心，默认为 0
- **描述**: 旋转坐标系。

### canvas.skew(sx, sy)
- **参数**: `sx, sy`: 切变系数
- **描述**: 切变变换坐标系。
