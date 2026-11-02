// ==UserScript==
// @name         Steam 显示好评率 (搜索页+标签页+商品页, 浅色渐变+高分特效)
// @namespace    http://tampermonkey.net/
// @version      1.7
// @description  在 Steam 搜索页、标签/分类页、商品页的评价旁显示具体好评百分比，使用浅绿-浅黄-浅红高亮渐变色；≥90% 动态渐变绿+绿框，≥95% 更亮的动态渐变绿+快速流动彩虹外框。
// @author       Gemini
// @match        https://store.steampowered.com/search*
// @match        https://store.steampowered.com/app/*
// @match        https://store.steampowered.com/tags/*
// @match        https://store.steampowered.com/category/*
// @grant        none
// @homepageURL  https://github.com/lenppqq/steam-review-pct
// @updateURL    https://raw.githubusercontent.com/lenppqq/steam-review-pct/main/steam-review-pct.user.js
// @downloadURL  https://raw.githubusercontent.com/lenppqq/steam-review-pct/main/steam-review-pct.user.js
// ==/UserScript==

(function() {
    'use strict';

    // 搜索页父级宽度：加了边框后数字会变宽，60px 放 "100%" + 图标会挤，这里略微放宽
    const PARENT_WIDTH = '70px';

    // 特效阈值
    const TIER1 = 90; // 动态渐变绿 + 绿色外框
    const TIER2 = 95; // 更明显的动态渐变绿 + 彩虹外框

    /**
     * 注入特效所需的 CSS（动画只能用样式表写，不能用内联 style）
     */
    function injectStyles() {
        if (document.getElementById('pct-fx-style')) return;
        const style = document.createElement('style');
        style.id = 'pct-fx-style';
        style.textContent = `
            /* 文字渐变流动：背景宽 200%，位移 200% 正好一个周期，可无缝循环 */
            @keyframes pctShift {
                from { background-position: 0% 50%; }
                to   { background-position: 200% 50%; }
            }
            /* 彩虹外框流动：渐变首尾同色，平铺 200px，位移 200px 无缝循环 */
            @keyframes pctRainbow {
                from { background-position: 0 0; }
                to   { background-position: 200px 0; }
            }

            .pct-fx {
                position: relative;
                display: inline-block;
                line-height: 14px;
                border-radius: 3px;
                background-size: 200% 100%;
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                -webkit-text-fill-color: transparent;
            }

            /* ≥90%：动态渐变绿 + 绿框 */
            .pct-tier1 {
                padding: 0 3px;
                border: 1px solid rgba(100, 255, 100, 0.75);
                box-shadow: 0 0 3px rgba(100, 255, 100, 0.45);
                background-image: linear-gradient(90deg, #2ee860, #b8ffb8, #2ee860);
                animation: pctShift 3s linear infinite;
            }

            /* ≥95%：更亮、更快的渐变绿 + 彩虹外框 */
            .pct-tier2 {
                padding: 1px 4px;
                background-image: linear-gradient(90deg, #00ff6a, #f0fff0, #7dff2a, #00ff6a);
                animation: pctShift 1.5s linear infinite;
            }
            /* 彩虹外框：用 mask 挖空中间，只留边框，内部保持透明 */
            .pct-tier2::before {
                content: '';
                position: absolute;
                inset: 0;
                padding: 1.5px;
                border-radius: inherit;
                pointer-events: none;
                background: linear-gradient(90deg,
                    #ff004c, #ff8a00, #ffe600, #2bff00, #00e5ff, #2f6bff, #c400ff, #ff004c);
                background-size: 200px 100%;
                animation: pctRainbow 0.6s linear infinite;
                -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
                -webkit-mask-composite: xor;
                mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    /**
     * 根据百分比计算渐变颜色 (浅红 -> 浅黄 -> 浅绿)
     * 这些颜色在 Steam 的深色背景下会更醒目
     * @param {number} pctVal - 百分比数值 (0-100)
     * @returns {string} rgb颜色字符串
     */
    function getGradientColor(pctVal) {
        pctVal = Math.max(0, Math.min(100, pctVal));

        // --- 颜色配置区域 (已改为浅色/高亮系) ---

        // 100%: 浅绿色 (类似荧光绿，表示极好)
        const cHigh = { r: 100, g: 255, b: 100 };

        // 50%: 浅黄色 (类似柠檬黄，表示中等)
        const cMid = { r: 255, g: 255, b: 80 };

        // 0%: 浅红色 (类似亮红/粉红，表示差评)
        const cLow = { r: 255, g: 80, b: 80 };

        let r, g, b, ratio;

        if (pctVal >= 50) {
            // 50% - 100% 区间：浅黄 -> 浅绿
            ratio = (pctVal - 50) / 50;
            r = cMid.r + (cHigh.r - cMid.r) * ratio;
            g = cMid.g + (cHigh.g - cMid.g) * ratio;
            b = cMid.b + (cHigh.b - cMid.b) * ratio;
        } else {
            // 0% - 50% 区间：浅红 -> 浅黄
            ratio = pctVal / 50;
            r = cLow.r + (cMid.r - cLow.r) * ratio;
            g = cLow.g + (cMid.g - cLow.g) * ratio;
            b = cLow.b + (cMid.b - cLow.b) * ratio;
        }

        return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    }

    /**
     * 生成带颜色/特效的百分比标签
     * @param {number} percentVal - 百分比数值 (0-100)
     * @param {string} marginRight - 与右侧评价文字的间距
     */
    function createPctSpan(percentVal, marginRight) {
        const pctSpan = document.createElement('span');
        pctSpan.className = 'pct-badge';
        pctSpan.innerText = percentVal + '%';

        pctSpan.style.fontSize = '12px';
        pctSpan.style.fontWeight = 'bold';
        pctSpan.style.marginRight = marginRight;
        pctSpan.style.whiteSpace = 'nowrap';
        pctSpan.style.flexShrink = '0';

        if (percentVal >= TIER2) {
            pctSpan.classList.add('pct-fx', 'pct-tier2');
        } else if (percentVal >= TIER1) {
            pctSpan.classList.add('pct-fx', 'pct-tier1');
        } else {
            // 设置颜色
            pctSpan.style.color = getGradientColor(percentVal);
            // 增加一点文字阴影，让浅色文字在深色背景上更有质感（渐变文字不用，会发灰）
            pctSpan.style.textShadow = '1px 1px 2px rgba(0,0,0,0.5)';
        }
        return pctSpan;
    }

    // ---------- 搜索页：评价图标的 tooltip 里自带百分比 ----------
    function handleSearchPage() {
        const reviews = document.querySelectorAll('.search_review_summary:not([data-pct-shown])');

        reviews.forEach(el => {
            el.setAttribute('data-pct-shown', 'true');

            const tooltipText = el.getAttribute('data-tooltip-html');
            if (!tooltipText) return;

            const match = tooltipText.match(/(\d{1,3})%/);
            if (!match) return;

            const pctSpan = createPctSpan(parseInt(match[1], 10), '4px');

            const parent = el.parentElement;
            if (parent) {
                parent.style.display = 'flex';
                parent.style.alignItems = 'center';
                parent.style.width = PARENT_WIDTH;
                el.style.flexShrink = '0';

                parent.insertBefore(pctSpan, el);
            }
        });
    }

    // ---------- 商品页：「最近评测」「全部评测」行的 tooltip 里自带百分比 ----------
    function handleAppPage() {
        const rows = document.querySelectorAll('.user_reviews_summary_row[data-tooltip-html]:not([data-pct-shown])');

        rows.forEach(row => {
            row.setAttribute('data-pct-shown', 'true');

            const match = row.getAttribute('data-tooltip-html').match(/(\d{1,3})%/);
            const summary = row.querySelector('.game_review_summary');
            if (!match || !summary) return;

            summary.parentElement.insertBefore(createPctSpan(parseInt(match[1], 10), '6px'), summary);
        });
    }

    // ---------- 标签/分类页（React 渲染）：页面上只有「特别好评」文字，没有百分比，需要查接口 ----------
    const reviewCache = new Map();   // appid -> reviews 对象（没有数据时为 null）
    const pendingIds = new Set();
    let fetchTimer = null;

    function getStoreContext() {
        try {
            const cfg = JSON.parse(document.getElementById('application_config').dataset.config);
            return { language: cfg.LANGUAGE || 'english', country_code: cfg.COUNTRY || 'US' };
        } catch (e) {
            return { language: 'english', country_code: 'US' };
        }
    }

    // 合并请求：短时间内出现的游戏攒起来一起查，每次最多 50 个
    function queueFetch(appid) {
        if (reviewCache.has(appid) || pendingIds.has(appid)) return;
        pendingIds.add(appid);
        clearTimeout(fetchTimer);
        fetchTimer = setTimeout(flushFetch, 200);
    }

    async function flushFetch() {
        const ids = [...pendingIds];
        pendingIds.clear();

        for (let i = 0; i < ids.length; i += 50) {
            const batch = ids.slice(i, i + 50);
            const input = {
                ids: batch.map(appid => ({ appid })),
                context: getStoreContext(),
                data_request: { include_reviews: true }
            };
            try {
                const resp = await fetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=' +
                    encodeURIComponent(JSON.stringify(input)));
                const json = await resp.json();
                const items = (json.response && json.response.store_items) || [];
                items.forEach(item => reviewCache.set(item.appid, item.reviews || null));
            } catch (e) {
                console.warn('[好评率] 获取评测数据失败', e);
            }
            // 接口没返回的也记一下，免得反复请求
            batch.forEach(id => { if (!reviewCache.has(id)) reviewCache.set(id, null); });
        }
        handleHubPage();
    }

    function handleHubPage() {
        document.querySelectorAll('a.ReviewScore').forEach(a => {
            const m = a.href.match(/\/app\/(\d+)/);
            const inner = a.firstElementChild;
            if (!m || !inner) return;
            const appid = parseInt(m[1], 10);

            // React 可能复用元素换成别的游戏，所以按 appid 判断是否已处理
            const existing = inner.querySelector(':scope > .pct-badge');
            if (existing && existing.dataset.appid === String(appid)) return;
            if (existing) existing.remove();

            if (!reviewCache.has(appid)) {
                queueFetch(appid);
                return;
            }
            const reviews = reviewCache.get(appid);
            if (!reviews) return;

            // 卡片可能显示「全部语言」或「简体中文」评测，按页面上的评测数量挑对应的那组数据
            // 例如 "(1,215 篇简体中文评测)" / "(747 User Reviews)"
            const countMatch = a.textContent.match(/\(\s*(\d[\d,.\s]*)/);
            const shownCount = countMatch ? parseInt(countMatch[1].replace(/\D/g, ''), 10) : NaN;
            const candidates = [reviews.summary_language_specific, reviews.summary_filtered].filter(Boolean);
            const summary = candidates.find(s => s.review_count === shownCount) || reviews.summary_filtered || candidates[0];
            if (!summary || summary.percent_positive == null || !summary.review_count) return;

            const pctSpan = createPctSpan(summary.percent_positive, '6px');
            pctSpan.dataset.appid = String(appid);
            pctSpan.style.alignSelf = 'center';
            inner.insertBefore(pctSpan, inner.firstChild);
        });
    }

    function run() {
        handleSearchPage();
        handleAppPage();
        handleHubPage();
    }

    injectStyles();
    run();

    // 防抖，避免 React 页面频繁变动时重复跑
    let runTimer = null;
    const observer = new MutationObserver(() => {
        clearTimeout(runTimer);
        runTimer = setTimeout(run, 100);
    });

    const targetNode = document.getElementById('search_results') || document.body;
    observer.observe(targetNode, { childList: true, subtree: true });

})();
