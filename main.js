/**
 * Hero Scanner Pro - Modularized Entry Point
 */

var Utils = require('./modules/Utils.js');
var Storage = require('./modules/Storage.js');
var SchemeManager = require('./modules/SchemeManager.js');
var ColorPicker = require('./modules/ColorPicker.js');
var DrawFloaty = require('./modules/DrawFloaty.js');
var GridTool = require('./modules/GridTool.js');

importClass(android.graphics.Paint);
importClass(android.graphics.Color);
importClass(android.graphics.Rect);
importClass(android.graphics.Matrix);
importClass(android.graphics.drawable.GradientDrawable);

// --- Permissions ---
if (!requestScreenCapture()) { toast("请求截图失败"); exit(); }
if (!floaty.checkPermission()) { toast("请开启悬浮窗权限"); floaty.requestPermission(); exit(); }

// --- UI Layouts ---
var iconSizeDp = 50;
var iconWindow = floaty.rawWindow(
    <frame w="*" h="*">
        <frame id="icon_bg" w="{{iconSizeDp}}dp" h="{{iconSizeDp}}dp" layout_gravity="center">
            <text id="icon_text" text="H" textSize="24sp" textColor="#FFFFFF" gravity="center" w="*" h="*" />
            <frame id="icon_touch" w="*" h="*" bg="#00000000" />
        </frame>
    </frame>
);
iconWindow.setSize(Utils.dp2px(iconSizeDp), Utils.dp2px(iconSizeDp));
iconWindow.setPosition(10000, 10000);
ui.run(() => { iconWindow.icon_bg.setBackground(Utils.getBg("#00E676", 25)); });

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
            <text id="coord_text" text="" textSize="10sp" textColor="#00E676" bg="#33000000" padding="2dp" layout_gravity="top|left" />
        </frame>
    </frame>
);

var pickerWindow = floaty.rawWindow(
    <vertical w="*" h="*">
        <canvas id="picker_canvas" w="*" h="0dp" layout_weight="1" clickable="true" focusable="true" />
        <vertical id="picker_control_panel" w="*" h="auto" bg="#CC000000" padding="5">
            <horizontal gravity="center">
                <button id="btn_pad_up" text="↑" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" padding="0" />
                <button id="btn_undo" text="↶" w="60dp" h="45dp" bg="#AAFF9800" textColor="#FFFFFF" margin="2" padding="0" />
                <button id="btn_cancel" text="❌" w="60dp" h="45dp" bg="#AAFF0000" textColor="#FFFFFF" margin="2" padding="0" />
            </horizontal>
            <horizontal gravity="center">
                <button id="btn_pad_left" text="←" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" padding="0" />
                <button id="btn_pad_down" text="↓" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" padding="0" />
                <button id="btn_pad_right" text="→" w="60dp" h="45dp" bg="#AA333333" textColor="#FFFFFF" margin="2" padding="0" />
                <button id="btn_ok" text="✅" w="60dp" h="45dp" bg="#AA00E676" textColor="#FFFFFF" margin="2" padding="0" />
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
                <text text="HERO SCANNER PRO" textColor="#00E676" textSize="12sp" textStyle="bold" layout_weight="1" />
                <text id="btn_mini" text="➖" textColor="#FFFFFF" padding="5dp" textSize="14sp" />
                <text id="btn_close" text="❌" textColor="#FF5252" padding="5dp" textSize="12sp" />
            </horizontal>
            <frame h="1px" bg="#33FFFFFF" w="*" />

            {/* HSV Section */}
            <vertical padding="8dp">
                <text text="HSV 分析" textColor="#666666" textSize="8sp" margin="2dp 0" />
                <horizontal gravity="center" margin="0 2dp">
                    <button id="btn_analyze" text="分析" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_save" text="保存" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_test" text="测试" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_manage" text="管理" w="50dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                </horizontal>

                {/* MP Section */}
                <text text="多点找色 (MultiPoint)" textColor="#666666" textSize="8sp" margin="2dp 5dp" />
                <horizontal gravity="center" margin="0 2dp">
                    <button id="btn_mp_pick" text="Pick 取色" w="60dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_mp_manage" text="管理" w="40dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_mp_test" text="单测" w="40dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                    <button id="btn_mp_all" text="全测" w="40dp" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="2dp" padding="0" />
                </horizontal>

                {/* Controls */}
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
                    <button id="btn_grid_divide" text="🔳" w="35dp" h="35dp" textSize="10sp" bg="#333333" padding="0" margin="5 0" />
                    <button id="btn_grid_manage" text="📁" w="35dp" h="35dp" textSize="10sp" bg="#333333" padding="0" />
                </horizontal>
                <button id="btn_eye" text="打开区域选择框" w="*" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" margin="0 5" padding="0" />
                <text id="log_text" text="就绪" textColor="#BBBBBB" textSize="9sp" h="40dp" margin="5dp" bg="#33000000" padding="3dp" />

                {/* Custom Test Section */}
                <text text="自定义测试 (Custom Test)" textColor="#666666" textSize="8sp" margin="2dp 5dp" />
                <horizontal gravity="center" bg="#11FFFFFF" padding="5dp" margin="0 2dp">
                    <button id="btn_run_custom_test" text="执行测试脚本" w="*" h="30dp" style="Widget.AppCompat.Button.Colored" textSize="10sp" padding="0" />
                </horizontal>
            </vertical>
        </vertical>

        {/* HSV Manager Panel */}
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
                    <button id="btn_export" text="导出全部配置" w="*" h="40dp" style="Widget.AppCompat.Button.Colored" padding="0" />
                </horizontal>
            </vertical>
        </frame>

        {/* MP Manager Panel */}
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
                    <button id="btn_mp_manage_cats" text="📂 分类管理" w="0" layout_weight="1" h="40dp" style="Widget.AppCompat.Button.Colored" margin="0 0 5 0" padding="0" />
                    <button id="btn_mp_export_all" text="导出全部" w="0" layout_weight="1" h="40dp" style="Widget.AppCompat.Button.Colored" padding="0" />
                </horizontal>
            </vertical>
        </frame>

        {/* Grid Manager Panel */}
        <frame id="mgr_grid_layout" w="*" h="*" visibility="gone">
            <frame id="mgr_grid_mask" w="*" h="*" bg="#AA000000" clickable="true" />
            <vertical id="mgr_grid_panel" w="300dp" h="400dp" layout_gravity="center" bg="#EE1A1A1A" clickable="true">
                <horizontal bg="#FF222222" padding="10dp" gravity="center_vertical">
                    <text text="网格方案库" textColor="#00E676" textSize="16sp" textStyle="bold" layout_weight="1" />
                    <text id="btn_mgr_grid_close" text="✕" textColor="#FFFFFF" textSize="18sp" padding="5dp" />
                </horizontal>
                <scroll layout_weight="1" bg="#11FFFFFF">
                    <vertical id="list_grid_container" padding="5dp"></vertical>
                </scroll>
            </vertical>
        </frame>
    </frame>
);

// --- Initialization ---
panelWindow.exitOnClose();
panelWindow.main_layout.setBackground(Utils.getBg("#EE1A1A1A", 15));
panelWindow.mgr_panel.setBackground(Utils.getBg("#EE222222", 15));
panelWindow.mgr_mp_panel.setBackground(Utils.getBg("#EE222222", 15));
panelWindow.mgr_grid_panel.setBackground(Utils.getBg("#EE222222", 15));

var padBg = Utils.getBg("#333333", 5);
var padBtns = [panelWindow.btn_size_minus, panelWindow.btn_size_plus, panelWindow.pad_left, panelWindow.pad_right, panelWindow.pad_up, panelWindow.pad_down, panelWindow.btn_grid_divide, panelWindow.btn_grid_manage];
padBtns.forEach(b => b.setBackground(padBg));

// App State
var AppState = {
    isMinimized: false,
    isScopeVisible: false,
    panelPos: { x: 50, y: 200 },
    iconPos: { x: 0, y: device.height / 3 },
    scopePos: { x: 300, y: 500, w: Utils.dp2px(100), h: Utils.dp2px(100) }
};

var STATUS_BAR_HEIGHT = context.getResources().getDimensionPixelSize(context.getResources().getIdentifier("status_bar_height", "dimen", "android"));


panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y);
scopeWindow.setSize(AppState.scopePos.w, AppState.scopePos.h);
if (AppState.isScopeVisible) {
    scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y);
} else {
    scopeWindow.setPosition(10000, 10000);
}

// --- Module Init ---
ColorPicker.init(pickerWindow);
SchemeManager.init(panelWindow);
GridTool.init(panelWindow);

// --- Main Events ---
// 1. Min/Max
panelWindow.btn_mini.click(() => toggleMinimize(true));
panelWindow.btn_close.click(() => exit());
panelWindow.btn_eye.click(() => {
    AppState.isScopeVisible = !AppState.isScopeVisible;
    if (AppState.isScopeVisible) {
        scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y);
        panelWindow.btn_eye.setText("关闭区域选择框");
    } else {
        scopeWindow.setPosition(10000, 10000);
        panelWindow.btn_eye.setText("打开区域选择框");
    }
});

function toggleMinimize(minimize) {
    if (minimize) {
        AppState.panelPos.x = panelWindow.getX(); AppState.panelPos.y = panelWindow.getY();
        ui.run(() => {
            panelWindow.setPosition(10000, 10000);
            iconWindow.setPosition(AppState.iconPos.x, AppState.iconPos.y);
        });
    } else {
        ui.run(() => {
            iconWindow.setPosition(10000, 10000);
            panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y);
        });
    }
}

// 2. Icon Touch
var iconDx, iconDy, iconWinX, iconWinY;
iconWindow.icon_touch.setOnTouchListener(function (view, event) {
    switch (event.getAction()) {
        case event.ACTION_DOWN:
            iconDx = event.getRawX(); iconDy = event.getRawY();
            iconWinX = iconWindow.getX(); iconWinY = iconWindow.getY();
            return true;
        case event.ACTION_MOVE:
            iconWindow.setPosition(iconWinX + (event.getRawX() - iconDx), iconWinY + (event.getRawY() - iconDy));
            return true;
        case event.ACTION_UP:
            if (Math.abs(event.getRawX() - iconDx) < Utils.dp2px(10)) toggleMinimize(false);
            else { AppState.iconPos.x = iconWindow.getX(); AppState.iconPos.y = iconWindow.getY(); }
            return true;
    }
    return true;
});

// 3. Panel Drag
var panelDx, panelDy, panelWinX, panelWinY;
panelWindow.title_bar.setOnTouchListener(function (view, event) {
    switch (event.getAction()) {
        case event.ACTION_DOWN:
            panelDx = event.getRawX(); panelDy = event.getRawY();
            panelWinX = panelWindow.getX(); panelWinY = panelWindow.getY();
            return true;
        case event.ACTION_MOVE:
            panelWindow.setPosition(panelWinX + (event.getRawX() - panelDx), panelWinY + (event.getRawY() - panelDy));
            return true;
        case event.ACTION_UP:
            AppState.panelPos.x = panelWindow.getX(); AppState.panelPos.y = panelWindow.getY();
            return true;
    }
    return true;
});

// 4. Scope Drag & Resize
var scopeDx, scopeDy, scopeWinX, scopeWinY;
scopeWindow.scope_touch.setOnTouchListener(function (view, event) {
    switch (event.getAction()) {
        case event.ACTION_DOWN:
            scopeDx = event.getRawX(); scopeDy = event.getRawY();
            scopeWinX = scopeWindow.getX(); scopeWinY = scopeWindow.getY();
            ui.run(() => { scopeWindow.scope_touch.setBackgroundColor(android.graphics.Color.parseColor("#2200E676")); });
            return true;
        case event.ACTION_MOVE:
            var newX = Math.round(scopeWinX + (event.getRawX() - scopeDx));
            var newY = Math.round(scopeWinY + (event.getRawY() - scopeDy));
            scopeWindow.setPosition(newX, newY);
            // 显示 Y 时加上状态栏高度，保证是从屏幕物理最顶端算的
            scopeWindow.coord_text.setText(newX + "," + (newY + STATUS_BAR_HEIGHT));
            return true;
        case event.ACTION_UP:
            ui.run(() => { scopeWindow.scope_touch.setBackgroundColor(android.graphics.Color.TRANSPARENT); });
            AppState.scopePos.x = scopeWindow.getX(); AppState.scopePos.y = scopeWindow.getY();
            scopeWindow.coord_text.setText(parseInt(AppState.scopePos.x) + "," + (parseInt(AppState.scopePos.y) + STATUS_BAR_HEIGHT));
            return true;
    }
    return true;
});

var startW, startH, resizeX, resizeY;
scopeWindow.resize_handle.setOnTouchListener(function (view, event) {
    switch (event.getAction()) {
        case event.ACTION_DOWN:
            resizeX = event.getRawX(); resizeY = event.getRawY();
            startW = scopeWindow.getWidth(); startH = scopeWindow.getHeight();
            return true;
        case event.ACTION_MOVE:
            var dx = event.getRawX() - resizeX; var dy = event.getRawY() - resizeY;
            var newW = Math.max(Utils.dp2px(5), startW + dx);
            var newH = Math.max(Utils.dp2px(5), startH + dy);
            scopeWindow.setSize(parseInt(newW), parseInt(newH));
            return true;
        case event.ACTION_UP:
            AppState.scopePos.w = scopeWindow.getWidth(); AppState.scopePos.h = scopeWindow.getHeight();
            updateScopeWindow();
            return true;
    }
    return true;
});

function updateScopeWindow() {
    ui.run(() => {
        scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y);
        scopeWindow.setSize(AppState.scopePos.w, AppState.scopePos.h);
        scopeWindow.resize_handle.setVisibility(0);
        scopeWindow.coord_text.setText(parseInt(AppState.scopePos.x) + "," + (parseInt(AppState.scopePos.y) + STATUS_BAR_HEIGHT));
        updateLog("Size: " + parseInt(AppState.scopePos.w) + "x" + parseInt(AppState.scopePos.h));
    });
}
function updateLog(str) { ui.run(() => panelWindow.log_text.setText(str)); }

var MOVE_STEP = 1; var SIZE_STEP = 2;
panelWindow.pad_left.click(() => { AppState.scopePos.x -= MOVE_STEP; updateScopeWindow(); });
panelWindow.pad_right.click(() => { AppState.scopePos.x += MOVE_STEP; updateScopeWindow(); });
panelWindow.pad_up.click(() => { AppState.scopePos.y -= MOVE_STEP; updateScopeWindow(); });
panelWindow.pad_down.click(() => { AppState.scopePos.y += MOVE_STEP; updateScopeWindow(); });
panelWindow.btn_size_plus.click(() => { AppState.scopePos.w += SIZE_STEP; AppState.scopePos.h += SIZE_STEP; updateScopeWindow(); });
panelWindow.btn_size_minus.click(() => { var min = Utils.dp2px(5); if (AppState.scopePos.w > min) AppState.scopePos.w -= SIZE_STEP; if (AppState.scopePos.h > min) AppState.scopePos.h -= SIZE_STEP; updateScopeWindow(); });

panelWindow.btn_grid_divide.click(() => {
    GridTool.showGridDialog(AppState.scopePos);
});

// Custom Test Logic
panelWindow.btn_run_custom_test.click(() => {
    toggleMinimize(true);
    var testDir = files.join(files.cwd(), "test");
    if (!files.exists(testDir)) {
        files.ensureDir(testDir + "/");
        toast("测试目录已创建，请放入脚本");
        return;
    }

    var jsFiles = files.listDir(testDir, (f) => f.endsWith(".js"));
    if (jsFiles.length === 0) {
        toast("test 目录下没有 .js 文件");
        return;
    }

    dialogs.select("选择要运行的测试脚本", jsFiles, (idx) => {
        if (idx >= 0) {
            var scriptPath = files.join(testDir, jsFiles[idx]);
            threads.start(function () {
                try {
                    toastLog("开始执行: " + jsFiles[idx]);
                    engines.execScriptFile(scriptPath);
                } catch (e) {
                    toastLog("脚本执行出错: " + e);
                }
            });
        }
    });
});

// --- Connect Logic ---

// MP Logic
panelWindow.btn_mp_pick.click(() => {
    threads.start(function () {
        ui.run(() => {
            panelWindow.setPosition(10000, 10000);
            iconWindow.setPosition(10000, 10000);
            scopeWindow.setPosition(10000, 10000);
        });
        sleep(300);
        var img = captureScreen();
        if (!img) { toast("截图失败"); restorePanel(); return; }

        ColorPicker.start(img, restorePanel);
    });
});

function restorePanel() {
    ui.run(() => {
        panelWindow.setPosition(AppState.panelPos.x, AppState.panelPos.y);
    });
}

// TODO: Port HSV Logic (btn_analyze, btn_save, btn_test, btn_manage)
// For now, I'll log placeholders to confirm architecture works
panelWindow.btn_analyze.click(() => toast("HSV逻辑移植中..."));
panelWindow.btn_save.click(() => toast("HSV逻辑移植中..."));
panelWindow.btn_test.click(() => toast("HSV逻辑移植中..."));
panelWindow.btn_manage.click(() => toast("HSV逻辑移植中..."));

// TODO: MP Test logic (ColorPicker/Start handled picking. Test Logic needs performMultiPointTest function)
// I will copy performMultiPointTest here.
function getScopeRect() {
    var winX = scopeWindow.getX(); var winY = scopeWindow.getY();
    var w = scopeWindow.getWidth(); var h = scopeWindow.getHeight();
    // Simplified for module
    return { x: parseInt(winX), y: parseInt(winY), w: parseInt(w), h: parseInt(h) };
}

panelWindow.btn_mp_test.click(() => performMultiPointTest("single"));
panelWindow.btn_mp_all.click(() => performMultiPointTest("all"));

function performMultiPointTest(mode) {
    var db = Storage.getMP().get("heroes_mp", {});
    var keys = Object.keys(db);
    if (keys.length === 0) { toast("无配置"); return; }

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
        var rect = getScopeRect(); // Need to fix this function to get correct screen coords
        // Hide
        ui.run(() => { iconWindow.setPosition(10000, 10000); scopeWindow.setPosition(10000, 10000); });
        sleep(200);
        var img = captureScreen();
        ui.run(() => { scopeWindow.setPosition(AppState.scopePos.x, AppState.scopePos.y); });

        if (!img) return;
        log(2)
        // Scope logic
        // ... (Simplified: use full screen if complex) or reuse existing logic
        // For verify, just use full screen with crop?
        var region = null; // Full screen for now to avoid coord issues in rewrite

        var MultiPointTool = require('./modules/MultiPointTool.js'); // Require here

        var results = [];
        var drawList = [];
        var startTime = new Date().getTime();

        for (var i = 0; i < targetNames.length; i++) {
            var name = targetNames[i];
            var cfg = db[name];
            var p = MultiPointTool.find(img, cfg, { threshold: 30 }); // Use tool!
            if (p) {
                results.push(name + ": (" + p.x + "," + p.y + ")");
                drawList.push({ coord: [p.x, p.y], text: name });
            }
        }
        var dt = new Date().getTime() - startTime;

        if (results.length > 0) {
            DrawFloaty.draw(drawList, 2000);
            toastLog("结果 (" + dt + "ms)" + results.join("\n"));
        } else {
            toastLog("未找到 (耗时" + dt + "ms)");
        }
        img.recycle();
    });
}


setInterval(() => {

}, 1000);