/* Shared CCTV sizing model for the CCTV planner and the storage calculator.
   Bitrates are typical main-stream values for continuous recording at
   15-20 fps; real cameras vary with brand, scene and settings, which the
   pages say. */
(function () {
    'use strict';
    // Mbps per camera
    const BITRATE = {
        h265: { 1: 1.0, 2: 2.0, 3: 2.5, 4: 3.0, 5: 4.0, 6: 4.5, 8: 6.0, 12: 8.0 },
        h264: { 1: 2.0, 2: 4.0, 3: 5.0, 4: 6.0, 5: 8.0, 6: 9.0, 8: 12.0, 12: 16.0 }
    };
    const SMART = 0.65;           // H.265+/H.264+ "smart" codecs save roughly a third
    const DISKS = [0.5, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20]; // TB, as sold
    const USABLE = 0.909 * 0.98;  // 1 TB sold = 0.909 TiB, minus file-system overhead

    const gbPerDay = mbps => mbps * 86400 / 8 / 1024;            // GB (binary) per day
    function bitrate(mp, codec) {
        const smart = codec === 'h265plus' || codec === 'h264plus';
        const base = codec.indexOf('h264') === 0 ? 'h264' : 'h265';
        const t = BITRATE[base];
        const k = Object.keys(t).map(Number).reduce((a, b) => Math.abs(b - mp) < Math.abs(a - mp) ? b : a);
        return t[k] * (smart ? SMART : 1);
    }
    /* cameras: [{mp, count}], hours: hours recorded per day as fraction (1, 0.5...) */
    function storage(cameras, codec, days, duty) {
        const mbps = cameras.reduce((s, c) => s + bitrate(c.mp, codec) * c.count, 0);
        const perDayGB = gbPerDay(mbps) * duty;
        const needGB = perDayGB * days;
        const needTB = needGB / 1024 / USABLE;                // as sold
        const disk = DISKS.find(d => d >= needTB) || null;
        return { mbps, perDayGB, needGB, needTB, disk };
    }
    const daysOn = (diskTB, perDayGB) => perDayGB > 0 ? (diskTB * USABLE * 1024) / perDayGB : 0;
    const channels = n => [4, 8, 16, 32, 64].find(c => c >= n) || 64;

    window.SICCTV = { bitrate, storage, daysOn, channels, DISKS, USABLE, gbPerDay };
})();
