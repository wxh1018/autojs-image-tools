var MultiPointTool = {};

/**
 * 包装 images.findMultiColors
 * @param {Image} img 截图
 * @param {Object} config 方案配置 {firstColor, offsets, threshold}
 * @param {Object} options 选项 {region: [x,y,w,h], threshold: number}
 * @returns {Point|null} 找到的坐标或 null
 */
MultiPointTool.find = function (img, config, options) {
    if (!img || !config) return null;
    options = options || {};
    var threshold = options.threshold || config.threshold || 4;
    var region = options.region || null;

    var findOpts = {
        threshold: threshold
    };
    if (region) findOpts.region = region;

    return images.findMultiColors(img, config.firstColor, config.offsets, findOpts);
};

/**
 * 水平镜像配置 (X 轴翻转)
 * @param {Object} config 原始配置
 * @returns {Object} 镜像后的新配置
 */
MultiPointTool.mirrorHorizontal = function (config) {
    if (!config) return null;

    var newOffsets = [];
    // 遍历所有特征点，将 x 坐标取反
    // 注意：firstColor 是基准点(0,0)，不需要动，只需动 offsets
    for (var i = 0; i < config.offsets.length; i++) {
        var pt = config.offsets[i];
        // pt 结构: [x, y, colorStr]
        // 镜像: x -> -x
        newOffsets.push([-pt[0], pt[1], pt[2]]);
    }

    return {
        firstColor: config.firstColor,
        offsets: newOffsets,
        threshold: config.threshold,
        group: config.group ? (config.group + " (镜像)") : "镜像",
    };
};

module.exports = MultiPointTool;
