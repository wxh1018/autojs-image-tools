/**
 * 网格自动化测试脚本
 * 流程：选择网格方案 -> 遍历格子 -> 每个格子执行全找色 -> 汇总结果并可视化
 */

// 1. 加载必要模块 (使用绝对路径增强稳定性)
var modulesDir = (function () {
    var path = files.join(files.cwd(), "modules");
    if (!files.exists(path)) path = files.join(files.cwd(), "../modules");
    return path;
})();

var Storage = require(files.join(modulesDir, "Storage.js"));
var MultiPointTool = require(files.join(modulesDir, "MultiPointTool.js"));
var DrawFloaty = require(files.join(modulesDir, "DrawFloaty.js"));

function run() {
    // 2. 获取存储的数据
    var gridDb = Storage.getMP().get("grid_configs", {});
    var gridNames = Object.keys(gridDb);

    if (gridNames.length === 0) {
        toastLog("❌ 尚未保存任何网格方案，请先在主界面 🔳 功能中创建并保存。");
        return;
    }

    // 3. 选择网格方案
    dialogs.select("选择测试网格方案", gridNames, function (idx) {
        if (idx < 0) return;
        var gridName = gridNames[idx];
        var gridConfig = gridDb[gridName];
        var cells = gridConfig.data; // [[x,y,w,h], ...]
        log('cells', cells)
        // 4. 获取所有找色方案
        var mpDb = Storage.getMP().get("heroes_mp", {});
        var mpKeys = Object.keys(mpDb);
        if (mpKeys.length === 0) {
            toastLog("❌ 尚未保存任何多点找色方案。");
            return;
        }

        // 5. 执行测试
        threads.start(function () {
            if (!requestScreenCapture()) { toastLog("截图权限获取失败"); return; }
            sleep(1000);
            toastLog("🚀 开始执行：网格 [" + gridName + "] 全覆盖扫描...");


            var img = captureScreen();
            if (!img) { toastLog("截图失败"); return; }

            var startTime = Date.now();
            var totalFound = 0;
            var visualList = [];
            var logDetails = [];

            // 遍历每个格子
            for (var i = 0; i < cells.length; i++) {
                var cell = cells[i]; // [x, y, w, h]
                var cellRegion = [cell[0], cell[1], cell[2], cell[3]];

                // 在当前格子内遍历所有找色特征
                for (var j = 0; j < mpKeys.length; j++) {
                    var schemeName = mpKeys[j];
                    var config = mpDb[schemeName];

                    // 使用 MultiPointTool 在指定区域(cell)找色
                    var p = MultiPointTool.find(img, config, {
                        region: cellRegion,
                        threshold: 30
                    });

                    if (p) {
                        totalFound++;
                        visualList.push({ coord: [p.x, p.y], text: schemeName });
                        logDetails.push("格子[" + (i + 1) + "] 发现: " + schemeName + " (" + p.x + "," + p.y + ")");
                        // *** 关键改进：找到本想目标后，按需求跳过后续找色，直接测下一个格子 ***
                        break;
                    }
                }
            }

            var duration = Date.now() - startTime;

            // 6. 结果汇总
            toastLog("✅ 扫描完成！");
            log("-------------------------");
            log("总格数: " + cells.length);
            log("总耗时: " + duration + "ms");
            log("平均每格: " + (duration / cells.length).toFixed(2) + "ms");
            log("总计发现: " + totalFound + " 处");
            if (logDetails.length > 0) log(logDetails.join("\n"));
            log("-------------------------");

            // 7. 可视化标记
            if (visualList.length > 0) {
                DrawFloaty.draw(visualList, 3000);
            } else {
                toastLog("未在该网格区域内发现匹配目标");
            }

            img.recycle();
        });
    });
}

run();
