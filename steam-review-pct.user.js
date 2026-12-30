// ==UserScript==
// @name         Steam 显示好评率 (搜索页+标签页+商品页, 浅色渐变+高分特效)
// @namespace    http://tampermonkey.net/
// @version      1.10.0
// @description  在 Steam 首页封面、搜索结果、标签、分类和商品页显示好评率。90% 起显示青绿色波纹，95% 起显示连续流动的虹色灯带。
// @author       Gemini
// @match        https://store.steampowered.com/
// @match        https://store.steampowered.com/?*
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

    // 搜索页为 100% 标记和评价图标留出空间
    const PARENT_WIDTH = '70px';
    const isHome = location.pathname === '/';

    // 首页在封面角标内绘制，其他页面在信息区内绘制。用评测链接定位 React 卡片，避开动态类名。
    const INFO_SELECTOR = [
        '.pct-home-rating',
        '.search_result_row .responsive_search_name_combined',
        '.user_reviews_summary_row',
        ':is(.LibraryAssetExpandedDisplay, .StoreSaleWidgetOuterContainer) div:has(> div > a.ReviewScore)'
    ].join(', ');

    // 特效阈值
    const TIER1 = 90; // 动态渐变绿 + 绿色外框
    const TIER2 = 95; // 金色点灯 + 彩虹光带

    /**
     * 注入特效所需的 CSS（动画只能用样式表写，不能用内联 style）
     */
    function injectStyles() {
        if (document.getElementById('pct-fx-style')) return;
        const style = document.createElement('style');
        style.id = 'pct-fx-style';
        const panel = `:is(${INFO_SELECTOR})`;
        // 两条曲线只定义光带的轮廓，颜色和扩散动画由下方 CSS 控制。
        const ribbon = encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 100" preserveAspectRatio="none">
                <defs>
                    <linearGradient id="edge" x1="0" x2="800" gradientUnits="userSpaceOnUse">
                        <stop stop-color="white" stop-opacity=".08"/>
                        <stop offset=".2" stop-color="white"/>
                        <stop offset=".8" stop-color="white"/>
                        <stop offset="1" stop-color="white" stop-opacity=".19"/>
                    </linearGradient>
                    <filter id="soft" x="-25%" y="-100%" width="150%" height="300%">
                        <feGaussianBlur stdDeviation="12"/>
                    </filter>
                    <path id="flow" d="M-40 95 C135 99 216 34 374 43 S590 141 845 15"/>
                    <path id="fold" d="M-40 77 C147 125 221 6 374 43 S636 68 845 41"/>
                </defs>
                <g fill="none" stroke="url(#edge)">
                    <g filter="url(#soft)">
                        <use href="#flow" stroke-width="27" opacity=".81"/>
                        <use href="#fold" stroke-width="24" opacity=".61"/>
                    </g>
                    <use href="#flow" stroke-width="1.3" opacity=".38"/>
                    <use href="#fold" stroke-width="1" opacity=".48"/>
                </g>
            </svg>`);
        style.textContent = `
            /* 文字渐变流动：背景宽 200%，位移 200% 正好一个周期，可无缝循环 */
            @keyframes pctShift {
                from { background-position: 0% 50%; }
                to   { background-position: 200% 50%; }
            }

            .pct-fx {
                position: relative;
                z-index: 2;
                text-shadow: none;
                display: inline-block;
                line-height: 14px;
            }

            /* ≥90%：动态渐变绿 + 绿框 */
            .pct-tier1 {
                border-radius: 3px;
                background-size: 200% 100%;
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                -webkit-text-fill-color: transparent;
                padding: 0 3px;
                border: 1px solid rgba(100, 255, 100, 0.75);
                box-shadow: 0 0 3px rgba(100, 255, 100, 0.45);
                background-image: linear-gradient(90deg, #2ee860, #b8ffb8, #2ee860);
                animation: pctShift 3s linear infinite;
            }

            /* 底色横移一整张渐变图，首尾相接，数字保持稳定。 */
            @keyframes pctLamp {
                from { background-position: 50% 50%; }
                to   { background-position: 200% 50%; }
            }
            .pct-tier2 {
                font-variant-numeric: tabular-nums;
                padding: 0 4px;
                border: 1px solid transparent;
                border-radius: 4px;
                color: #151730;
                background:
                    linear-gradient(110deg, #a0ffef 5%, #e5ebff 19%, #efdfff 31%,
                        #ffc229 36%, #fffdda 50%, #ffc54b 64%, #ffb8ab 68%,
                        #ffb3ee 73%, #bbd5ff 84%, #a0ffef 95%) padding-box,
                    linear-gradient(135deg, #ffe3a7, #fff 22%, #de9243 46%, #ffffe6 74%, #ffc162) border-box;
                background-size: 300% 100%, 100% 100%;
                animation: pctLamp 3s linear infinite;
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
            ${panel}:has(.pct-fx):not(.pct-home-rating) {
                position: relative;
                isolation: isolate;
            }
            /* 首页只在角标内绘制，鼠标事件穿透到原有的封面、菜单和视频。 */
            .pct-home-anchor { position: relative; }
            .pct-home-rating {
                position: absolute;
                inset-inline-start: 5px;
                /* Steam 悬停时将图片放大 5%，给下方价格栏预留半个放大量。 */
                bottom: max(5px, 2.5%);
                z-index: 4;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                box-sizing: border-box;
                max-width: calc(100% - 10px);
                padding: 4px 6px;
                border-radius: 5px;
                isolation: isolate;
                overflow: hidden;
                pointer-events: none;
                user-select: none;
                background: rgb(8 17 30 / 91%);
                box-shadow: 0 1px 4px #0007, inset 0 0 0 1px #d9efff30;
                color: #f2faff;
                font: 600 11px/16px "Motiva Sans", sans-serif;
                text-shadow: 0 0 2px #051324, 0 1px 2px #000;
                white-space: nowrap;
            }
            .pct-home-rating > .pct-home-label {
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .pct-home-label:empty { display: none; }
            .hero_capsule > .pct-home-rating,
            [data-featuretarget="discovery-queue-home"] .pct-home-rating {
                top: 8px;
                bottom: auto;
                inset-inline-start: 8px;
            }
            .hero_capsule.ds_flagged > .pct-home-rating { top: 30px; }
            .tab_item_header > .pct-home-rating {
                --pct-led-height: 1px;
                padding: 2px 4px;
                bottom: 3px;
                inset-inline-start: 3px;
            }
            @media (max-width: 600px) {
                /* 小屏竖图上方常有游戏标志。悬停展开详情时，给下半部的文字和按钮让位。 */
                .hero_capsule:not(:hover, .gpfocus) > .pct-home-rating {
                    top: auto;
                    bottom: 32px;
                }
                .sale_capsule:not(.ds_flagged) > .capsule_image_ctn > .pct-home-rating {
                    top: 5px;
                    bottom: auto;
                }
            }
            .responsive_search_name_combined { --pct-height: 135%; }
            .user_reviews_summary_row {
                --pct-height: 210%;
                /* 商品页几行紧挨，灯边缩到 1px，避开上下行文字。 */
                --pct-led-height: 1px;
            }
            ${panel}:has(.pct-fx)::after {
                content: '';
                position: absolute;
                inset: 0;
                z-index: -1;
                pointer-events: none;
                border-radius: inherit;
                --pct-wave: 0%;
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
            /* 金色经过数字中央时放射光最亮，余光直接过渡到下一轮。 */
            @property --pct-light {
                syntax: '<number>';
                inherits: false;
                initial-value: 0;
            }
            @keyframes pctImpact {
                0%, 100% { --pct-light: 1; }
                18% { --pct-light: .36; }
                60% { --pct-light: .08; }
                88% { --pct-light: .33; }
            }
            ${panel}:has(.pct-tier2)::after {
                z-index: -2;
                --pct-light: 0;
                --pct-source: var(--pct-origin, 50% 50%);
                --pct-field: ellipse 76% 225% at var(--pct-source);
                --pct-fade: url("data:image/svg+xml,${ribbon}"),
                    radial-gradient(ellipse 70% 140% at var(--pct-source),
                        rgb(0 0 0 / calc(.32 + .34 * var(--pct-light))), transparent);
                -webkit-mask-size: 100% 100%;
                mask-size: 100% 100%;
                background:
                    radial-gradient(ellipse 165px 2px at var(--pct-source),
                        rgb(255 255 215 / var(--pct-light)), transparent),
                    radial-gradient(ellipse 110px 42px at var(--pct-source),
                        rgb(255 228 122 / var(--pct-light)), transparent),
                    repeating-conic-gradient(from 1deg at var(--pct-source),
                        transparent 0deg 5deg, rgb(255 247 193 / calc(.8 * var(--pct-light))) 5.7deg,
                        transparent 6deg 12deg, rgb(163 248 255 / calc(.48 * var(--pct-light))) 13deg, transparent 14.5deg 20deg),
                    repeating-radial-gradient(var(--pct-field),
                        #00ffbd99 var(--pct-wave),
                        #00ceffa8 calc(var(--pct-wave) + 12%),
                        #3056fff2 calc(var(--pct-wave) + 26%),
                        #933affeb calc(var(--pct-wave) + 40%),
                        #ff249ec6 calc(var(--pct-wave) + 53%),
                        #ff505baf calc(var(--pct-wave) + 65%),
                        #ffb9369c calc(var(--pct-wave) + 76%),
                        #5bffac83 calc(var(--pct-wave) + 89%),
                        #00ffbd99 calc(var(--pct-wave) + 100%));
                animation: pctRadiate 2s linear infinite, pctImpact 3s linear infinite;
            }

            /* 灯格和文字背后的扫光共用一个连续波形，整条灯带始终亮着。 */
            ${panel}:has(.pct-tier2)::before {
                content: '';
                position: absolute;
                inset: var(--pct-row-inset, 50%);
                z-index: -1;
                pointer-events: none;
                border-radius: 4px;
                --pct-edge: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
                -webkit-mask-image: var(--pct-edge);
                mask-image: var(--pct-edge);
                --pct-axis: ellipse 100% 1800% at var(--pct-lamp-x, 50%) 50%;
                --pct-gaps: repeating-linear-gradient(110deg, transparent 0 6.5px, #0b1534a8 6.5px 8px);
                --pct-led: repeating-radial-gradient(var(--pct-axis),
                    #fffde4 var(--pct-wave), #ffce36 calc(var(--pct-wave) + 12%),
                    #39ff95 calc(var(--pct-wave) + 30%), #20e8ff calc(var(--pct-wave) + 44%),
                    #7486ff calc(var(--pct-wave) + 60%), #ff45ea calc(var(--pct-wave) + 73%),
                    #ff485f calc(var(--pct-wave) + 84%), #ffca49 calc(var(--pct-wave) + 93%),
                    #fffde4 calc(var(--pct-wave) + 100%));
                background:
                    var(--pct-gaps) top, var(--pct-gaps) bottom,
                    var(--pct-led) top, var(--pct-led) bottom,
                    repeating-radial-gradient(var(--pct-axis),
                        #ffed9552 var(--pct-wave), transparent calc(var(--pct-wave) + 7%),
                        transparent calc(var(--pct-wave) + 70%), #995cff5c calc(var(--pct-wave) + 84%),
                        #ff62584a calc(var(--pct-wave) + 91%), #ffed9552 calc(var(--pct-wave) + 100%)),
                    linear-gradient(#12103936, #0b143bb3 45%, #11173385);
                background-repeat: no-repeat;
                --pct-rail: 100% var(--pct-led-height, 2px);
                background-size: var(--pct-rail), var(--pct-rail), var(--pct-rail), var(--pct-rail), cover, cover;
                animation: pctRadiate 3s linear infinite;
            }

            /* 波峰经过时，标题、日期和评测数仍与背景保持对比 */
            a.ReviewScore .pct-fx ~ [aria-label] + [aria-label],
            .search_result_row:has(.pct-fx) :is(.title, .search_released),
            .user_reviews_summary_row:has(.pct-fx) :is(.column, .responsive_reviewdesc_short) {
                color: #f2faff;
                text-shadow: 0 1px 2px #000b;
            }
            ${panel}:has(.pct-tier2) :is(.title, .search_released, .discount_prices, .column,
                .responsive_reviewdesc_short, a.ReviewScore, a.ReviewScore [aria-label], .StoreSaleWidgetTitle) {
                text-shadow: 0 0 2px #051324, 0 1px 2px #000;
            }
            ${panel}:has(.pct-tier2) :is(.discount_original_price, .game_review_summary.positive) {
                color: #cff4ff;
            }

            @media (prefers-reduced-motion: reduce) {
                .pct-badge.pct-fx, ${panel}:has(.pct-fx)::after {
                    animation: none;
                }
                ${panel}:has(.pct-tier2)::before {
                    content: none;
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

    // 搜索页包含日期和评测图标，卡片包含换行的评语，商品页本身就是一行评测。
    function reviewRowBounds(item, box, badge) {
        const row = badge.closest('.search_reviewscore, a.ReviewScore');
        if (!row) return [0, 0, 0, 0];
        const rect = row.getBoundingClientRect();
        const date = item.querySelector('.search_released')?.getBoundingClientRect();
        const left = date?.width ? Math.min(date.left, rect.left) : rect.left;
        // 给两侧留出淡入淡出的空间，并将扫光限制在信息区内。
        return [
            rect.top - box.top - 2,
            box.right - rect.right - 20,
            box.bottom - rect.bottom - 2,
            left - box.left - 20
        ].map(n => Math.max(0, n));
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
            const position = { item, origin: `${x * 100}% ${y * 100}%` };
            if (badge.classList.contains('pct-tier2')) {
                const bounds = reviewRowBounds(item, box, badge);
                const [, right, , left] = bounds;
                const width = box.width - left - right;
                // 灯格和整张卡片的坐标系不同，但都从好评率数字中央开始。
                position.inset = bounds.map(n => n + 'px').join(' ');
                if (width > 0) position.lampX = `${(x * box.width - left) / width * 100}%`;
            }
            positions.push(position);
        }
        for (const { item, origin, inset, lampX } of positions) {
            item.style.setProperty('--pct-origin', origin);
            item.style.setProperty('--pct-row-inset', inset || '');
            item.style.setProperty('--pct-lamp-x', lampX || '');
        }
    });

    function trackGlow(badge) {
        if (!badge.classList.contains('pct-fx')) return;
        const item = badge.closest(INFO_SELECTOR);
        if (!item) return;
        glowObserver.observe(item);
        // 两档数字的内边距不同，即使文字等宽，也要按整个标记的中心定位。
        glowObserver.observe(badge, { box: 'border-box' });
        const score = badge.closest('a.ReviewScore');
        if (score && badge.classList.contains('pct-tier2')) glowObserver.observe(score);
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

    // ---------- 首页、标签页和分类页共用 Steam 的批量评测接口 ----------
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
        if (fetchTimer === null) fetchTimer = setTimeout(flushFetch, 200);
    }

    async function flushFetch() {
        // 直到请求结束才移出队列，避免轮播切换或滚动时重复请求同一个游戏。
        while (pendingIds.size) {
            const batch = [...pendingIds].slice(0, 50);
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
            batch.forEach(id => {
                pendingIds.delete(id);
                if (!reviewCache.has(id)) reviewCache.set(id, null);
            });
            if (isHome) visibleCovers.forEach(renderCover);
        }
        fetchTimer = null;
        if (!isHome) handleHubPage();
    }

    // ---------- 首页：只定位游戏图片所在的容器，不匹配推荐按钮和发行商头像 ----------
    const visibleCovers = new Set();
    const queueImage = 'img[src*="/apps/"][src*="library_capsule"]';
    const coverSelector = [
        '.hero_capsule',
        'a:is(.sale_capsule, .tab_row_item) > .capsule_image_ctn',
        'a:is(.store_main_capsule, .store_capsule) > .capsule',
        `[data-featuretarget="discovery-queue-home"] div:has(> div > ${queueImage})`
    ].join(', ');

    function coverAppId(cover) {
        // 探索队列的图片没有商店链接，封面资源路径里带有游戏 ID。
        if (cover.closest('[data-featuretarget="discovery-queue-home"]')) {
            return Number(cover.querySelector(queueImage)?.src.match(/\/apps\/(\d+)\//)?.[1]);
        }
        const hero = cover.matches('.hero_capsule');
        const card = hero ? cover : cover.parentElement;
        const link = hero ? card.querySelector('.hero_click_overlay') : card;
        const path = link?.pathname || '';
        if (card.matches('[data-ds-bundleid], [data-ds-packageid]') || /^\/(bundle|sub)\//.test(path)) return;
        // 试玩版可能链接到本体，优先用封面自身的单个 appid。
        const id = card.dataset.dsAppid || path.match(/^\/app\/(\d+)(?:\/|$)/)?.[1];
        if (/^\d+$/.test(id)) return Number(id);
    }

    function homeReview(cover, appid) {
        const stat = cover.querySelector('.hero_stat[data-tooltip-html]');
        const pct = stat?.dataset.tooltipHtml.match(/(\d{1,3})\s*[%％]/);
        if (pct) return { value: Number(pct[1]), label: stat.querySelector('.game_review_summary')?.textContent };

        // 沿用首页的评测语言偏好。原生数据和 Web API 的字段名不同。
        const prefs = window.GDynamicStore?.s_preferences;
        const allLanguages = !prefs || Number(prefs.review_score_preference) === 1;
        const app = window.GStoreItemData?.rgAppData?.[appid];
        const local = (!allLanguages && app?.review_summary_filtered) || app?.review_summary || app?.review_summary_filtered;
        if (local) {
            const score = local.sReviewScoreTooltip?.match(/(\d{1,3})\s*[%％]/);
            if (score) return { value: Number(score[1]), label: local.reviewSummaryDesc };
            if (!local.cReviews || !local.reviewScore) return;
        }
        if (!reviewCache.has(appid)) {
            queueFetch(appid);
            return;
        }
        const reviews = reviewCache.get(appid);
        const language = reviews?.summary_language_specific;
        const summary = !allLanguages && language?.review_count && language.review_score !== 0
            ? language : reviews?.summary_filtered;
        if (summary?.review_count && summary.review_score !== 0 && summary.percent_positive != null) {
            return { value: summary.percent_positive, label: summary.review_score_label };
        }
    }

    function renderCover(cover) {
        if (!cover.isConnected) return;
        const appid = coverAppId(cover);
        const existing = cover.querySelector(':scope > .pct-home-rating');
        const review = appid && homeReview(cover, appid);
        const label = review?.label?.trim() || '';
        if (existing && review && Number(existing.dataset.appid) === appid &&
            existing.firstElementChild?.textContent === review.value + '%' &&
            existing.lastElementChild?.textContent === label) return;
        existing?.remove();
        if (!review || !Number.isInteger(review.value) || review.value < 0 || review.value > 100) return;

        const rating = document.createElement('span');
        rating.className = 'pct-home-rating';
        rating.dataset.appid = appid;
        const badge = createPctSpan(review.value, '0');
        const description = document.createElement('span');
        description.className = 'pct-home-label';
        description.textContent = label;
        rating.append(badge, description);
        if (getComputedStyle(cover).position === 'static') cover.classList.add('pct-home-anchor');
        cover.appendChild(rating);
        trackGlow(badge);
    }

    function watchHome() {
        // 首页包含大量隐藏的轮播页和标签页，只给视口附近的封面请求数据、运行动画。
        const visibility = new IntersectionObserver(entries => {
            for (const { target, isIntersecting } of entries) {
                if (isIntersecting) {
                    visibleCovers.add(target);
                    renderCover(target);
                } else {
                    visibleCovers.delete(target);
                    target.querySelector(':scope > .pct-home-rating')?.remove();
                }
            }
        }, { rootMargin: '250px 0px' });
        let timer;
        function scan() {
            timer = null;
            document.querySelectorAll(coverSelector).forEach(cover => visibility.observe(cover));
            for (const cover of visibleCovers) {
                if (cover.isConnected && cover.matches(coverSelector)) {
                    renderCover(cover);
                } else {
                    visibility.unobserve(cover);
                    visibleCovers.delete(cover);
                    cover.querySelector(':scope > .pct-home-rating')?.remove();
                }
            }
        }
        scan();
        new MutationObserver(records => {
            // 忽略脚本自己添加和移除角标的变化，避免滚动时额外重扫整页。
            if (timer || records.every(r => r.type === 'childList' &&
                [...r.addedNodes, ...r.removedNodes].every(n => n.classList?.contains('pct-home-rating')))) return;
            timer = setTimeout(scan, 100);
        }).observe(document.body, {
            childList: true, subtree: true,
            attributeFilter: ['href', 'src', 'data-ds-appid', 'data-ds-bundleid', 'data-ds-packageid', 'data-tooltip-html']
        });
    }

    // ---------- 标签/分类页（React 渲染） ----------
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
    if (isHome) {
        watchHome();
        return;
    }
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
