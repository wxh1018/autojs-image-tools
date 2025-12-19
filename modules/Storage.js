var Storage = {};

Storage.HSV_DB_NAME = "Hero_HSV_DB_V10";
Storage.MP_DB_NAME = "Hero_MP_DB_V1";
Storage.PREFS_DB_NAME = "Hero_Prefs";

Storage.getHSV = function () {
    return storages.create(Storage.HSV_DB_NAME);
};

Storage.getMP = function () {
    return storages.create(Storage.MP_DB_NAME);
};

Storage.getPrefs = function () {
    return storages.create(Storage.PREFS_DB_NAME);
};

module.exports = Storage;
