var Utils = {};

importClass(android.graphics.Color);
importClass(android.graphics.drawable.GradientDrawable);

Utils.dp2px = function (dp) {
    var scale = context.getResources().getDisplayMetrics().density;
    return Math.floor(dp * scale + 0.5);
};

Utils.getBg = function (color, radius) {
    var drawable = new GradientDrawable();
    drawable.setColor(colors.parseColor(color));
    drawable.setCornerRadius(Utils.dp2px(radius));
    return drawable;
};

Utils.spacing = function (event) {
    var x = event.getX(0) - event.getX(1);
    var y = event.getY(0) - event.getY(1);
    return Math.sqrt(x * x + y * y);
};

Utils.midPoint = function (point, event) {
    var x = event.getX(0) + event.getX(1);
    var y = event.getY(0) + event.getY(1);
    point.x = x / 2;
    point.y = y / 2;
};

module.exports = Utils;
