/**
 * ============================================================================
 * main.js — Khởi Tạo & Kết Nối Toàn Bộ Trò Chơi ECLIPSE – THE ENDLESS NIGHT
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    document.addEventListener('DOMContentLoaded', () => {
        const canvas = document.getElementById('game-canvas');
        const saveManager = new Eclipse.SaveManager();
        const audioManager = new Eclipse.AudioManager();
        const spriteCache = new Eclipse.SpriteCache();
        spriteCache.init();

        const uiManager = new Eclipse.UIManager(saveManager, spriteCache);
        const engine = new Eclipse.GameEngine(canvas, uiManager, saveManager, audioManager, spriteCache);

        uiManager.bindEngine(engine);
        engine.online = new Eclipse.OnlineUI(engine, uiManager);
        engine.startLoop();

        // Gắn tham chiếu để tiện kiểm thử E2E & Debug
        Eclipse.instance = engine;
    });
})(typeof window !== 'undefined' ? window : global);
