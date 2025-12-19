/**
 * Hero Scanner Pro V18.0 (特征缺失惩罚版)
 * 修复：相似配色的英雄误判 (如剑仙/河豚互认)
 * 核心：引入【扣分机制】，如果英雄定义的特征在画面中完全不存在，重罚！
 */

importClass(android.graphics.Paint);
importClass(android.graphics.Color);
importClass(android.graphics.Rect);
importClass(android.graphics.Matrix);
importClass(android.graphics.drawable.GradientDrawable);
importClass(android.view.View);

var storage = storages.create("Hero_HSV_DB_V10");
var storageMP = storages.create("Hero_MP_DB_V1"); // 多点找色存储
var currentAnalysisResult = null;
// 增加了 matrix 支持手势缩放和平移
var pickerState = {
    active: false,
    img: null,
    points: [],
    selectedIdx: -1,
    touchX: 0, touchY: 0,
    needsRedraw: true,
    matrix: new Matrix(),
    inverseMatrix: new Matrix(),
    mode: "NONE", // NONE, DRAG, ZOOM, PICK
    lastX: 0, lastY: 0,
    startDist: 1,
    midPoint: { x: 0, y: 0 }
};

// ================= 用户配置 =================
// 备战区格子底色 (请截图取色后修改此处 HEX 值)
// 如果测试时发现去背景不干净，请精确修改这个颜色
var GRID_BG_COLOR = "#8C8580";
// 容差配置
var BG_TOLERANCE = { h: 30, s: 0.2, v: 0.25 };

if (!requestScreenCapture()) { toast("请求截图失败"); exit(); }
if (!floaty.checkPermission()) { toast("请开启悬浮窗权限"); floaty.requestPermission(); exit(); }

// ================= 核心工具 =================
var density = context.getResources().getDisplayMetrics().density;
function dp2px(dp) { return Math.floor(dp * density + 0.5); }

function getBg(color, radius) {
    var drawable = new GradientDrawable();
    drawable.setColor(colors.parseColor(color));
    drawable.setCornerRadius(radius);
    return drawable;
}

// 全局状态
var AppState = {
    isMinimized: false,
    isScopeVisible: true,
    panelPos: { x: 50, y: 200 },
    iconPos: { x: 0, y: device.height / 3 },
    scopePos: { x: 300, y: 500, w: dp2px(100), h: dp2px(100) }
};

// ================= 窗口 UI (保持 V17 一致) =================
var iconSizeDp = 50;
var iconWindow = floaty.rawWindow(
    <frame w="*" h="*">
        <frame id="icon_bg" w="{{iconSizeDp}}dp" h="{{iconSizeDp}}dp" layout_gravity="center">
            <text id="icon_text" text="H" textSize="24sp" textColor="#FFFFFF" gravity="center" w="*" h="*" />
            <frame id="icon_touch" w="*" h="*" bg="#00000000" />
        </frame>
    </frame>
);
iconWindow.setSize(dp2px(iconSizeDp), dp2px(iconSizeDp));
iconWindow.setPosition(10000, 10000);
ui.run(() => { iconWindow.icon_bg.setBackground(getBg("#00E676", dp2px(25))); });

var scopeWindow = floaty.rawWindow(
    <frame>
        <frame id="scope_border" w="*" h="*" bg="#00000000">
            <frame w="*" h="2dp" bg="#00E676" layout_gravity="top" />
            <frame w="*" h="2dp" bg="#00E676" layout_gravity="bottom" />
            <frame w="2dp" h="*" bg="#00E676" layout_gravity="left" />
            <frame w="2dp" h="*" bg="#00E676" layout_gravity="right" />
            <frame w="10dp" h="1px" bg="#FF0000" layout_gravity="center" />
            <frame w="1px" h="10dp" bg="#FF0000" layout_gravity="center" />
            <frame id="scope_touch" w="*" h="*" bg="#00000000" />
            <frame id="resize_handle" w="10dp" h="10dp" layout_gravity="bottom|right">
                <frame w="10dp" h="10dp" bg="#00E676" layout_gravity="bottom|right" margin="2dp" />
            </frame>
        </frame>
    </frame>
);
scopeWindow.setSize(AppState.scopePos.w, AppState.scopePos.h);
scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y);

// 全屏取色覆盖层 (集成控制栏以防触摸冲突)
var pickerWindow = floaty.rawWindow(
    <vertical w="*" h="*">
        <canvas id="picker_canvas" w="*" h="0dp" layout_weight="1" clickable="true" focusable="true" />

        {/* 底部控制面板 */}
        <vertical id="picker_control_panel" w="*" h="auto" bg="#CC000000" padding="5">
            <horizontal gravity="center">
                <button id="btn_pad_up" text="↑" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" />
                <button id="btn_undo" text="↶" w="60dp" h="45dp" bg="#AAFF9800" textColor="#FFFFFF" margin="2" />
                <button id="btn_cancel" text="❌" w="60dp" h="45dp" bg="#AAFF0000" textColor="#FFFFFF" margin="2" />
            </horizontal>
            <horizontal gravity="center">
                <button id="btn_pad_left" text="←" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" />
                <button id="btn_pad_down" text="↓" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" />
                <button id="btn_pad_right" text="→" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" />
                <button id="btn_ok" text="✅" w="60dp" h="45dp" bg="#AA00E676" textColor="#FFFFFF" margin="2" />
            </horizontal>
        </vertical>
    </vertical>
);
pickerWindow.setSize(-1, -1);
pickerWindow.setTouchable(false);
pickerWindow.setPosition(20000, 0);

var panelWindow = floaty.window(
    <frame>
        <vertical id="main_layout" w="260dp" bg="#EE1A1A1A" padding="0" margin="0">
            <horizontal id="title_bar" w="*" h="35dp" gravity="center_vertical" bg="#FF222222" padding="10dp 0">
                <text text="HERO SCANNER V23" textColor="#00E676" textSize="12sp" textStyle="bold" layout_weight="1" />
                <text id="btn_mini" text="➖" textColor="#FFFFFF" padding="5dp" textSize="14sp" />
                <text id="btn_close" text="❌" textColor="#FF5252" padding="5dp" textSize="12sp" />
            </horizontal>
            <frame h="1px" bg="#33FFFFFF" w="*" />
            <vertical padding="8dp">
                <text text="HSV 分析" textColor="#666666" textSize="8sp" margin="2dp 0" />
                <horizontal gravity="center" margin="0 2dp">
                    <button id="btn_analyze" text="分析" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_save" text="保存" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_test" text="测试" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_manage" text="管理" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_eye" text="👁" w="30dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="12sp" margin="2dp" padding="0" />
                </horizontal>

                <text text="多点找色 (MultiPoint)" textColor="#666666" textSize="8sp" margin="2dp 5dp" />
                <horizontal gravity="center" margin="0 2dp">
                    <button id="btn_mp_pick" text="Pick 取色" w="60dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_mp_manage" text="管理" w="40dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_mp_test" text="单测" w="40dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_mp_all" text="全测" w="40dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                </horizontal>

                <text text="微调控制" textColor="#666666" textSize="8sp" margin="2dp 5dp" />
                <horizontal gravity="center">
                    <button id="btn_size_minus" text="缩小" w="40dp" h="35dp" textSize="9sp" bg="#333333" textColor="#AAAAAA" padding="0" />
                    <button id="btn_size_plus" text="放大" w="40dp" h="35dp" textSize="9sp" bg="#333333" textColor="#FFFFFF" padding="0" />
                    <frame w="10dp" />
                    <button id="pad_left" text="←" w="35dp" h="35dp" textSize="10sp" bg="#333333" padding="0" />
                    <vertical>
                        <button id="pad_up" text="↑" w="35dp" h="35dp" textSize="10sp" bg="#333333" padding="0" />
                        <button id="pad_down" text="↓" w="35dp" h="35dp" textSize="10sp" bg="#333333" padding="0" />
                    </vertical>
                    <button id="pad_right" text="→" w="35dp" h="35dp" textSize="10sp" bg="#333333" padding="0" />
                </horizontal>
                <text id="log_text" text="就绪" textColor="#BBBBBB" textSize="9sp" h="40dp" margin="5dp" bg="#33000000" padding="3dp" />
            </vertical>
        </vertical>

        <frame id="mgr_layout" w="*" h="*" visibility="gone">
            <frame id="mgr_mask" w="*" h="*" bg="#AA000000" clickable="true" />
            <vertical id="mgr_panel" w="300dp" h="400dp" layout_gravity="center" bg="#EE1A1A1A" clickable="true">
                <horizontal bg="#FF222222" padding="10dp" gravity="center_vertical">
                    <text text="HSV特征库" textColor="#FFD700" textSize="16sp" textStyle="bold" layout_weight="1" />
                    <text id="btn_mgr_close" text="✕" textColor="#FFFFFF" textSize="18sp" padding="5dp" />
                </horizontal>
                <scroll layout_weight="1" bg="#11FFFFFF">
                    <vertical id="list_container" padding="5dp"></vertical>
                </scroll>
                <horizontal padding="10dp" gravity="center">
                    <button id="btn_export" text="导出全部配置" w="*" h="40dp" style="Widget.AppCompat.Button.Colored" />
                </horizontal>
            </vertical>
        </frame>

        {/* 多点找色管理面板 */}
        <frame id="mgr_mp_layout" w="*" h="*" visibility="gone">
            <frame id="mgr_mp_mask" w="*" h="*" bg="#AA000000" clickable="true" />
            <vertical id="mgr_mp_panel" w="300dp" h="400dp" layout_gravity="center" bg="#EE1A1A1A" clickable="true">
                <horizontal bg="#FF222222" padding="10dp" gravity="center_vertical">
                    <text text="多点找色库" textColor="#00E676" textSize="16sp" textStyle="bold" layout_weight="1" />
                    <text id="btn_mgr_mp_close" text="✕" textColor="#FFFFFF" textSize="18sp" padding="5dp" />
                </horizontal>
                <scroll layout_weight="1" bg="#11FFFFFF">
                    <vertical id="list_mp_container" padding="5dp"></vertical>
                </scroll>
                <horizontal padding="10dp" gravity="center">
                    <button id="btn_mp_manage_cats" text="📂 分类管理" w="0" layout_weight="1" h="40dp" style="Widget.AppCompat.Button.Colored" margin="0 0 5 0" />
                    <button id="btn_mp_export_all" text="导出全部配置" w="0" layout_weight="1" h="40dp" style="Widget.AppCompat.Button.Colored" />
                </horizontal>
            </vertical>
        </frame>

    </frame>
);

// 初始化样式
panelWindow.exitOnClose();
panelWindow.main_layout.setBackground(getBg("#EE1A1A1A", 15));
panelWindow.mgr_panel.setBackground(getBg("#EE222222", 15));
panelWindow.mgr_mp_panel.setBackground(getBg("#EE222222", 15));
// panelWindow.btn_analyze.setBackground(getBg("#008800", 5)); // 使用系统样式
// panelWindow.btn_save.setBackground(getBg("#444444", 5));
// panelWindow.btn_test.setBackground(getBg("#005588", 5));
// panelWindow.btn_manage.setBackground(getBg("#AA6600", 5));
// panelWindow.btn_eye.setBackground(getBg("#555555", 5));
// panelWindow.btn_export.setBackground(getBg("#005588", 5));
var padBg = getBg("#333333", 5);
panelWindow.btn_size_minus.setBackground(padBg); panelWindow.btn_size_plus.setBackground(padBg);
panelWindow.pad_left.setBackground(padBg); panelWindow.pad_right.setBackground(padBg);
panelWindow.pad_up.setBackground(padBg); panelWindow.pad_down.setBackground(padBg);
panelWindow.setPosition(50, 200);

// ================= UI 辅助 =================
function updateLog(str) { ui.run(() => panelWindow.log_text.setText(str)); }
function updateScopeWindow() {
    ui.run(() => {
        scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y);
        scopeWindow.setSize(AppState.scopePos.w, AppState.scopePos.h);
        scopeWindow.resize_handle.setVisibility(0);
        updateLog("Size: " + parseInt(AppState.scopePos.w) + "x" + parseInt(AppState.scopePos.h));
    });
}

// ================= 按钮事件 =================
var MOVE_STEP = 1; var SIZE_STEP = 2;
panelWindow.pad_left.click(() => { AppState.scopePos.x -= MOVE_STEP; updateScopeWindow(); });
panelWindow.pad_right.click(() => { AppState.scopePos.x += MOVE_STEP; updateScopeWindow(); });
panelWindow.pad_up.click(() => { AppState.scopePos.y -= MOVE_STEP; updateScopeWindow(); });
panelWindow.pad_down.click(() => { AppState.scopePos.y += MOVE_STEP; updateScopeWindow(); });
panelWindow.btn_size_plus.click(() => { AppState.scopePos.w += SIZE_STEP; AppState.scopePos.h += SIZE_STEP; updateScopeWindow(); });
panelWindow.btn_size_minus.click(() => { var min = dp2px(5); if (AppState.scopePos.w > min) AppState.scopePos.w -= SIZE_STEP; if (AppState.scopePos.h > min) AppState.scopePos.h -= SIZE_STEP; updateScopeWindow(); });

panelWindow.btn_manage.click(() => {
    refreshManagerList(); AppState.panelPos.x = panelWindow.getX(); AppState.panelPos.y = panelWindow.getY();
    ui.run(() => { panelWindow.main_layout.setVisibility(8); panelWindow.mgr_layout.setVisibility(0); panelWindow.setSize(-1, -1); panelWindow.setPosition(0, 0); });
});
function closeManager() { ui.run(() => { panelWindow.mgr_layout.setVisibility(8); panelWindow.main_layout.setVisibility(0); panelWindow.setSize(-2, -2); panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y); }); }
panelWindow.btn_mgr_close.click(() => closeManager()); panelWindow.mgr_mask.click(() => closeManager());
panelWindow.btn_export.click(() => { var db = storage.get("heroes", {}); var json = JSON.stringify(db, null, 4); setClip(json); toast("配置已复制！"); closeManager(); });

function refreshManagerList() {
    ui.run(() => {
        panelWindow.list_container.removeAllViews();
        var db = storage.get("heroes", {}); var keys = Object.keys(db);
        if (keys.length === 0) { panelWindow.list_container.addView(ui.inflate(<text text="暂无数据" textColor="#666666" gravity="center" padding="20" />, panelWindow.list_container)); return; }
        for (var i = 0; i < keys.length; i++) {
            var name = keys[i]; var itemData = db[name];
            var hMain = itemData.main_rule.desc.split("H≈")[1].replace(")", "");
            var itemView = ui.inflate(<horizontal w="*" bg="#22FFFFFF" margin="0 1" padding="10" gravity="center_vertical"><text id="txt_name" text="" w="0" layout_weight="1" textColor="#FFFFFF" textSize="14sp" /><text id="txt_info" text="" w="auto" textColor="#AAAAAA" textSize="10sp" margin="5 0" /><frame id="btn_del" w="30dp" h="30dp" bg="#33FF0000" margin="5 0" clickable="true"><text text="🗑️" gravity="center" textSize="12sp" /></frame></horizontal>, panelWindow.list_container);
            itemView.txt_name.setText(name); itemView.txt_info.setText("H:" + hMain);
            (function (heroName) { itemView.btn_del.click(() => { confirm("删 [" + heroName + "] ?").then(v => { if (v) { var newDb = storage.get("heroes", {}); delete newDb[heroName]; storage.put("heroes", newDb); refreshManagerList(); } }); }); })(name);
            panelWindow.list_container.addView(itemView);
        }
    });
}

// ================= 触摸事件 =================
var scopeDx, scopeDy, scopeWinX, scopeWinY;
scopeWindow.scope_touch.setOnTouchListener(function (view, event) { switch (event.getAction()) { case event.ACTION_DOWN: scopeDx = event.getRawX(); scopeDy = event.getRawY(); scopeWinX = scopeWindow.getX(); scopeWinY = scopeWindow.getY(); view.setBackground(getBg("#2200E676", 0)); return true; case event.ACTION_MOVE: scopeWindow.setPosition(scopeWinX + (event.getRawX() - scopeDx), scopeWinY + (event.getRawY() - scopeDy)); return true; case event.ACTION_UP: view.setBackground(null); AppState.scopePos.x = scopeWindow.getX(); AppState.scopePos.y = scopeWindow.getY(); return true; } return true; });
var startW, startH, resizeX, resizeY;
scopeWindow.resize_handle.setOnTouchListener(function (view, event) { switch (event.getAction()) { case event.ACTION_DOWN: resizeX = event.getRawX(); resizeY = event.getRawY(); startW = scopeWindow.getWidth(); startH = scopeWindow.getHeight(); return true; case event.ACTION_MOVE: var dx = event.getRawX() - resizeX; var dy = event.getRawY() - resizeY; var newW = Math.max(dp2px(5), startW + dx); var newH = Math.max(dp2px(5), startH + dy); scopeWindow.setSize(parseInt(newW), parseInt(newH)); return true; case event.ACTION_UP: AppState.scopePos.w = scopeWindow.getWidth(); AppState.scopePos.h = scopeWindow.getHeight(); updateScopeWindow(); return true; } return true; });
var panelDx, panelDy, panelWinX, panelWinY;
panelWindow.title_bar.setOnTouchListener(function (view, event) { switch (event.getAction()) { case event.ACTION_DOWN: panelDx = event.getRawX(); panelDy = event.getRawY(); panelWinX = panelWindow.getX(); panelWinY = panelWindow.getY(); return true; case event.ACTION_MOVE: panelWindow.setPosition(panelWinX + (event.getRawX() - panelDx), panelWinY + (event.getRawY() - panelDy)); return true; case event.ACTION_UP: AppState.panelPos.x = panelWindow.getX(); AppState.panelPos.y = panelWindow.getY(); return true; } return true; });
var iconDx, iconDy, iconWinX, iconWinY;
iconWindow.icon_touch.setOnTouchListener(function (view, event) { switch (event.getAction()) { case event.ACTION_DOWN: iconDx = event.getRawX(); iconDy = event.getRawY(); iconWinX = iconWindow.getX(); iconWinY = iconWindow.getY(); return true; case event.ACTION_MOVE: iconWindow.setPosition(iconWinX + (event.getRawX() - iconDx), iconWinY + (event.getRawY() - iconDy)); return true; case event.ACTION_UP: if (Math.abs(event.getRawX() - iconDx) < dp2px(10)) toggleMinimize(false); else { AppState.iconPos.x = iconWindow.getX(); AppState.iconPos.y = iconWindow.getY(); } return true; } return true; });
panelWindow.btn_mini.click(() => toggleMinimize(true)); panelWindow.btn_close.click(() => exit());
panelWindow.btn_eye.click(() => { AppState.isScopeVisible = !AppState.isScopeVisible; if (AppState.isScopeVisible) scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y); else scopeWindow.setPosition(10000, 10000); });
panelWindow.btn_analyze.click(() => { if (!AppState.isScopeVisible) { toast("请先显示瞄准镜"); return; } performAnalysis(); });
panelWindow.btn_save.click(() => saveFeatureDialog()); panelWindow.btn_test.click(() => performTest());

function toggleMinimize(minimize) { if (minimize) { AppState.panelPos.x = panelWindow.getX(); AppState.panelPos.y = panelWindow.getY(); ui.run(() => { panelWindow.setPosition(10000, 10000); iconWindow.setPosition(AppState.iconPos.x, AppState.iconPos.y); }); } else { ui.run(() => { iconWindow.setPosition(10000, 10000); panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y); }); } }
function getScopeRect() { var winX = scopeWindow.getX(); var winY = scopeWindow.getY(); var w = scopeWindow.getWidth(); var h = scopeWindow.getHeight(); var loc = java.lang.reflect.Array.newInstance(java.lang.Integer.TYPE, 2); scopeWindow.scope_border.getLocationOnScreen(loc); var rawBoxX = loc[0]; var rawBoxY = loc[1]; var realX = (rawBoxX < winX) ? winX + rawBoxX : rawBoxX; var realY = (rawBoxY < winY) ? winY + rawBoxY : rawBoxY; if (realX < 0) realX = 0; if (realY < 0) realY = 0; return { x: parseInt(realX), y: parseInt(realY), w: parseInt(w), h: parseInt(h) }; }

// ================= V23.0 多点找色逻辑 =================

// 1. 启动取色器
panelWindow.btn_mp_pick.click(() => {
    threads.start(function () {
        // 隐藏主面板，防止遮挡
        ui.run(() => {
            panelWindow.setPosition(10000, 10000);
            iconWindow.setPosition(10000, 10000);
            scopeWindow.setPosition(10000, 10000);
        });
        sleep(300); // 等待 UI 消失

        // 截屏并冻结
        var img = captureScreen();
        if (!img) { toast("截图失败"); restorePanel(); return; }

        pickerState.active = true;
        pickerState.img = img;
        pickerState.points = [];
        pickerState.zoom = 1;

        ui.run(() => {
            pickerWindow.setPosition(0, 0);
            pickerWindow.setTouchable(true);
            updateCanvasOffset();
            refreshPickerCanvas();
            toastLog("取色器已开启：\n1. 点击或拖拽取点\n2. 🔍 缩放画面\n3. 方向键 1px 微调选中的点");
        });
    });
});

function restorePanel() {
    ui.run(() => {
        pickerWindow.setPosition(20000, 0);
        pickerWindow.setTouchable(false);
        panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y);
    });
    if (pickerState.img) { pickerState.img.recycle(); pickerState.img = null; }
    pickerState.active = false;
}

pickerWindow.btn_cancel.click(() => restorePanel());
pickerWindow.btn_undo.click(() => {
    if (pickerState.points.length > 0) {
        pickerState.points.pop();
        pickerState.selectedIdx = pickerState.points.length - 1;
        refreshPickerCanvas();
    }
});
pickerWindow.btn_ok.click(() => saveMultiPointDialog());

// 缩放切换
// [已移除旧版 Zoom 按钮逻辑]

// 方向键微调 (1像素)
function moveSelectedPoint(dx, dy) {
    if (pickerState.selectedIdx >= 0) {
        var p = pickerState.points[pickerState.selectedIdx];
        p.x += dx; p.y += dy;
        if (pickerState.img) {
            // 越界检查
            if (p.x < 0) p.x = 0; if (p.y < 0) p.y = 0;
            if (p.x >= pickerState.img.getWidth()) p.x = pickerState.img.getWidth() - 1;
            if (p.y >= pickerState.img.getHeight()) p.y = pickerState.img.getHeight() - 1;
            p.color = colors.toString(pickerState.img.pixel(p.x, p.y));
        }
        refreshPickerCanvas();
        device.vibrate(20);
    } else {
        toast("请先点击选中一个色点");
    }
}
pickerWindow.btn_pad_up.click(() => moveSelectedPoint(0, -1));
pickerWindow.btn_pad_down.click(() => moveSelectedPoint(0, 1));
pickerWindow.btn_pad_left.click(() => moveSelectedPoint(-1, 0));
pickerWindow.btn_pad_right.click(() => moveSelectedPoint(1, 0));

// --- 预分配绘图资源 (避免 GC 卡顿) ---
// 双缓冲资源
var uiBuffer = null;
var uiCanvas = null;
var uiPaint = new Paint(); // 用于绘制 Buffer 到屏幕

var paintRed = new Paint(); paintRed.setColor(Color.RED); paintRed.setStyle(Paint.Style.FILL);
var paintGreen = new Paint(); paintGreen.setColor(Color.GREEN); paintGreen.setStyle(Paint.Style.FILL);
var paintWhiteStroke = new Paint(); paintWhiteStroke.setColor(Color.WHITE); paintWhiteStroke.setStyle(Paint.Style.STROKE); paintWhiteStroke.setStrokeWidth(3);
var paintText = new Paint(); paintText.setColor(Color.WHITE); paintText.setTextSize(30); paintText.setFakeBoldText(true);
var paintMagBorder = new Paint(); paintMagBorder.setColor(Color.WHITE); paintMagBorder.setStyle(Paint.Style.STROKE); paintMagBorder.setStrokeWidth(3);
var paintCross = new Paint(); paintCross.setColor(Color.CYAN); paintCross.setStrokeWidth(2);
var paintSelect = new Paint(); paintSelect.setColor(Color.YELLOW); paintSelect.setStyle(Paint.Style.STROKE); paintSelect.setStrokeWidth(5);
var statusPaint = new Paint(); statusPaint.setColor(Color.YELLOW); statusPaint.setTextSize(35);

var drawMatrix = new Matrix();
var drawSrcRect = new Rect();
var drawDstRect = new Rect();
var magSrcRect = new Rect();
var magDstRect = new Rect();
var canvasOffset = { x: 0, y: 0 }; // 缓存窗口位置，避免 draw 循环中调用 getLocationOnScreen
var statusBarHeight = context.getResources().getDimensionPixelSize(context.getResources().getIdentifier("status_bar_height", "dimen", "android"));

// 更新缓存位置
function updateCanvasOffset() {
    var loc = java.lang.reflect.Array.newInstance(java.lang.Integer.TYPE, 2);
    pickerWindow.picker_canvas.getLocationOnScreen(loc);
    canvasOffset.x = loc[0]; canvasOffset.y = loc[1];
}

// 2. 屏幕绘制逻辑：极速 Blit (无脑复制 Buffer)
pickerWindow.picker_canvas.on("draw", function (canvas) {
    if (!pickerState.active) return;

    // 如果需要更新 (脏标记)，则重新生成 Buffer
    if (pickerState.needsRedraw) {
        log('updateBuffer');
        updateBuffer(canvas.getWidth(), canvas.getHeight());
        pickerState.needsRedraw = false; // 消费脏标记
    }

    // 无论是否脏，都把当前的 Buffer 画上去 (防止 Flicker)
    if (uiBuffer) {
        // [关键] 必须先清空屏幕画布，否则透明区域会残留上一帧画面 (导致重影)
        canvas.drawColor(0, android.graphics.PorterDuff.Mode.CLEAR);
        canvas.drawBitmap(uiBuffer, 0, 0, uiPaint);
    }
});

function refreshPickerCanvas() {
    pickerState.needsRedraw = true; // 显式请求重绘
    ui.run(() => {
        if (pickerWindow && pickerWindow.picker_canvas) {
            pickerWindow.picker_canvas.invalidate();
        }
    });
}

// 3. 触摸逻辑 (直接在 Canvas 上监听，防止图层干扰)
// 1. 核心绘图逻辑：只更新 Buffer (不直接上屏)
function updateBuffer(w, h) {
    if (!pickerState.active) return;

    // 初始化或重建 Buffer
    if (uiBuffer == null || uiBuffer.getWidth() != w || uiBuffer.getHeight() != h) {
        if (uiBuffer) uiBuffer.recycle();
        uiBuffer = android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888);
        uiCanvas = new android.graphics.Canvas(uiBuffer);
    }

    uiCanvas.drawColor(0, android.graphics.PorterDuff.Mode.CLEAR);

    // 1. 绘制背景图 (使用 Matrix)
    if (pickerState.img) {
        var bmp = pickerState.img.getBitmap();
        uiCanvas.drawBitmap(bmp, pickerState.matrix, null);
    }

    // 更新逆矩阵用于后续坐标映射
    pickerState.matrix.invert(pickerState.inverseMatrix);

    // 2. 绘制已选点
    var pts = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 2);

    for (var i = 0; i < pickerState.points.length; i++) {
        var p = pickerState.points[i];

        // 映射逻辑坐标 -> 屏幕坐标
        pts[0] = p.x; pts[1] = p.y;
        pickerState.matrix.mapPoints(pts);
        var drawX = pts[0]; var drawY = pts[1];

        // 只绘制在屏幕范围内的点
        if (drawX >= -50 && drawX <= w + 50 && drawY >= -50 && drawY <= h + 50) {
            var paintFill = (i === 0) ? paintRed : paintGreen;
            var isSelected = (i === pickerState.selectedIdx);

            uiCanvas.drawCircle(drawX, drawY, 15, paintFill);
            uiCanvas.drawCircle(drawX, drawY, 15, paintWhiteStroke);
            if (isSelected) {
                uiCanvas.drawCircle(drawX, drawY, 20, paintSelect);
            }
            uiCanvas.drawText((i === 0 ? "P0" : "P" + i), drawX + 25, drawY + 10, paintText);
        }
    }

    // 3. 绘制准星 (TouchX/Y 是逻辑坐标)
    if (pickerState.touchX >= 0) {
        pts[0] = pickerState.touchX + 0.5; pts[1] = pickerState.touchY + 0.5;
        pickerState.matrix.mapPoints(pts);
        var tx = pts[0]; var ty = pts[1];

        uiCanvas.drawLine(tx - 30, ty, tx + 30, ty, paintCross);
        uiCanvas.drawLine(tx, ty - 30, tx, ty + 30, paintCross);
    }

    // 4. 状态信息
    var values = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 9);
    pickerState.matrix.getValues(values);
    var currentScale = values[0].toFixed(2);
    uiCanvas.drawText("缩放: " + currentScale + "x | 点数: " + pickerState.points.length, 20, 60, statusPaint);
}


// 3. 触摸逻辑 (多指手势支持)
function setupPickerTouch() {
    pickerWindow.picker_canvas.setOnTouchListener(function (view, event) {
        var action = event.getAction() & 0xff; // ACTION_MASK

        switch (action) {
            case 0: // ACTION_DOWN
                pickerState.mode = "DRAG";
                pickerState.lastX = event.getX();
                pickerState.lastY = event.getY();
                pickerState.startMatrix = new Matrix(pickerState.matrix);

                // 暂时不处理点击取色，统一在 UP 中处理，或者在这里判断是否击中点
                break;

            case 5: // ACTION_POINTER_DOWN
                pickerState.mode = "ZOOM";
                pickerState.startDist = spacing(event);
                if (pickerState.startDist > 10) {
                    midPoint(pickerState.midPoint, event);
                    pickerState.startMatrix = new Matrix(pickerState.matrix);
                }
                break;

            case 2: // ACTION_MOVE
                if (pickerState.mode == "DRAG") {
                    var dx = event.getX() - pickerState.lastX;
                    var dy = event.getY() - pickerState.lastY;
                    pickerState.matrix.set(pickerState.startMatrix);
                    pickerState.matrix.postTranslate(dx, dy);
                    refreshPickerCanvas();
                } else if (pickerState.mode == "ZOOM") {
                    var newDist = spacing(event);
                    if (newDist > 10) {
                        var scale = newDist / pickerState.startDist;
                        pickerState.matrix.set(pickerState.startMatrix);
                        pickerState.matrix.postScale(scale, scale, pickerState.midPoint.x, pickerState.midPoint.y);
                        refreshPickerCanvas();
                    }
                }
                break;

            case 1: // ACTION_UP
                // 如果移动距离很小，视为点击
                if (pickerState.mode == "DRAG") {
                    var dist = Math.hypot(event.getX() - pickerState.lastX, event.getY() - pickerState.lastY);
                    if (dist < 10) {
                        handleSingleClick(event.getX(), event.getY());
                    }
                }
                pickerState.mode = "NONE";
                pickerState.touchX = -1; // 隐藏准星
                refreshPickerCanvas();
                break;

            case 6: // ACTION_POINTER_UP
                pickerState.mode = "NONE";
                break;
        }
        return true;
    });
}

function spacing(event) {
    var x = event.getX(0) - event.getX(1);
    var y = event.getY(0) - event.getY(1);
    return Math.sqrt(x * x + y * y);
}

function midPoint(point, event) {
    var x = event.getX(0) + event.getX(1);
    var y = event.getY(0) + event.getY(1);
    point.x = x / 2;
    point.y = y / 2;
}

function handleSingleClick(tx, ty) {
    // 屏幕坐标 -> 逻辑坐标
    var pts = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 2);
    pts[0] = tx; pts[1] = ty;
    pickerState.inverseMatrix.mapPoints(pts);
    var rawX = Math.floor(pts[0]);
    var rawY = Math.floor(pts[1]);

    // 范围检查
    if (pickerState.img) {
        if (rawX < 0 || rawY < 0 || rawX >= pickerState.img.getWidth() || rawY >= pickerState.img.getHeight()) {
            return;
        }
    }

    pickerState.touchX = rawX; pickerState.touchY = rawY;

    // 检查是否点中已有点
    pickerState.selectedIdx = -1;
    // 计算逻辑距离判定 (比如 40px)
    // 或者屏幕距离判定? 屏幕距离更好体验
    // 这里简化用逻辑距离，需结合当前 scale？
    // 用屏幕距离判断把：

    var minDist = 10000;
    var bestIdx = -1;

    for (var i = 0; i < pickerState.points.length; i++) {
        var p = pickerState.points[i];
        // 逻辑坐标差
        var dist = Math.hypot(p.x - rawX, p.y - rawY);
        // 获取缩放比例
        var values = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 9);
        pickerState.matrix.getValues(values);
        var scale = values[0];

        var screenDist = dist * scale;
        if (screenDist < 50) { // 触在点半径范围内
            if (screenDist < minDist) {
                minDist = screenDist;
                bestIdx = i;
            }
        }
    }

    if (bestIdx != -1) {
        pickerState.selectedIdx = bestIdx;
        device.vibrate(10);
    } else {
        // 新增点
        var color = pickerState.img.pixel(rawX, rawY);
        pickerState.points.push({ x: rawX, y: rawY, color: colors.toString(color) });
        pickerState.selectedIdx = pickerState.points.length - 1;
        device.vibrate(10);
    }
}

setupPickerTouch();

// 4. 保存配置
// 6. 新版保存逻辑 (Native Dialog)
function showSaveDialog(config) {
    ui.run(() => {
        // 获取或初始化分类列表
        var cats = storageMP.get("categories", ["默认", "我的英雄"]);
        var lastGroup = storageMP.get("last_group", "默认");
        var defaultIdx = cats.indexOf(lastGroup);
        if (defaultIdx < 0) defaultIdx = 0;

        var diag = dialogs.build({
            title: "保存多点找色方案",
            titleColor: "#000000",
            customView: (
                <vertical padding="16">
                    <text text="选择分类:" textColor="#666666" textSize="14sp" />
                    <horizontal>
                        <spinner id="sp_category" layout_weight="1" />
                        <button id="btn_add_cat" text="管理" w="auto" style="Widget.AppCompat.Button.Borderless.Colored" />
                    </horizontal>
                    <text text="方案名称:" textColor="#666666" textSize="14sp" margin="0 10 0 0" />
                    <input id="input_name" hint="请输入方案名" singleLine="true" />
                </vertical>
            ),
            positive: "保存",
            negative: "取消",
            cancelable: false
        }).on("positive", (dialog) => {
            var name = dialog.customView.input_name.getText().toString().trim();
            var catIdx = dialog.customView.sp_category.getSelectedItemPosition();
            var group = cats[catIdx] || "未分类";

            if (!name) { toast("名称不能为空"); return; }

            // 保存逻辑
            var finalConfig = config;
            finalConfig.group = group;

            var db = storageMP.get("heroes_mp", {});
            db[name] = finalConfig;
            storageMP.put("heroes_mp", db);
            storageMP.put("last_group", group); // 记住选择

            toast("已保存: " + group + " - " + name);
            restorePanel();
        }).show();

        // 初始化 Spinner
        var adapter = new android.widget.ArrayAdapter(context, android.R.layout.simple_spinner_item, cats);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        diag.customView.sp_category.setAdapter(adapter);
        diag.customView.sp_category.setSelection(defaultIdx);

        // 管理分类按钮
        diag.customView.btn_add_cat.click(() => {
            diag.dismiss();
            manageCategories(config); // 传递 config 以便回来
        });
    });
}

function manageCategories(pendingConfig) {
    var cats = storageMP.get("categories", ["默认", "我的英雄"]);

    dialogs.build({
        title: "分类管理",
        items: cats,
        positive: "新增分类",
        negative: "返回保存",
        neutral: "删除选中"
    }).on("item", (dialog, index, item) => {
        // 点击无操作
    }).on("positive", () => {
        dialogs.rawInput("输入新分类名称", "", function (name) {
            if (name) {
                cats.push(name);
                storageMP.put("categories", cats);
                manageCategories(pendingConfig); // 刷新
            } else {
                manageCategories(pendingConfig);
            }
        });
    }).on("neutral", (dialog) => {
        dialogs.select("删除哪个分类?", cats, function (i) {
            if (i >= 0) {
                cats.splice(i, 1);
                storageMP.put("categories", cats);
                manageCategories(pendingConfig);
            }
        });
    }).on("negative", () => {
        if (pendingConfig) showSaveDialog(pendingConfig);
    }).show();
}

function saveMultiPointDialog() {
    if (pickerState.points.length < 1) { toast("至少选一个主点"); return; }

    var main = pickerState.points[0];
    var config = {
        firstColor: main.color,
        offsets: [],
        threshold: 4,
        group: "默认" // 默认值
    };

    // 计算相对坐标
    for (var i = 1; i < pickerState.points.length; i++) {
        var p = pickerState.points[i];
        config.offsets.push([p.x - main.x, p.y - main.y, p.color]);
    }

    showSaveDialog(config);
}

// 5. 多点找色测试 & 管理
// 5. 多点找色测试 & 管理
panelWindow.btn_mp_manage.click(() => {
    refreshMpManagerList();
    AppState.panelPos.x = panelWindow.getX(); AppState.panelPos.y = panelWindow.getY();
    ui.run(() => {
        panelWindow.main_layout.setVisibility(8);
        panelWindow.mgr_mp_layout.setVisibility(0);
        panelWindow.setSize(-1, -1);
        panelWindow.setPosition(0, 0);
    });
});

panelWindow.btn_mp_test.click(() => performMultiPointTest("single"));
panelWindow.btn_mp_all.click(() => performMultiPointTest("all"));

// MP 管理逻辑
function closeMpManager() { ui.run(() => { panelWindow.mgr_mp_layout.setVisibility(8); panelWindow.main_layout.setVisibility(0); panelWindow.setSize(-2, -2); panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y); }); }
panelWindow.btn_mgr_mp_close.click(() => closeMpManager()); panelWindow.mgr_mp_mask.click(() => closeMpManager());

// 导出全部 MP
panelWindow.btn_mp_export_all.click(() => {
    var db = storageMP.get("heroes_mp", {});
    var json = JSON.stringify(db, null, 4);
    console.log(json);
    setClip(json); toast("全部配置已复制！"); closeMpManager();
});
panelWindow.btn_mp_manage_cats.click(() => manageCategories());


function refreshMpManagerList() {
    ui.run(() => {
        panelWindow.list_mp_container.removeAllViews();
        var db = storageMP.get("heroes_mp", {});
        var keys = Object.keys(db);
        if (keys.length === 0) {
            panelWindow.list_mp_container.addView(ui.inflate(<text text="暂无方案" textColor="#666666" gravity="center" padding="20" />, panelWindow.list_mp_container));
            return;
        }

        // 1. 分组数据
        var groups = {}; // "Category" -> [Items...]
        for (var i = 0; i < keys.length; i++) {
            var name = keys[i];
            var data = db[name];
            var gName = data.group || "未分类";
            if (!groups[gName]) groups[gName] = [];
            groups[gName].push({ name: name, data: data });
        }

        // 排序组名
        var gKeys = Object.keys(groups).sort();

        // 2. 渲染 UI
        for (var i = 0; i < gKeys.length; i++) {
            var gName = gKeys[i];
            var items = groups[gName];

            // 组头
            var header = ui.inflate(
                <vertical w="*" margin="0 5 0 0">
                    <text id="txt_group" text="" textSize="12sp" textColor="#00E676" bg="#33000000" padding="5 2" textStyle="bold" />
                    <frame h="1px" bg="#00E676" w="*" />
                </vertical>, panelWindow.list_mp_container);
            header.txt_group.setText("📂 " + gName + " (" + items.length + ")");
            panelWindow.list_mp_container.addView(header);

            // 组内项目
            for (var j = 0; j < items.length; j++) {
                var it = items[j];
                var name = it.name; var itemData = it.data;
                var ptCount = itemData.offsets.length + 1;

                // 如果是同名的显示稍微缩进
                var itemView = ui.inflate(
                    <horizontal w="*" bg="#11FFFFFF" margin="0 1" padding="10 5" gravity="center_vertical">
                        <text text="  " textSize="14sp" />
                        <text id="txt_name" text="" w="0" layout_weight="1" textColor="#FFFFFF" textSize="14sp" />
                        <text id="txt_info" text="" w="auto" textColor="#AAAAAA" textSize="10sp" margin="5 0" />
                        <frame id="btn_set_cat" w="30dp" h="30dp" bg="#33FFD700" margin="5 0" clickable="true">
                            <text text="📂" gravity="center" textSize="12sp" />
                        </frame>
                        <frame id="btn_export_one" w="30dp" h="30dp" bg="#330088FF" margin="5 0" clickable="true">
                            <text text="📋" gravity="center" textSize="12sp" />
                        </frame>
                        <frame id="btn_del" w="30dp" h="30dp" bg="#33FF0000" margin="5 0" clickable="true">
                            <text text="🗑️" gravity="center" textSize="12sp" />
                        </frame>
                    </horizontal>, panelWindow.list_mp_container);

                itemView.txt_name.setText(name);
                itemView.txt_info.setText(ptCount + "点");

                // 绑定事件
                (function (schemeName, data) {
                    itemView.btn_del.click(() => {
                        confirm("删 [" + schemeName + "] ?").then(v => {
                            if (v) {
                                var newDb = storageMP.get("heroes_mp", {});
                                delete newDb[schemeName];
                                storageMP.put("heroes_mp", newDb);
                                refreshMpManagerList();
                            }
                        });
                    });
                    itemView.btn_export_one.click(() => {
                        var exportObj = {}; exportObj[schemeName] = data;
                        setClip(JSON.stringify(exportObj, null, 4));
                        toast("已复制");
                    });
                    itemView.btn_set_cat.click(() => {
                        var cats = storageMP.get("categories", ["默认"]);
                        dialogs.select("移动 [" + schemeName + "] 到分类:", cats, function (i) {
                            if (i >= 0) {
                                var newCat = cats[i];
                                var newDb = storageMP.get("heroes_mp", {});
                                if (newDb[schemeName]) {
                                    newDb[schemeName].group = newCat;
                                    storageMP.put("heroes_mp", newDb);
                                    refreshMpManagerList();
                                    toast("已移动到: " + newCat);
                                }
                            }
                        });
                    });
                })(name, itemData);

                panelWindow.list_mp_container.addView(itemView);
            }
        }
    });
}

function performMultiPointTest(mode) {
    var db = storageMP.get("heroes_mp", {});
    var keys = Object.keys(db);
    if (keys.length === 0) { toast("无多点配置"); return; }

    if (mode === "single") {
        var opts = keys.map(k => k + " (" + (db[k].offsets.length + 1) + "点)");
        dialogs.select("选择方案", opts, function (idx) {
            if (idx >= 0) runMultiPointScan([keys[idx]], db);
        });
    } else {
        runMultiPointScan(keys, db);
    }
}

function runMultiPointScan(targetNames, db) {
    threads.start(function () {
        var rect = getScopeRect();
        // 隐藏窗口避免遮挡
        ui.run(() => { iconWindow.setPosition(10000, 10000); scopeWindow.setPosition(10000, 10000); });
        sleep(200);
        var img = captureScreen();
        ui.run(() => { scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y); });

        if (!img) return;

        // 安全限制: 确保 region 始终在图片尺寸范围内 [1080x2400]
        var imgW = img.getWidth(); var imgH = img.getHeight();
        var rx = Math.max(0, rect.x);
        var ry = Math.max(0, rect.y);
        var rw = Math.min(rect.w, imgW - rx);
        var rh = Math.min(rect.h, imgH - ry);
        // var region = [rx, ry, rw, rh];
        var region = [0, 0];

        var bestMatch = null;
        for (var i = 0; i < targetNames.length; i++) {
            var name = targetNames[i];
            var cfg = db[name];
            if (!cfg) continue;

            // 核心调用: images.findMultiColors
            var p = images.findMultiColors(img, cfg.firstColor, cfg.offsets, {
                region: region,
                // threshold: cfg.threshold || 4
                threshold: 30
            });

            if (p) {
                bestMatch = name;
                log("MP命中: " + name + " @ " + p);
                // 找到一个就停? 或者找最先的? 这里假设优先级
                break;
            }
        }

        img.recycle();
        updateLog(bestMatch ? ("MP: " + bestMatch) : "MP: 未找到");
        if (bestMatch) toast("MP: " + bestMatch);
    });
}

// ================= V18.0 核心算法 =================
function performAnalysis() {
    threads.start(function () {
        updateLog("智能分析...");
        var rect = getScopeRect();
        ui.run(() => scopeWindow.setPosition(10000, 10000));
        sleep(200);
        var img = captureScreen();
        ui.run(() => scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y));
        if (!img) return;
        var rawClip = images.clip(img, rect.x, rect.y, rect.w, rect.h);

        // V19.1 策略调整：大图分析背景纯净，只是用smartPreprocess算ROI，不传背景色
        var smartMeta = smartPreprocess(rawClip, null);
        var finalClip = images.clip(rawClip, smartMeta.roi.x, smartMeta.roi.y, smartMeta.roi.w, smartMeta.roi.h);

        var result = analyzeHSV(finalClip, false, null);

        finalClip.recycle();
        rawClip.recycle();
        img.recycle();

        if (result) {
            currentAnalysisResult = result;
            var hMain = result.main_rule.desc.split("H≈")[1].replace(")", "");
            var hSub = result.sub_rule ? result.sub_rule.desc.split("H≈")[1].replace(")", "") : "-";
            updateLog("H:" + hMain + " | H:" + hSub);
            ui.run(() => { panelWindow.btn_save.setBackground(getBg("#FF6D00", 5)); panelWindow.btn_save.setTextColor(colors.WHITE); });
        } else {
            updateLog("无针对性特征");
        }
    });
}

function saveFeatureDialog() {
    if (!currentAnalysisResult) { toast("请先分析"); return; }
    dialogs.rawInput("名称", "", function (name) {
        if (name) { var db = storage.get("heroes", {}); db[name] = currentAnalysisResult; storage.put("heroes", db); toast("保存: " + name); ui.run(() => { panelWindow.btn_save.setBackground(getBg("#444444", 5)); panelWindow.btn_save.setTextColor(colors.parseColor("#CCCCCC")); }); }
    });
}

function performTest() {
    var db = storage.get("heroes", {});
    if (Object.keys(db).length === 0 && !currentAnalysisResult) { toast("无数据"); return; }
    threads.start(function () {
        updateLog("匹配中...");
        var rect = getScopeRect();
        ui.run(() => scopeWindow.setPosition(10000, 10000));
        sleep(200);
        var img = captureScreen();
        ui.run(() => scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y));
        if (!img) return;
        var rawClip = images.clip(img, rect.x, rect.y, rect.w, rect.h);

        // V19.1 测试逻辑：使用【硬编码】背景色强制剔除
        var fixedBgHSV = getFixedBgHSV();
        // 传入 fixedBgHSV 让 smartPreprocess 以此为基准找边框
        var smartMeta = smartPreprocess(rawClip, fixedBgHSV);
        var finalClip = images.clip(rawClip, smartMeta.roi.x, smartMeta.roi.y, smartMeta.roi.w, smartMeta.roi.h);
        // 存入到本地测试
        images.save(finalClip, "/sdcard/goldFinger/finalClip.png");
        // 传入 fixedBgHSV 让 analyzeHSV 忽略背景色
        var currentStats = analyzeHSV(finalClip, true, fixedBgHSV);
        finalClip.recycle(); rawClip.recycle();
        var bestMatch = "未匹配"; var maxScore = 0;

        // console.show();
        console.log('currentStats', currentStats)
        log("=== V18.0 扣分制测试 ===");

        for (var name in db) {
            var score = calculateMatchScore(currentStats, db[name]);
            log(name + ": " + score.toFixed(1));
            if (score > maxScore && score > 50) { maxScore = score; bestMatch = name; }
        }
        if (currentAnalysisResult && maxScore <= 50) {
            var score = calculateMatchScore(currentStats, currentAnalysisResult);
            if (score > 40) { maxScore = score; bestMatch = "[当前分析]"; }
        }

        img.recycle();
        updateLog(bestMatch + " (" + maxScore.toFixed(0) + "%)");
        if (bestMatch !== "未匹配") toast("是: " + bestMatch);
    });
}

// 【关键更新】评分逻辑：引入扣分制
// 【关键更新 V20】评分逻辑：基于“像素质量权重” (Weighted Pixel Mass)
// 解决：天使(Main 60%) vs 剑仙(Main 20% + Sub 10% + Third 5%) 误判问题
// 原理：不再只看“排名”，而是看“该颜色占了多少面积”。
// 【关键更新 V21】评分逻辑：质量权重 + 完整度惩罚 (Completeness Ratio)
// 解决：雪姬(3色中2色匹配高，1色丢失) 得分 > 河豚(2色全匹配，但总质量略低) 的问题
// 核心：如果定义的规则越多，就必须满足得越完整，否则按比例扣分。
// 【关键更新 V23】评分逻辑：主色弹性匹配 (Elastic Main H)
// 解决：同样是哪吒，一个H=25(完美命中), 另一个H=10(只差一点但被0分淘汰) 的问题
// 核心：对于主色，如果严格范围没命中，允许扩大范围搜索，但给予降权惩罚。
function calculateMatchScore(stats, dna) {
    // 1. 计算总像素量
    var totalPixels = 0;
    if (!stats.sub || stats.sub.length === 0) return 0;
    for (var i = 0; i < stats.sub.length; i++) totalPixels += stats.sub[i].count;
    if (totalPixels === 0) return 0;

    var score = 0;
    var totalRules = 0;
    var matchedRules = 0;

    // 定义各规则的满分权重
    var weights = { main: 100, sub: 60, third: 40 };

    // 辅助函数：Looking for best match
    // isElasticAllowed: 是否允许弹性扩充范围 (仅主色开启)
    function processRule(rule, weightConf, isElasticAllowed) {
        if (!rule) return;
        totalRules++;

        var bestScore = 0;
        var bestQuality = 0;
        var bestCoverage = 0;
        var isElasticHit = false;

        for (var i = 0; i < stats.sub.length; i++) {
            var bin = stats.sub[i];

            // 1. 尝试严格匹配
            var quality = getMatchQuality(bin, rule);
            var elasticPenalty = 1.0;

            // 2. 如果严格匹配失败，且允许弹性，尝试宽容匹配
            if (quality === 0 && isElasticAllowed) {
                var wideRule = {
                    h_min: (rule.h_min - 15 + 360) % 360,
                    h_max: (rule.h_max + 15) % 360,
                    s_min: Math.max(0, rule.s_min - 0.1),
                    v_min: Math.max(0, rule.v_min - 0.1)
                };
                var elasticQ = getMatchQuality(bin, wideRule);
                if (elasticQ > 0) {
                    quality = elasticQ * 0.7; // 弹性命中，打7折
                    elasticPenalty = 0.7;
                    isElasticHit = true;
                }
            }

            if (quality > 0) {
                var coverage = bin.count / totalPixels;
                if (coverage < 0.05) coverage *= 0.5;
                if (coverage > 0.8) coverage = 0.8;

                var currentScore = quality * coverage * weightConf;
                if (currentScore > bestScore) {
                    bestScore = currentScore;
                    bestQuality = quality;
                    bestCoverage = coverage * elasticPenalty; // 弹性命中的覆盖率也视为“虚”的
                }
            }
        }

        score += bestScore;

        // 【完整度判断】
        // 弹性命中也算命中，但要求略高
        var threshold = isElasticHit ? 0.02 : 0.01;
        if (bestQuality > 0.2 && bestCoverage > threshold) {
            matchedRules++;
        }
    }

    // 主色允许弹性，副色/第三色严守纪律
    processRule(dna.main_rule, weights.main, true);
    processRule(dna.sub_rule, weights.sub, false);
    processRule(dna.third_rule, weights.third, false);

    // 2. 基础分归一化
    var finalScore = score * 2.0;

    // 3. 【核心惩罚】完整度乘区
    if (totalRules > 0) {
        var completeness = matchedRules / totalRules;
        finalScore *= completeness;
    }

    return Math.max(0, Math.min(100, finalScore));
}

function getMatchQuality(color, rule) {
    if (!color || !rule) return 0;

    // S/V (容错0.08)
    if (color.s < (rule.s_min - 0.08)) return 0;
    if (color.v < (rule.v_min - 0.08)) return 0;

    var h = color.h_val; var min = rule.h_min; var max = rule.h_max;

    var isInside = false;
    if (min < max) { if (h >= min && h <= max) isInside = true; }
    else { if (h >= min || h <= max) isInside = true; }

    // 弹性缓冲区
    var isBuffer = false; var buffer = 12;
    if (!isInside) {
        if (min < max) { if (h >= min - buffer && h <= max + buffer) isBuffer = true; }
        else {
            var t = (360 - min) + max; var c = (min + t / 2) % 360; var r = t / 2; var d1 = Math.abs(h - c); var d2 = 360 - d1; var diff = Math.min(d1, d2);
            if (diff <= r + buffer) isBuffer = true;
        }
    }

    if (!isInside && !isBuffer) return 0;

    // V22: 严厉打击缓冲区匹配
    // Inside: 0.5 base. Buffer: 0.15 base (was 0.25)
    var quality = isInside ? 0.5 : 0.15;

    var svPass = true;
    if (color.s < (rule.s_min - 0.08)) svPass = false;
    if (color.v < (rule.v_min - 0.08)) svPass = false;
    // 如果 SV 都达标，翻倍
    if (svPass) quality *= 2;

    // 距离衰减
    var center, diff, range;
    if (min < max) { center = (min + max) / 2; range = (max - min) / 2; diff = Math.abs(h - center); }
    else { var t = (360 - min) + max; center = (min + t / 2) % 360; range = t / 2; var d1 = Math.abs(h - center); var d2 = 360 - d1; diff = Math.min(d1, d2); }

    // 如果在缓冲区，距离衰减更重
    // diff 本身已经大于 range
    var distRatio = diff / range;
    var distFactor = 1.0;

    if (isBuffer) {
        // Buffer区间：distRatio > 1.0 (e.g. 1.5)
        // 衰减公式： (1 - (ratio - 1)) -> 越远越低
        // e.g. ratio=1.5 -> factor=0.5
        // e.g. ratio=2.0 -> factor=0
        distFactor = Math.max(0, 1.0 - (distRatio - 1.0) * 2.0);
    } else {
        // Inside区间：distRatio 0~1
        // 保持高分，微量衰减
        distFactor = 1.0 - distRatio * 0.2;
    }

    return parseFloat((quality * distFactor).toFixed(2));
}

function analyzeHSV(clip, returnRaw, ignoreBgHSV) {
    var step = 1;
    var bins = [];
    for (var i = 0; i < 36; i++) bins[i] = { count: 0, s_sum: 0, v_sum: 0, h_val: i * 10, merged: false };
    var totalPixels = 0;
    for (var y = 0; y < clip.getHeight(); y += step) {
        for (var x = 0; x < clip.getWidth(); x += step) {
            var color = clip.pixel(x, y);
            var r = colors.red(color), g = colors.green(color), b = colors.blue(color);
            var hsv = rgbToHsv(r, g, b);
            if (ignoreBgHSV && isHsvSimilar(hsv, ignoreBgHSV)) continue; // 去除背景
            if (hsv.s < 0.05) continue;
            var binIndex = Math.floor(hsv.h / 10);
            if (binIndex >= 36) binIndex = 35;
            bins[binIndex].count++;
            bins[binIndex].s_sum += hsv.s;
            bins[binIndex].v_sum += hsv.v;
            totalPixels++;
        }
    }
    if (totalPixels < 10) return null;

    // 聚合逻辑 (V17)
    var validBins = bins.filter(b => b.count > totalPixels * 0.02);
    validBins.sort((a, b) => b.count - a.count);

    for (var i = 0; i < 36; i++) {
        if (bins[i].count > 0) { bins[i].s = bins[i].s_sum / bins[i].count; bins[i].v = bins[i].v_sum / bins[i].count; }
    }

    var finalBins = [];
    for (var i = 0; i < validBins.length; i++) {
        var current = validBins[i];
        if (current.merged) continue;
        for (var j = i + 1; j < validBins.length; j++) {
            var other = validBins[j];
            if (other.merged) continue;
            var diff = Math.abs(current.h_val - other.h_val);
            if (diff > 180) diff = 360 - diff;
            if (diff <= 20) {
                var totalCount = current.count + other.count;
                current.s = (current.s * current.count + other.s * other.count) / totalCount;
                current.v = (current.v * current.count + other.v * other.count) / totalCount;
                current.count = totalCount;
                other.merged = true;
            }
        }
        finalBins.push(current);
    }
    finalBins.sort((a, b) => b.count - a.count);

    if (returnRaw) return { main: finalBins.slice(0, 3), sub: finalBins.slice(0, 10) };

    var resultObj = {};
    var main = finalBins[0];
    resultObj.main_rule = generateRule(main, "主色");

    var sub = null;
    for (var k = 1; k < finalBins.length; k++) {
        var diff = Math.abs(finalBins[k].h_val - main.h_val);
        if (diff > 180) diff = 360 - diff;
        if (diff > 30) { sub = finalBins[k]; break; }
    }
    if (sub) {
        resultObj.sub_rule = generateRule(sub, "副色");
        var third = null;
        for (var j = 1; j < finalBins.length; j++) {
            var h = finalBins[j].h_val;
            var d1 = Math.abs(h - main.h_val); if (d1 > 180) d1 = 360 - d1;
            var d2 = Math.abs(h - sub.h_val); if (d2 > 180) d2 = 360 - d2;
            if (d1 > 30 && d2 > 30) { third = finalBins[j]; break; }
        }
        if (third) resultObj.third_rule = generateRule(third, "第三色");
    }
    return resultObj;
}

function generateRule(bin, label) {
    var center_h = bin.h_val + 5;
    var tolerance = 8;
    return {
        h_min: (center_h - tolerance + 360) % 360,
        h_max: (center_h + tolerance) % 360,
        s_min: parseFloat(Math.max(0, bin.s - 0.25).toFixed(2)),
        v_min: parseFloat(Math.max(0, bin.v - 0.25).toFixed(2)),
        desc: label + "(H≈" + center_h + ")"
    };
}

function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h, s, v = max; var d = max - min;
    s = max === 0 ? 0 : d / max;
    if (max === min) h = 0;
    else { switch (max) { case r: h = (g - b) / d + (g < b ? 6 : 0); break; case g: h = (b - r) / d + 2; break; case b: h = (r - g) / d + 4; break; } h /= 6; }
    return { h: h * 360, s: s, v: v };
}

setInterval(() => { }, 1000);

// ================= V19.0 辅助函数 =================
function getFixedBgHSV() {
    var c = colors.parseColor(GRID_BG_COLOR);
    return rgbToHsv(colors.red(c), colors.green(c), colors.blue(c));
}

function smartPreprocess(clip, forceBgHSV) {
    var w = clip.getWidth(), h = clip.getHeight();
    var bgHSV = forceBgHSV;

    // 如果没强制指定背景，则自动采样
    if (!bgHSV) {
        var bgSamples = [
            clip.pixel(2, 2), clip.pixel(w - 3, 2),
            clip.pixel(2, h - 3), clip.pixel(w - 3, h - 3)
        ];
        var bgColor = bgSamples[0];
        var r = colors.red(bgColor), g = colors.green(bgColor), b = colors.blue(bgColor);
        bgHSV = rgbToHsv(r, g, b);
    }

    // 2. 获取内容边界 (去除背景)
    var bounds = getContentBounds(clip, bgHSV);

    // 3. 智能布局分析
    if (bounds) {
        // 检测是否为横向双排 (2星特征: 宽 > 高 * 1.5)
        // 如果是双排，只取左半边，确保色量分布与单体一致
        if (bounds.w > bounds.h * 1.5) {
            bounds.w = Math.floor(bounds.w / 2);
            // console.log("检测到双排布局，自动裁切左半部");
        }
    } else {
        // 全是背景，保持原样避免崩溃
        bounds = { x: 0, y: 0, w: w, h: h };
    }

    return { roi: bounds, bgHSV: bgHSV };
}

function getContentBounds(clip, bgHSV) {
    var minX = clip.getWidth(), maxX = 0, minY = clip.getHeight(), maxY = 0;
    var w = clip.getWidth(), h = clip.getHeight();
    var hasContent = false;

    // 步进扫描，提升性能
    for (var y = 2; y < h - 2; y += 2) {
        for (var x = 2; x < w - 2; x += 2) {
            var color = clip.pixel(x, y);
            var r = colors.red(color), g = colors.green(color), b = colors.blue(color);
            var hsv = rgbToHsv(r, g, b);

            if (!isHsvSimilar(hsv, bgHSV)) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
                hasContent = true;
            }
        }
    }

    if (!hasContent) return null;
    // 稍微扩大边界，防止把英雄边缘切掉
    var padding = 2;
    minX = Math.max(0, minX - padding);
    minY = Math.max(0, minY - padding);
    maxX = Math.min(w, maxX + padding);
    maxY = Math.min(h, maxY + padding);

    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function isHsvSimilar(hsv1, hsv2) {
    // 背景通常暗淡或特定色，稍微放宽S和V检测
    // H: 差值 < 30
    // S: 差值 < 0.2
    // V: 差值 < 0.25

    var hDiff = Math.abs(hsv1.h - hsv2.h);
    if (hDiff > 180) hDiff = 360 - hDiff;

    if (hDiff < BG_TOLERANCE.h &&
        Math.abs(hsv1.s - hsv2.s) < BG_TOLERANCE.s &&
        Math.abs(hsv1.v - hsv2.v) < BG_TOLERANCE.v) {
        return true;
    }
    return false;
}