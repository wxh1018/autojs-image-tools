var ColorPicker = {};
var Utils = require('./Utils.js');
var SchemeManager = require('./SchemeManager.js');

importClass(android.graphics.Paint);
importClass(android.graphics.Color);
importClass(android.graphics.Matrix);
importClass(android.graphics.Rect);

// --- State ---
var pickerWindow = null;
var pickerState = {
    active: false,
    img: null,
    points: [], // {x, y, color}
    selectedIdx: -1,
    matrix: new Matrix(),
    startMatrix: new Matrix(),
    inverseMatrix: new Matrix(),
    mode: "NONE",
    startDist: 0,
    midPoint: { x: 0, y: 0 },
    lastX: 0, lastY: 0,
    touchX: -1, touchY: -1,
    touchX: -1, touchY: -1,
    needsRedraw: false,
    onClose: null
};

// --- Paints ---
var paintRed = new Paint(); paintRed.setColor(Color.RED); paintRed.setStyle(Paint.Style.FILL);
var paintGreen = new Paint(); paintGreen.setColor(Color.GREEN); paintGreen.setStyle(Paint.Style.FILL);
var paintWhiteStroke = new Paint(); paintWhiteStroke.setColor(Color.WHITE); paintWhiteStroke.setStyle(Paint.Style.STROKE); paintWhiteStroke.setStrokeWidth(3);
var paintText = new Paint(); paintText.setColor(Color.WHITE); paintText.setTextSize(30); paintText.setFakeBoldText(true);
var paintCross = new Paint(); paintCross.setColor(Color.CYAN); paintCross.setStrokeWidth(2);
var paintSelect = new Paint(); paintSelect.setColor(Color.YELLOW); paintSelect.setStyle(Paint.Style.STROKE); paintSelect.setStrokeWidth(5);
var statusPaint = new Paint(); statusPaint.setColor(Color.YELLOW); statusPaint.setTextSize(35);
var uiPaint = new Paint();

// --- Buffer ---
var uiBuffer = null;
var uiCanvas = null;

ColorPicker.init = function (w) {
    pickerWindow = w;
    bindEvents();
    setupCanvas();
};

ColorPicker.start = function (img, onClose) {
    if (!pickerWindow) return;

    pickerState.active = true;
    pickerState.img = img; // Bitmap
    pickerState.onClose = onClose;
    pickerState.points = [];
    pickerState.matrix.reset();
    pickerState.selectedIdx = -1;

    ui.run(() => {
        pickerWindow.setPosition(0, 0);
        pickerWindow.setTouchable(true);
        refreshCanvas();
    });
};

ColorPicker.stop = function () {
    pickerState.active = false;
    if (pickerState.img) {
        pickerState.img.recycle();
        pickerState.img = null;
    }
    ui.run(() => {
        pickerWindow.setPosition(20000, 0);
        pickerWindow.setTouchable(false);
    });
    if (pickerState.onClose) {
        pickerState.onClose();
        pickerState.onClose = null;
    }
};

function bindEvents() {
    pickerWindow.btn_cancel.click(() => ColorPicker.stop());

    pickerWindow.btn_undo.click(() => {
        if (pickerState.points.length > 0) {
            pickerState.points.pop();
            pickerState.selectedIdx = pickerState.points.length - 1;
            refreshCanvas();
        }
    });

    pickerWindow.btn_ok.click(() => {
        if (pickerState.points.length < 1) { text("请选择点"); return; }

        // 构造 Config
        var main = pickerState.points[0];
        var config = {
            firstColor: main.color,
            offsets: [],
            threshold: 4,
            group: "默认"
        };
        for (var i = 1; i < pickerState.points.length; i++) {
            var p = pickerState.points[i];
            config.offsets.push([p.x - main.x, p.y - main.y, p.color]);
        }

        // 调用 Manager 保存，保存成功后关闭 Picker
        SchemeManager.showSaveDialog(config, () => {
            ColorPicker.stop();
        });
    });

    // D-Pad
    pickerWindow.btn_pad_up.click(() => moveSelection(0, -1));
    pickerWindow.btn_pad_down.click(() => moveSelection(0, 1));
    pickerWindow.btn_pad_left.click(() => moveSelection(-1, 0));
    pickerWindow.btn_pad_right.click(() => moveSelection(1, 0));
}

function moveSelection(dx, dy) {
    if (!pickerState.img || pickerState.selectedIdx < 0) return;
    var p = pickerState.points[pickerState.selectedIdx];
    p.x += dx; p.y += dy;
    // Bounds check
    if (p.x < 0) p.x = 0;
    if (p.y < 0) p.y = 0;
    if (p.x >= pickerState.img.getWidth()) p.x = pickerState.img.getWidth() - 1;
    if (p.y >= pickerState.img.getHeight()) p.y = pickerState.img.getHeight() - 1;

    p.color = colors.toString(pickerState.img.pixel(p.x, p.y));
    refreshCanvas();
}

function setupCanvas() {
    pickerWindow.picker_canvas.on("draw", function (canvas) {
        if (!pickerState.active) return;
        if (pickerState.needsRedraw) {
            updateBuffer(canvas.getWidth(), canvas.getHeight());
            pickerState.needsRedraw = false;
        }
        if (uiBuffer) {
            canvas.drawColor(0, android.graphics.PorterDuff.Mode.CLEAR);
            canvas.drawBitmap(uiBuffer, 0, 0, uiPaint);
        }
    });

    // Touch
    pickerWindow.picker_canvas.setOnTouchListener(function (view, event) {
        handleTouch(event);
        return true;
    });
}

function refreshCanvas() {
    pickerState.needsRedraw = true;
    ui.run(() => pickerWindow.picker_canvas.invalidate());
}

function updateBuffer(w, h) {
    if (!pickerState.active) return;
    if (uiBuffer == null || uiBuffer.getWidth() != w || uiBuffer.getHeight() != h) {
        if (uiBuffer) uiBuffer.recycle();
        uiBuffer = android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888);
        uiCanvas = new android.graphics.Canvas(uiBuffer);
    }

    uiCanvas.drawColor(0, android.graphics.PorterDuff.Mode.CLEAR);

    if (pickerState.img) {
        var bmp = pickerState.img.getBitmap();
        uiCanvas.drawBitmap(bmp, pickerState.matrix, null);
    }

    pickerState.matrix.invert(pickerState.inverseMatrix);

    // Draw Points
    var pts = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 2);
    for (var i = 0; i < pickerState.points.length; i++) {
        var p = pickerState.points[i];
        pts[0] = p.x; pts[1] = p.y;
        pickerState.matrix.mapPoints(pts);

        // Offscreen check optimization could go here
        var drawX = pts[0]; var drawY = pts[1];
        var isSel = (i === pickerState.selectedIdx);
        var paint = (i === 0) ? paintRed : paintGreen;

        uiCanvas.drawCircle(drawX, drawY, 15, paint);
        uiCanvas.drawCircle(drawX, drawY, 15, paintWhiteStroke);
        if (isSel) uiCanvas.drawCircle(drawX, drawY, 20, paintSelect);
        uiCanvas.drawText((i === 0 ? "P0" : "P" + i), drawX + 25, drawY + 10, paintText);
    }

    // Status
    var v = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 9);
    pickerState.matrix.getValues(v);
    uiCanvas.drawText("Scale: " + v[0].toFixed(2) + " | Points: " + pickerState.points.length, 20, 60, statusPaint);
}

function handleTouch(event) {
    var action = event.getAction() & 0xff;
    switch (action) {
        case 0: // DOWN
            pickerState.mode = "DRAG";
            pickerState.lastX = event.getX();
            pickerState.lastY = event.getY();
            pickerState.startMatrix = new Matrix(pickerState.matrix);
            break;
        case 5: // POINTER DOWN
            pickerState.mode = "ZOOM";
            pickerState.startDist = Utils.spacing(event);
            if (pickerState.startDist > 10) {
                Utils.midPoint(pickerState.midPoint, event);
                pickerState.startMatrix = new Matrix(pickerState.matrix);
            }
            break;
        case 2: // MOVE
            if (pickerState.mode == "DRAG") {
                var dx = event.getX() - pickerState.lastX;
                var dy = event.getY() - pickerState.lastY;
                pickerState.matrix.set(pickerState.startMatrix);
                pickerState.matrix.postTranslate(dx, dy);
                refreshCanvas();
            } else if (pickerState.mode == "ZOOM") {
                var newDist = Utils.spacing(event);
                if (newDist > 10) {
                    var scale = newDist / pickerState.startDist;
                    pickerState.matrix.set(pickerState.startMatrix);
                    pickerState.matrix.postScale(scale, scale, pickerState.midPoint.x, pickerState.midPoint.y);
                    refreshCanvas();
                }
            }
            break;
        case 1: // UP
            if (pickerState.mode == "DRAG") {
                var dist = Math.hypot(event.getX() - pickerState.lastX, event.getY() - pickerState.lastY);
                if (dist < 10) handleSingleClick(event.getX(), event.getY());
            }
            pickerState.mode = "NONE";
            refreshCanvas();
            break;
        case 6:
            pickerState.mode = "NONE";
            break;
    }
}

function handleSingleClick(tx, ty) {
    var pts = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 2);
    pts[0] = tx; pts[1] = ty;
    pickerState.inverseMatrix.mapPoints(pts);
    var rawX = Math.floor(pts[0]);
    var rawY = Math.floor(pts[1]);

    if (!pickerState.img) return;
    if (rawX < 0 || rawY < 0 || rawX >= pickerState.img.getWidth() || rawY >= pickerState.img.getHeight()) return;

    // Check hit
    var bestIdx = -1;
    var minDist = 10000;

    var v = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 9);
    pickerState.matrix.getValues(v);
    var scale = v[0];

    for (var i = 0; i < pickerState.points.length; i++) {
        var p = pickerState.points[i];
        var dist = Math.hypot(p.x - rawX, p.y - rawY) * scale;
        if (dist < 50 && dist < minDist) {
            minDist = dist;
            bestIdx = i;
        }
    }

    if (bestIdx !== -1) {
        pickerState.selectedIdx = bestIdx;
        device.vibrate(10);
    } else {
        var color = pickerState.img.pixel(rawX, rawY);
        pickerState.points.push({ x: rawX, y: rawY, color: colors.toString(color) });
        pickerState.selectedIdx = pickerState.points.length - 1;
        device.vibrate(10);
    }
}

module.exports = ColorPicker;
