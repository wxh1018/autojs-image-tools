/**
 * GridTool - 区域网格划分工具
 * 支持保存、命名、管理功能
 */
var GridTool = {};
var DrawFloaty = require('./DrawFloaty.js');
var Storage = require('./Storage.js');

var uiWindow = null;
var originalPos = { x: 50, y: 200 };

GridTool.init = function (panelWindow) {
    uiWindow = panelWindow;
    // 绑定管理按钮事件
    if (uiWindow.btn_grid_manage) {
        uiWindow.btn_grid_manage.click(() => GridTool.showManager());
    }
    // 关闭管理面板
    if (uiWindow.btn_mgr_grid_close) {
        uiWindow.btn_mgr_grid_close.click(() => closeManager());
        uiWindow.mgr_grid_mask.click(() => closeManager());
    }
};

/**
 * 划分网格逻辑
 */
GridTool.divide = function (scope, rows, cols) {
    var cellW = Math.floor(scope.w / cols);
    var cellH = Math.floor(scope.h / rows);
    var result = [];

    for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
            var x = scope.x + c * cellW;
            var y = scope.y + r * cellH;
            result.push([x, y, cellW, cellH]);
        }
    }
    return result;
};

/**
 * 显示并保存配置对话框
 */
GridTool.showGridDialog = function (scope) {
    var STATUS_BAR_HEIGHT = context.getResources().getDimensionPixelSize(context.getResources().getIdentifier("status_bar_height", "dimen", "android"));
    var physicalScope = {
        x: scope.x,
        y: scope.y + STATUS_BAR_HEIGHT,
        w: scope.w,
        h: scope.h
    };

    dialogs.build({
        title: "网格划分并保存",
        customView: (
            <vertical padding="16">
                <text text="方案名称:" textColor="#666666" />
                <input id="input_name" hint="请输入保存名称" text={"网格_" + new Date().getTime().toString().slice(-4)} />

                <horizontal margin="0 5">
                    <text text="行数 (Rows):" w="80dp" gravity="center_vertical" />
                    <input id="input_rows" text="5" inputType="number" layout_weight="1" />
                </horizontal>
                <horizontal>
                    <text text="列数 (Cols):" w="80dp" gravity="center_vertical" />
                    <input id="input_cols" text="3" inputType="number" layout_weight="1" />
                </horizontal>
            </vertical>
        ),
        positive: "保存并预览",
        negative: "仅复制不保存"
    }).on("positive", (dialog) => {
        var name = dialog.customView.input_name.getText().toString().trim();
        var rows = parseInt(dialog.customView.input_rows.getText().toString()) || 1;
        var cols = parseInt(dialog.customView.input_cols.getText().toString()) || 1;

        var grid = GridTool.divide(physicalScope, rows, cols);
        if (name) {
            saveGridData(name, { rows: rows, cols: cols, region: physicalScope, data: grid });
        }

        copyAndPreview(grid);
    }).on("negative", (dialog) => {
        var rows = parseInt(dialog.customView.input_rows.getText().toString()) || 1;
        var cols = parseInt(dialog.customView.input_cols.getText().toString()) || 1;
        var grid = GridTool.divide(physicalScope, rows, cols);
        copyAndPreview(grid);
    }).show();
};

function copyAndPreview(grid) {
    setClip(JSON.stringify(grid));
    toast("已复制到剪贴板");
    var previewList = grid.map((r, i) => {
        return { region: [r[0], r[1], r[0] + r[2], r[1] + r[3]], text: (i + 1) };
    });
    DrawFloaty.draw(previewList, 3000);
}

function saveGridData(name, obj) {
    var db = Storage.getMP().get("grid_configs", {});
    db[name] = obj;
    Storage.getMP().put("grid_configs", db);
    toast("网格方案 [" + name + "] 已保存");
}

/**
 * 列表管理界面
 */
GridTool.showManager = function () {
    if (!uiWindow) return;
    refreshList();
    ui.run(() => {
        originalPos.x = uiWindow.getX();
        originalPos.y = uiWindow.getY();
        uiWindow.main_layout.setVisibility(8);
        uiWindow.mgr_grid_layout.setVisibility(0);
        uiWindow.setSize(-1, -1);
        uiWindow.setPosition(0, 0);
    });
};

function closeManager() {
    ui.run(() => {
        uiWindow.mgr_grid_layout.setVisibility(8);
        uiWindow.main_layout.setVisibility(0);
        uiWindow.setSize(-2, -2);
        uiWindow.setPosition(originalPos.x, originalPos.y);
    });
}

function refreshList() {
    ui.run(() => {
        uiWindow.list_grid_container.removeAllViews();
        var db = Storage.getMP().get("grid_configs", {});
        var keys = Object.keys(db);

        if (keys.length === 0) {
            uiWindow.list_grid_container.addView(ui.inflate(<text text="暂无网格方案" textColor="#666666" gravity="center" padding="20" />, uiWindow.list_grid_container));
            return;
        }

        keys.forEach(name => {
            var data = db[name];
            var itemView = ui.inflate(
                <horizontal w="*" bg="#11FFFFFF" margin="0 1" padding="10 5" gravity="center_vertical">
                    <vertical layout_weight="1">
                        <text id="txt_name" text="" textColor="#FFFFFF" textSize="14sp" />
                        <text id="txt_info" text="" textColor="#AAAAAA" textSize="9sp" />
                    </vertical>
                    <frame id="btn_preview" w="30dp" h="30dp" bg="#3300FF00" margin="5 0" clickable="true"><text text="👁" gravity="center" padding="0" /></frame>
                    <frame id="btn_copy" w="30dp" h="30dp" bg="#330088FF" margin="5 0" clickable="true"><text text="📋" gravity="center" padding="0" /></frame>
                    <frame id="btn_del" w="30dp" h="30dp" bg="#33FF0000" margin="5 0" clickable="true"><text text="🗑️" gravity="center" padding="0" /></frame>
                </horizontal>, uiWindow.list_grid_container);

            itemView.txt_name.setText(name);
            itemView.txt_info.setText(data.rows + "x" + data.cols + " (" + data.data.length + "格)");

            itemView.btn_preview.click(() => {
                var previewList = data.data.map((r, i) => {
                    return { region: [r[0], r[1], r[0] + r[2], r[1] + r[3]], text: (i + 1) };
                });
                DrawFloaty.draw(previewList, 3000);
            });

            itemView.btn_copy.click(() => {
                setClip(JSON.stringify(data.data));
                toast("已复制");
            });

            itemView.btn_del.click(() => {
                confirm("删除 [" + name + "] ?").then(v => {
                    if (v) {
                        var newDb = Storage.getMP().get("grid_configs", {});
                        delete newDb[name];
                        Storage.getMP().put("grid_configs", newDb);
                        refreshList();
                    }
                });
            });

            uiWindow.list_grid_container.addView(itemView);
        });
    });
}

module.exports = GridTool;
