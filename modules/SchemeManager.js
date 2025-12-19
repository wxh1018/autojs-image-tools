var SchemeManager = {};
var Storage = require('./Storage.js');
var MultiPointTool = require('./MultiPointTool.js');

var uiWindow = null;
var storageMP = null;
var originalPos = { x: 50, y: 200 }; // Backup for restoring after manager closes

SchemeManager.init = function (panelWindow) {
    uiWindow = panelWindow;
    getMP(); // Ensure init
    // 绑定 UI 事件
    bindEvents();
};

function getMP() {
    if (!storageMP) storageMP = Storage.getMP();
    return storageMP;
}

function bindEvents() {
    if (!uiWindow) return;

    // 打开管理面板
    uiWindow.btn_mp_manage.click(() => {
        refreshList();
        ui.run(() => {
            // 备份当前位置
            originalPos.x = uiWindow.getX();
            originalPos.y = uiWindow.getY();

            uiWindow.main_layout.setVisibility(8);
            uiWindow.mgr_mp_layout.setVisibility(0);
            uiWindow.setSize(-1, -1);
            uiWindow.setPosition(0, 0);

            // 确保全屏覆盖（解决模态背景偏移问题）
            try {
                var window = typeof uiWindow.getWindow === 'function' ? uiWindow.getWindow() : uiWindow.getWindow;
                if (window) {
                    importClass(android.view.WindowManager);
                    var lp = window.getAttributes();
                    lp.flags |= WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
                    window.setAttributes(lp);
                }
            } catch (e) {
                console.error("Manager fullscreen flags error: " + e);
            }
        });
    });

    // 关闭管理面板
    uiWindow.btn_mgr_mp_close.click(() => closeManager());
    uiWindow.mgr_mp_mask.click(() => closeManager());

    // 导出全部
    uiWindow.btn_mp_export_all.click(() => {
        var db = getMP().get("heroes_mp", {});
        var json = JSON.stringify(db, null, 4);
        setClip(json);
        toast("全部配置已复制！");
        closeManager();
    });

    // 分类管理
    uiWindow.btn_mp_manage_cats.click(() => SchemeManager.manageCategories());
}

function closeManager() {
    ui.run(() => {
        uiWindow.mgr_mp_layout.setVisibility(8);
        uiWindow.main_layout.setVisibility(0);
        uiWindow.setSize(-2, -2);
        // 还原位置
        uiWindow.setPosition(originalPos.x, originalPos.y);

        // 还原窗口标志（移除全屏标志，否则拖动会有问题）
        try {
            var window = typeof uiWindow.getWindow === 'function' ? uiWindow.getWindow() : uiWindow.getWindow;
            if (window) {
                var lp = window.getAttributes();
                importClass(android.view.WindowManager);
                lp.flags &= ~(WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
                window.setAttributes(lp);
            }
        } catch (e) { }
    });
}

function refreshList() {
    ui.run(() => {
        uiWindow.list_mp_container.removeAllViews();
        var db = getMP().get("heroes_mp", {});
        var keys = Object.keys(db);

        if (keys.length === 0) {
            uiWindow.list_mp_container.addView(ui.inflate(<text text="暂无方案" textColor="#666666" gravity="center" padding="20" />, uiWindow.list_mp_container));
            return;
        }

        // 分组逻辑
        var groups = {};
        for (var i = 0; i < keys.length; i++) {
            var name = keys[i];
            var data = db[name];
            var gName = data.group || "未分类";
            if (!groups[gName]) groups[gName] = [];
            groups[gName].push({ name: name, data: data });
        }
        var gKeys = Object.keys(groups).sort();

        // 渲染
        for (var i = 0; i < gKeys.length; i++) {
            var gName = gKeys[i];
            var items = groups[gName];

            // Header
            var header = ui.inflate(
                <vertical w="*" margin="0 5 0 0">
                    <text id="txt_group" text="" textSize="12sp" textColor="#00E676" bg="#33000000" padding="5 2" textStyle="bold" />
                    <frame h="1px" bg="#00E676" w="*" />
                </vertical>, uiWindow.list_mp_container);
            header.txt_group.setText("📂 " + gName + " (" + items.length + ")");
            uiWindow.list_mp_container.addView(header);

            // Items
            for (var j = 0; j < items.length; j++) {
                var it = items[j];
                renderItem(it.name, it.data);
            }
        }
    });
}

function renderItem(name, data) {
    var ptCount = (data.offsets ? data.offsets.length : 0) + 1;
    var itemView = ui.inflate(
        <horizontal w="*" bg="#11FFFFFF" margin="0 1" padding="10 5" gravity="center_vertical">
            <text text="  " textSize="14sp" />
            <text id="txt_name" text="" w="0" layout_weight="1" textColor="#FFFFFF" textSize="14sp" />
            <text id="txt_info" text="" w="auto" textColor="#AAAAAA" textSize="10sp" margin="5 0" />

            <frame id="btn_set_cat" w="30dp" h="30dp" bg="#33FFD700" margin="5 0" clickable="true">
                <text text="📂" gravity="center" textSize="12sp" />
            </frame>
            <frame id="btn_mirror" w="30dp" h="30dp" bg="#33008888" margin="5 0" clickable="true">
                <text text="↔️" gravity="center" textSize="12sp" />
            </frame>
            <frame id="btn_export_one" w="30dp" h="30dp" bg="#330088FF" margin="5 0" clickable="true">
                <text text="📋" gravity="center" textSize="12sp" />
            </frame>
            <frame id="btn_del" w="30dp" h="30dp" bg="#33FF0000" margin="5 0" clickable="true">
                <text text="🗑️" gravity="center" textSize="12sp" />
            </frame>
        </horizontal>, uiWindow.list_mp_container);

    itemView.txt_name.setText(name);
    itemView.txt_info.setText(ptCount + "点");

    // Events
    itemView.btn_del.click(() => {
        confirm("删 [" + name + "] ?").then(v => {
            if (v) {
                var newDb = getMP().get("heroes_mp", {});
                delete newDb[name];
                getMP().put("heroes_mp", newDb);
                refreshList();
            }
        });
    });

    itemView.btn_export_one.click(() => {
        var exportObj = {}; exportObj[name] = data;
        setClip(JSON.stringify(exportObj, null, 4));
        toast("已复制");
    });

    // 移动分类
    itemView.btn_set_cat.click(() => {
        var cats = getMP().get("categories", ["默认"]);
        dialogs.select("移动 [" + name + "] 到分类:", cats, function (i) {
            if (i >= 0) {
                var newCat = cats[i];
                var db = getMP().get("heroes_mp", {});
                if (db[name]) {
                    db[name].group = newCat;
                    getMP().put("heroes_mp", db);
                    refreshList();
                    toast("移动成功");
                }
            }
        });
    });

    // 镜像
    itemView.btn_mirror.click(() => {
        confirm("创建镜像 (水平翻转)?").then(v => {
            if (v) {
                var mConfig = MultiPointTool.mirrorHorizontal(data);
                var newName = name + "_Mirror";
                var db = getMP().get("heroes_mp", {});
                if (db[newName]) { toast("已存在: " + newName); return; }

                db[newName] = mConfig;
                getMP().put("heroes_mp", db);
                refreshList();
                toast("已创建镜像");
            }
        });
    });

    uiWindow.list_mp_container.addView(itemView);
}

// 供外部调用的保存逻辑
SchemeManager.showSaveDialog = function (config, onSaveSuccess) {
    ui.run(() => {
        var cats = getMP().get("categories", ["默认", "我的英雄"]);
        var lastGroup = getMP().get("last_group", "默认");
        var defaultIdx = cats.indexOf(lastGroup);
        if (defaultIdx < 0) defaultIdx = 0;

        var diag = dialogs.build({
            title: "保存方案",
            titleColor: "#000000",
            customView: (
                <vertical padding="16">
                    <text text="选择分类:" textColor="#666666" textSize="14sp" />
                    <horizontal>
                        <spinner id="sp_category" layout_weight="1" />
                        <button id="btn_add_cat" text="管理" w="auto" style="Widget.AppCompat.Button.Borderless.Colored" padding="0" />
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

            if (!name) { toast("名称为空"); return; }

            // 存
            config.group = group;
            var db = getMP().get("heroes_mp", {});
            db[name] = config;
            getMP().put("heroes_mp", db);
            getMP().put("last_group", group);

            toast("保存成功");
            if (onSaveSuccess) onSaveSuccess();

        }).show();

        // init spinner
        var adapter = new android.widget.ArrayAdapter(context, android.R.layout.simple_spinner_item, cats);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        diag.customView.sp_category.setAdapter(adapter);
        diag.customView.sp_category.setSelection(defaultIdx);

        diag.customView.btn_add_cat.click(() => {
            diag.dismiss();
            SchemeManager.manageCategories(config, onSaveSuccess);
        });
    });
};

SchemeManager.manageCategories = function (pendingConfig, onSaveSuccess) {
    var cats = getMP().get("categories", ["默认", "我的英雄"]);
    dialogs.build({
        title: "分类管理",
        items: cats,
        positive: "新增",
        negative: "返回",
        neutral: "删除"
    }).on("positive", () => {
        dialogs.rawInput("新分类名", "", (name) => {
            if (name) {
                cats.push(name);
                getMP().put("categories", cats);
                SchemeManager.manageCategories(pendingConfig, onSaveSuccess);
            } else {
                SchemeManager.manageCategories(pendingConfig, onSaveSuccess);
            }
        });
    }).on("neutral", () => {
        dialogs.select("删除哪一个?", cats, (i) => {
            if (i >= 0) {
                cats.splice(i, 1);
                getMP().put("categories", cats);
                SchemeManager.manageCategories(pendingConfig, onSaveSuccess);
            }
        });
    }).on("negative", () => {
        if (pendingConfig) SchemeManager.showSaveDialog(pendingConfig, onSaveSuccess);
    }).show();
};

module.exports = SchemeManager;
