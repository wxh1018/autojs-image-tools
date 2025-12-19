/**
 * DrawFloaty - 可视化标注插件
 * 用于在屏幕上临时显示点、矩形框及文本标注
 */
var DrawFloaty = {};

importClass(android.graphics.Paint);
importClass(android.graphics.Color);
importClass(android.graphics.Rect);
importClass(android.graphics.RectF);
importClass(android.view.WindowManager);

var win = null;
var drawItems = [];
var clearTimer = null;
var STATUS_BAR_HEIGHT = context.getResources().getDimensionPixelSize(context.getResources().getIdentifier("status_bar_height", "dimen", "android"));

// --- Paints ---
var paintRect = new Paint();
paintRect.setStyle(Paint.Style.STROKE);
paintRect.setStrokeWidth(5);
paintRect.setColor(Color.CYAN);

var paintPoint = new Paint();
paintPoint.setStyle(Paint.Style.FILL);
paintPoint.setColor(Color.RED);

var paintText = new Paint();
paintText.setTextSize(30);
paintText.setColor(Color.YELLOW);
paintText.setFakeBoldText(true);
paintText.setShadowLayer(5, 2, 2, Color.BLACK);

var paintTextBg = new Paint();
paintTextBg.setColor(Color.parseColor("#88000000"));

/**
 * 显示标注
 * @param {Array} list 标注列表 [{region:[l,t,r,b], text:".."}, {coord:[x,y], text:".."}]
 * @param {Number} duration 显示时长(ms)
 */
DrawFloaty.draw = function (list, duration) {
    if (!win) {
        ui.run(() => { if (!win) initWin(); });
        // Wait a bit for window creation if it's the first time
        setTimeout(() => DrawFloaty.draw(list, duration), 50);
        return;
    }

    drawItems = list || [];
    console.log("DrawFloaty: drawing " + drawItems.length + " items");

    ui.run(() => {
        win.setPosition(0, -STATUS_BAR_HEIGHT); // Offset Y to cover status bar if needed
        win.canvas.invalidate();
    });

    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
        drawItems = [];
        ui.run(() => {
            win.setPosition(20000, 0);
            win.canvas.invalidate();
        });
        clearTimer = null;
    }, duration || 1000);
};

function initWin() {
    win = floaty.rawWindow(
        <frame w="*" h="*">
            <canvas id="canvas" w="*" h="*" />
        </frame>
    );
    win.setTouchable(false);
    win.setSize(-1, -1);

    // 强制全屏标志 (解决某些版本 getWindow 是属性而非函数的问题)
    var androidWindow = typeof win.getWindow === 'function' ? win.getWindow() : win.getWindow;
    if (androidWindow) {
        var layoutParams = androidWindow.getAttributes();
        layoutParams.flags |= WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        androidWindow.setAttributes(layoutParams);
    }

    win.canvas.on("draw", function (canvas) {
        canvas.drawColor(android.graphics.Color.TRANSPARENT, android.graphics.PorterDuff.Mode.CLEAR);
        if (drawItems.length > 0) console.verbose("DrawFloaty: canvas drawing...");

        for (var i = 0; i < drawItems.length; i++) {
            var item = drawItems[i];

            // 1. 画矩形
            if (item.region && item.region.length >= 4) {
                var r = item.region;
                // 注意：这里 r[1] 和 r[3] 是 Y 坐标，因为 window 被 setPosition(0, -STATUS_BAR_HEIGHT)，
                // 所以 canvas 的 (0,0) 就是屏幕的 (0,0)。如果 setPosition(0,0)，这里得减去高度。
                canvas.drawRect(r[0], r[1], r[2], r[3], paintRect);
                if (item.text) {
                    drawLabel(canvas, item.text, r[0], r[1] - 10);
                }
            }

            // 2. 画点
            if (item.coord && item.coord.length >= 2) {
                var c = item.coord;
                canvas.drawCircle(c[0], c[1], 10, paintPoint);
                // 画个准星
                canvas.drawLine(c[0] - 20, c[1], c[0] + 20, c[1], paintRect);
                canvas.drawLine(c[0], c[1] - 20, c[0], c[1] + 20, paintRect);
                if (item.text) {
                    drawLabel(canvas, item.text, c[0] + 15, c[1] - 15);
                }
            }
        }
    });
}

function drawLabel(canvas, text, x, y) {
    var txt = String(text);
    var bounds = new android.graphics.Rect();
    paintText.getTextBounds(txt, 0, txt.length, bounds);

    // 画个背景
    canvas.drawRect(x, y - bounds.height() - 10, x + bounds.width() + 10, y + 5, paintTextBg);
    // 画文字
    canvas.drawText(txt, x + 5, y, paintText);
}

module.exports = DrawFloaty;
