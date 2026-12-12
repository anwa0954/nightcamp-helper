// ==UserScript==
// @name         Night Camp Smart Assistant
// @namespace    http://tampermonkey.net/
// @version      1.0.2
// @description  ผู้ช่วยฟาร์มต่อเนื่อง Night Camp + แจ้งเตือน Telegram
// @author       anwat0954
// @match        *://*.nightcamp.app/*
// @match        *://nightcamp.app/*
// @updateURL    https://raw.githubusercontent.com/anwat0954/nightcamp-helper/main/nightcamp-helper.user.js
// @downloadURL  https://raw.githubusercontent.com/anwat0954/nightcamp-helper/main/nightcamp-helper.user.js
// @grant        GM_xmlhttpRequest
// @connect      api.telegram.org
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    // ================= ค่าเริ่มต้น & การตั้งค่า =================
    const STATE = {
        enabled: false,
        targetMap: localStorage.getItem('nc_bot_map') || '',
        maxPlayers: parseInt(localStorage.getItem('nc_bot_maxp') || '3', 10),
        tgToken: localStorage.getItem('nc_tg_token') || '',
        tgChatId: localStorage.getItem('nc_tg_chatid') || '',
        lastHopTime: 0,
        busy: false,
        statusText: 'รอกดเริ่มทำงาน'
    };

    // ================= สร้างหน้าต่างควบคุม (Floating UI) =================
    function ensureUI() {
        if (document.getElementById('nc-helper-ui')) return;
        if (!document.body) return;

        const ui = document.createElement('div');
        ui.id = 'nc-helper-ui';
        ui.style.cssText = `
            position: fixed; bottom: 135px; left: 14px; z-index: 2147483647;
            background: rgba(18, 22, 28, 0.94); color: #f0f4f8;
            border: 1px solid #4a5568; border-radius: 10px;
            padding: 12px 14px; font-family: sans-serif; font-size: 13px;
            width: 265px; box-shadow: 0 4px 15px rgba(0,0,0,0.65);
            user-select: none; pointer-events: auto;
        `;
        ui.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid #2c3545; padding-bottom:6px;">
                <strong style="color:#63b3ed;">⛺ Night Camp Helper v1.0.2</strong>
                <span id="nch-ch" style="font-size:11px; background:#2d3748; padding:2px 6px; border-radius:4px;">CH: -</span>
            </div>
            <div style="margin-bottom:8px; line-height:1.5;">
                <div>📍 แมพฟาร์ม: <b id="nch-map" style="color:#fbd38d;">${STATE.targetMap || 'ยังไม่บันทึก'}</b></div>
                <div>👥 คนในแมพ: <b id="nch-players">0</b> คน</div>
                <div style="font-size:12px; color:#a0aec0; margin-top:2px;">สถานะ: <span id="nch-status">${STATE.statusText}</span></div>
            </div>
            <div style="display:flex; gap:5px; margin-bottom:8px;">
                <button id="nch-setmap" style="flex:1; padding:4px; background:#3182ce; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:12px;">📌 จำแมพนี้</button>
                <select id="nch-maxp" style="padding:4px; background:#2d3748; color:#fff; border:1px solid #4a5568; border-radius:4px; font-size:12px;">
                    <option value="2" ${STATE.maxPlayers === 2 ? 'selected' : ''}>หนีเมื่อ > 2 คน</option>
                    <option value="3" ${STATE.maxPlayers === 3 ? 'selected' : ''}>หนีเมื่อ > 3 คน</option>
                    <option value="4" ${STATE.maxPlayers === 4 ? 'selected' : ''}>หนีเมื่อ > 4 คน</option>
                    <option value="99" ${STATE.maxPlayers === 99 ? 'selected' : ''}>ไม่ย้าย CH</option>
                </select>
            </div>
            <details style="margin-bottom:8px; background:#1a202c; padding:6px; border-radius:5px; border:1px solid #2d3748;">
                <summary style="cursor:pointer; font-size:12px; color:#90cdf4;">🔔 ตั้งค่าแจ้งเตือน Telegram</summary>
                <div style="margin-top:6px; display:flex; flex-direction:column; gap:5px;">
                    <input id="nch-tg-token" type="password" placeholder="ใส่ Bot Token" value="${STATE.tgToken}" style="padding:4px; background:#2d3748; color:#fff; border:1px solid #4a5568; border-radius:4px; font-size:12px;">
                    <input id="nch-tg-chat" type="text" placeholder="ใส่ Chat ID" value="${STATE.tgChatId}" style="padding:4px; background:#2d3748; color:#fff; border:1px solid #4a5568; border-radius:4px; font-size:12px;">
                    <button id="nch-tg-save" style="padding:4px; background:#319795; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:12px;">💾 บันทึก & ทดสอบส่งข้อความ</button>
                </div>
            </details>
            <button id="nch-toggle" style="width:100%; padding:7px; font-weight:bold; background:${STATE.enabled ? '#e53e3e' : '#38a169'}; color:#fff; border:none; border-radius:5px; cursor:pointer;">
                ${STATE.enabled ? '⏹ หยุดระบบผู้ช่วย' : '▶ เริ่มระบบผู้ช่วย'}
            </button>
        `;
        document.body.appendChild(ui);
        bindUIEvents();
    }

    function bindUIEvents() {
        const setMapBtn = document.getElementById('nch-setmap');
        if (setMapBtn) {
            setMapBtn.addEventListener('click', () => {
                const data = getGameData();
                if (data.mapId) {
                    STATE.targetMap = data.mapId;
                    localStorage.setItem('nc_bot_map', data.mapId);
                    const mapEl = document.getElementById('nch-map');
                    if (mapEl) mapEl.textContent = data.mapId;
                    setStatus(`📌 บันทึกแมพ ${data.mapId} แล้ว`);
                }
            });
        }

        const maxpSel = document.getElementById('nch-maxp');
        if (maxpSel) {
            maxpSel.addEventListener('change', (e) => {
                STATE.maxPlayers = parseInt(e.target.value, 10);
                localStorage.setItem('nc_bot_maxp', STATE.maxPlayers);
            });
        }

        const tgSaveBtn = document.getElementById('nch-tg-save');
        if (tgSaveBtn) {
            tgSaveBtn.addEventListener('click', () => {
                STATE.tgToken = document.getElementById('nch-tg-token').value.trim();
                STATE.tgChatId = document.getElementById('nch-tg-chat').value.trim();
                localStorage.setItem('nc_tg_token', STATE.tgToken);
                localStorage.setItem('nc_tg_chatid', STATE.tgChatId);
                sendTelegram('✅ เชื่อมต่อระบบแจ้งเตือน Night Camp Helper สำเร็จ!');
                setStatus('💾 บันทึก Telegram และส่งทดสอบแล้ว');
            });
        }

        const toggleBtn = document.getElementById('nch-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', (e) => {
                STATE.enabled = !STATE.enabled;
                if (STATE.enabled) {
                    if (!STATE.targetMap) {
                        const data = getGameData();
                        if (data.mapId && data.mapId !== 'camp') {
                            STATE.targetMap = data.mapId;
                            localStorage.setItem('nc_bot_map', data.mapId);
                            const mapEl = document.getElementById('nch-map');
                            if (mapEl) mapEl.textContent = data.mapId;
                        }
                    }
                    e.target.textContent = '⏹ หยุดระบบผู้ช่วย';
                    e.target.style.background = '#e53e3e';
                    setStatus('เริ่มทำงาน...');
                } else {
                    e.target.textContent = '▶ เริ่มระบบผู้ช่วย';
                    e.target.style.background = '#38a169';
                    setStatus('หยุดทำงานชั่วคราว');
                }
            });
        }
    }

    // ================= ฟังก์ชันส่งแจ้งเตือน Telegram =================
    function sendTelegram(msg) {
        if (!STATE.tgToken || !STATE.tgChatId) return;
        const url = `https://api.telegram.org/bot${STATE.tgToken}/sendMessage`;
        if (typeof GM_xmlhttpRequest === 'function') {
            GM_xmlhttpRequest({
                method: 'POST',
                url: url,
                headers: { 'Content-Type': 'application/json' },
                data: JSON.stringify({ chat_id: STATE.tgChatId, text: `⛺ [Night Camp]\n${msg}` })
            });
        } else {
            fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chat_id: STATE.tgChatId, text: `⛺ [Night Camp]\n${msg}` })
            }).catch(() => {});
        }
    }

    // ================= ตัวช่วยจัดการคำสั่งเกม =================
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const setStatus = txt => {
        STATE.statusText = txt;
        const el = document.getElementById('nch-status');
        if (el) el.textContent = txt;
    };

    function playBeep() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(520, ctx.currentTime);
            osc.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.3);
        } catch (e) {}
    }

    function getGameData() {
        const A = window.__A || {};
        const NC = window.NC || {};
        const mapId = A['s.mapId'] || '';
        const chId = A['s.channelId'] || '-';
        const isDead = Boolean(A['p.dead'] || A['s.dead']);
        const coins = A['p.coins'] || A['s.coins'] || 0;
        const potRed = (A['p.potions'] || 0) + (A['p.potionsM'] || 0) + (A['p.potionsL'] || 0);
        const potBlue = (A['p.spPotions'] || 0) + (A['p.spPotionsM'] || 0) + (A['p.spPotionsL'] || 0);

        let playerCount = 1;
        try {
            if (NC.ONLINE && NC.ONLINE.players) {
                playerCount = Object.keys(NC.ONLINE.players).length || 1;
            } else if (NC.OnlineWorld && typeof NC.OnlineWorld.count === 'number') {
                playerCount = NC.OnlineWorld.count;
            }
        } catch (e) {}

        return { mapId, chId, isDead, coins, potRed, potBlue, playerCount };
    }

    function ensureAutoFarm() {
        const btn = document.getElementById('af-onoff');
        const afBox = document.getElementById('autofarm');
        if (btn && afBox && !afBox.classList.contains('on') && !btn.classList.contains('on')) {
            btn.click();
        }
    }

    // ================= ลำดับการทำงานอัตโนมัติ =================
    async function runRoutine() {
        ensureUI();
        const data = getGameData();

        const chEl = document.getElementById('nch-ch');
        const plEl = document.getElementById('nch-players');
        if (chEl) chEl.textContent = `CH: ${data.chId}`;
        if (plEl) plEl.textContent = data.playerCount;

        if (!STATE.enabled || STATE.busy) return;

        // 1. เช็กสถานะตัวละครตาย
        const fallWin = document.getElementById('p3fall');
        const goHomeBtn = document.getElementById('p3f-go');
        if (data.isDead || (fallWin && getComputedStyle(fallWin).display !== 'none')) {
            STATE.busy = true;
            setStatus('💀 ตัวละครตาย! กำลังส่งเสียงเตือนและกดเกิด...');
            playBeep();
            sendTelegram(`💀 ตัวละครตายที่แมพ ${data.mapId} (CH ${data.chId}) กำลังกดเกิดกลับค่าย...`);
            await sleep(1500);
            if (goHomeBtn) goHomeBtn.click();
            await sleep(3000);
            STATE.busy = false;
            return;
        }

        // 2. ถ้าอยู่ที่ค่าย (camp) -> ซ่อมของ + ซื้อยา + กลับแมพเดิม
        if (data.mapId === 'camp' && STATE.targetMap && STATE.targetMap !== 'camp') {
            STATE.busy = true;

            setStatus('🔨 กำลังซ่อมอุปกรณ์...');
            if (window.NC && window.NC.CraftGo && typeof window.NC.CraftGo.open === 'function') {
                window.NC.CraftGo.open('repair');
                await sleep(800);
                const repairAll = document.getElementById('cg-all');
                if (repairAll) repairAll.click();
                await sleep(800);
                const cgClose = document.getElementById('cg-close');
                if (cgClose) cgClose.click();
            }
            await sleep(600);

            if ((data.potRed < 20 || data.potBlue < 20) && data.coins > 500) {
                setStatus('🧪 กำลังเติมยาแดง/ยาฟ้า...');
                const coco = document.getElementById('qu-bcoco');
                if (coco) {
                    coco.style.display = 'block';
                    await sleep(500);
                    if (data.potRed < 20) {
                        const addRed = coco.querySelector('[data-cart="red"]');
                        if (addRed) { for(let i=0; i<5; i++) addRed.click(); }
                    }
                    if (data.potBlue < 20) {
                        const addBlue = coco.querySelector('[data-cart="blue"]');
                        if (addBlue) { for(let i=0; i<5; i++) addBlue.click(); }
                    }
                    await sleep(500);
                    const buyBtn = coco.querySelector('[data-cgo="1"]');
                    if (buyBtn && !buyBtn.disabled) buyBtn.click();
                    await sleep(600);
                }
            }

            setStatus(`🚀 กำลังวาร์ปกลับ ${STATE.targetMap}...`);
            if (window.NC && typeof window.NC.mapGo === 'function') {
                window.NC.mapGo(STATE.targetMap);
            } else {
                const pin = document.querySelector(`.mw-pin[data-map="${STATE.targetMap}"]`);
                if (pin) pin.click();
            }
            await sleep(3500);
            ensureAutoFarm();
            STATE.busy = false;
            return;
        }

        // 3. ถ้าอยู่แมพฟาร์ม -> เช็กจำนวนคนเพื่อย้าย CH
        if (data.mapId === STATE.targetMap && STATE.maxPlayers < 99) {
            const now = Date.now();
            const canHop = (now - STATE.lastHopTime) > 305000;

            if (data.playerCount > STATE.maxPlayers) {
                if (canHop) {
                    STATE.busy = true;
                    setStatus(`🏃 คนเกิน (${data.playerCount} คน) กำลังย้าย CH...`);
                    if (window.NC && window.NC.ChannelWin && typeof window.NC.ChannelWin.open === 'function') {
                        window.NC.ChannelWin.open();
                        await sleep(1000);
                        const chItems = Array.from(document.querySelectorAll('#chw-list button, #chw-list .chw-row'));
                        const targetCh = chItems.find(el => !el.classList.contains('on') && !el.classList.contains('cur'));
                        if (targetCh) {
                            targetCh.click();
                            STATE.lastHopTime = Date.now();
                            sendTelegram(`🏃 พบผู้เล่น ${data.playerCount} คนในแมพ ${data.mapId} สลับไปแชนแนลใหม่แล้ว`);
                        }
                        await sleep(1000);
                        const closeCh = document.getElementById('chw-x');
                        if (closeCh) closeCh.click();
                    }
                    await sleep(2500);
                    ensureAutoFarm();
                    STATE.busy = false;
                    return;
                } else {
                    const waitSec = Math.ceil((305000 - (now - STATE.lastHopTime)) / 1000);
                    setStatus(`⏳ คนเยอะ รอคูลดาวน์ย้าย CH (${waitSec} วิ)`);
                    return;
                }
            }
        }

        ensureAutoFarm();
        setStatus('✅ กำลังฟาร์มต่อเนื่อง...');
    }

    ensureUI();
    setInterval(runRoutine, 2000);
})();
