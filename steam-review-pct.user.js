// ==UserScript==
// @name         Steam 显示好评率 (搜索页+标签页+商品页, 浅色渐变+高分特效)
// @namespace    http://tampermonkey.net/
// @version      1.9.1
// @description  显示 Steam 好评率。彩色波纹从百分比向外扩散，只在信息区文字下方显示，保留封面原色。90% 起为青绿色，95% 起为彩虹色。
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

    // 搜索页为带边框的 100% 和评价图标留出空间
    const PARENT_WIDTH = '70px';

    // 在信息区内绘制，封面是它的兄弟元素。卡片用评测链接定位信息区，避开 Steam 的动态类名。
    const INFO_SELECTOR = [
        '.search_result_row .responsive_search_name_combined',
        '.user_reviews_summary_row',
        ':is(.LibraryAssetExpandedDisplay, .StoreSaleWidgetOuterContainer) div:has(> div > a.ReviewScore)'
    ].join(', ');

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
        const panel = `:is(${INFO_SELECTOR})`;
        style.textContent = `
            /* 文字渐变流动：背景宽 200%，位移 200% 正好一个周期，可无缝循环 */
            @keyframes pctShift {
                from { background-position: 0% 50%; }
                to   { background-position: 200% 50%; }
            }
            /* 数字彩虹外框每次平移一个周期 */
            @keyframes pctRainbow {
                from { background-position: 0 0; }
                to   { background-position: 200px 0; }
            }

            .pct-fx {
                position: relative;
                z-index: 2;
                text-shadow: none;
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

            /* 窄屏搜索结果的评测列默认只有 24px，给百分比和平台图标留出间距 */
            @media (max-width: 750px) {
                html.responsive .responsive_search_name_combined:has(.pct-badge) {
                    grid-template-columns: ${PARENT_WIDTH} auto auto auto;
                }
            }
            @media (max-width: 360px) {
                html.responsive .search_result_row:has(.pct-badge) .search_capsule img {
                    min-height: 0;
                    height: 10vw;
                }
            }
            /* Steam 窄屏卡片会隐藏评测栏，在平台图标行右侧保留百分比 */
            @media (max-width: 620px) {
                .StoreSaleWidgetOuterContainer div:has(> a.ReviewScore .pct-badge) {
                    display: block !important;
                    position: absolute;
                    z-index: 2;
                    grid-area: platform;
                    place-self: center end;
                }
                .StoreSaleWidgetOuterContainer a.ReviewScore .pct-badge ~ * {
                    display: none !important;
                }
            }

            /* 每个周期向外平移一组色带，首尾同色，衔接时不闪烁 */
            @property --pct-wave {
                syntax: '<percentage>';
                inherits: false;
                initial-value: 0%;
            }
            @keyframes pctRadiate {
                from { --pct-wave: 0%; }
                to   { --pct-wave: 100%; }
            }

            /* 负层级在面板背景之上、所有文字和图片之下。渐变随距离衰减。 */
            ${panel}:has(.pct-fx) {
                position: relative;
                isolation: isolate;
            }
            .responsive_search_name_combined { --pct-height: 135%; }
            .user_reviews_summary_row { --pct-height: 210%; }
            ${panel}:has(.pct-fx)::after {
                content: '';
                position: absolute;
                inset: 0;
                z-index: -1;
                pointer-events: none;
                border-radius: inherit;
                --pct-field: ellipse 90% var(--pct-height, 95%) at var(--pct-origin, 50% 50%);
                --pct-fade: radial-gradient(var(--pct-field), #0009, #000 16%, #000d 54%, transparent 100%);
                -webkit-mask-image: var(--pct-fade);
                mask-image: var(--pct-fade);
                background: repeating-radial-gradient(var(--pct-field),
                    #00f97669 var(--pct-wave),
                    #00f4c45e calc(var(--pct-wave) + 9%),
                    #00cfff60 calc(var(--pct-wave) + 20%),
                    #007bff53 calc(var(--pct-wave) + 32%),
                    #0843a008 calc(var(--pct-wave) + 55%),
                    #00d08029 calc(var(--pct-wave) + 82%),
                    #00f97669 calc(var(--pct-wave) + 100%));
                animation: pctRadiate 4s linear infinite;
            }
            ${panel}:has(.pct-tier2)::after {
                background: repeating-radial-gradient(var(--pct-field),
                    #00fda569 var(--pct-wave),
                    #00cfff77 calc(var(--pct-wave) + 14%),
                    #234bff86 calc(var(--pct-wave) + 30%),
                    #a51aff92 calc(var(--pct-wave) + 45%),
                    #ff05847c calc(var(--pct-wave) + 59%),
                    #ff692864 calc(var(--pct-wave) + 72%),
                    #ffc40042 calc(var(--pct-wave) + 80%),
                    #00d5801c calc(var(--pct-wave) + 91%),
                    #00fda569 calc(var(--pct-wave) + 100%));
                animation-duration: 3s;
            }
            /* 波峰经过时，标题、日期和评测数仍与背景保持对比 */
            a.ReviewScore .pct-fx ~ [aria-label] + [aria-label],
            .search_result_row:has(.pct-fx) :is(.title, .search_released),
            .user_reviews_summary_row:has(.pct-fx) :is(.column, .responsive_reviewdesc_short) {
                color: #f2faff;
                text-shadow: 0 1px 2px #000b;
            }

            /* 百分比的彩虹外框 */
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
            @media (prefers-reduced-motion: reduce) {
                .pct-badge.pct-fx, .pct-tier2::before, ${panel}:has(.pct-fx)::after {
                    animation: none;
                }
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

    // 同时跟踪信息区和数字的尺寸。用相对坐标定位光源，滚动时无需逐帧测量。
    const glowObserver = new ResizeObserver(entries => {
        const items = new Set(entries.map(({ target }) => target.closest(INFO_SELECTOR)));
        const positions = [];
        for (const item of items) {
            const badge = item?.querySelector('.pct-badge.pct-fx');
            if (!badge) continue;
            const box = item.getBoundingClientRect();
            const digit = badge.getBoundingClientRect();
            if (!box.width || !box.height || !digit.width) continue;
            const x = (digit.left + digit.width / 2 - box.left) / box.width;
            const y = (digit.top + digit.height / 2 - box.top) / box.height;
            positions.push([item, `${x * 100}% ${y * 100}%`]);
        }
        for (const [item, origin] of positions) {
            item.style.setProperty('--pct-origin', origin);
        }
    });

    function trackGlow(badge) {
        if (!badge.classList.contains('pct-fx')) return;
        const item = badge.closest(INFO_SELECTOR);
        if (!item) return;
        glowObserver.observe(item);
        glowObserver.observe(badge);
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
                trackGlow(pctSpan);
            }
        });
    }

    // ---------- 商品页：桌面版从提示中读取，移动版直接高亮已有的百分比 ----------
    function handleAppPage() {
        const rows = document.querySelectorAll('.user_reviews_summary_row:not([data-pct-shown])');

        rows.forEach(row => {
            const short = row.querySelector('.responsive_reviewdesc_short');
            const text = short && [...short.childNodes].find(n => n.nodeType === Node.TEXT_NODE && /\d\s*%/.test(n.data));
            const match = (text?.data || row.getAttribute('data-tooltip-html'))?.match(/(\d{1,3})\s*%/);
            const summary = row.querySelector('.game_review_summary');
            if (!match || !summary) return;

            row.setAttribute('data-pct-shown', 'true');
            const badge = createPctSpan(parseInt(match[1], 10), text ? '0' : '6px');
            if (text) {
                const percent = text.splitText(match.index);
                percent.splitText(match[0].length);
                percent.replaceWith(badge);
            } else {
                summary.before(badge);
            }
            trackGlow(badge);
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
            if (!inner) return;

            // React 可能复用元素换成别的游戏，所以按 appid 判断是否已处理
            const existing = inner.querySelector(':scope > .pct-badge');
            if (existing && existing.dataset.appid === m?.[1]) return;
            if (existing) existing.remove();
            if (!m) return;
            const appid = parseInt(m[1], 10);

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
            trackGlow(pctSpan);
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
    // React 复用卡片时可能只替换评测链接，及时清掉上一个游戏的高亮。
    observer.observe(targetNode, { childList: true, subtree: true, attributeFilter: ['href'] });

})();
