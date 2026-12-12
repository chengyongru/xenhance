// ==UserScript==
// @name         X Enhance
// @namespace    https://github.com/chengyongru/xja
// @version      3.2.7
// @description  Hide labeled ads, play linked videos inline, and open detailed post analytics on X.
// @description:zh-CN  隐藏标注的广告帖，原地播放外链遮罩视频，一键查看帖子详细分析。
// @homepageURL  https://github.com/chengyongru/xenhance
// @supportURL   https://github.com/chengyongru/xenhance/issues
// @updateURL    https://raw.githubusercontent.com/chengyongru/xenhance/main/x-detailed-analytics-link.user.js
// @downloadURL  https://raw.githubusercontent.com/chengyongru/xenhance/main/x-detailed-analytics-link.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://www.x.com/*
// @match        https://twitter.com/*
// @match        https://www.twitter.com/*
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  const BOOST_LINK_SELECTOR = 'a[href*="/quick_promote_web"]';
  const ANALYTICS_PATH = /^\/[A-Za-z0-9_]+\/status\/(\d+)\/analytics\/?$/;

  const SHORTCUT = '[data-xja-detailed-analytics="true"]';
  let wasOnAnalytics = false;

  function getPostId(pathname = window.location.pathname) {
    return ANALYTICS_PATH.exec(pathname)?.[1] ?? null;
  }

  function getLabel() {
    return document.documentElement.lang.toLowerCase().startsWith('zh')
      ? '查看详细分析'
      : 'View detailed analytics';
  }

  function isVisible(element) {
    if (!(element instanceof HTMLElement)) return false;

    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();

    return style.display !== 'none'
      && style.visibility !== 'hidden'
      && rect.width > 0
      && rect.height > 0;
  }

  function findBoostLink() {
    return [...document.querySelectorAll(`[role="dialog"] ${BOOST_LINK_SELECTOR}`)].find(isVisible) ?? null;
  }

  function findActionRow(boostLink) {
    const dialog = boostLink.closest('[role="dialog"]');
    const boostRect = boostLink.getBoundingClientRect();
    let branch = boostLink;

    while (branch.parentElement && branch.parentElement !== dialog) {
      const parent = branch.parentElement;
      const parentStyle = window.getComputedStyle(parent);
      const parentRect = parent.getBoundingClientRect();
      const isRow = parentStyle.display.includes('flex')
        && !parentStyle.flexDirection.startsWith('column');
      const hasRoomForTwoControls = parentRect.width >= boostRect.width * 1.75;

      if (isRow && hasRoomForTwoControls) {
        return { container: parent, branch };
      }

      branch = parent;
    }

    return null;
  }

  function stripClonedMetadata(root) {
    for (const element of [root, ...root.querySelectorAll('*')]) {
      for (const attribute of [...element.attributes]) {
        if (
          attribute.name === 'id'
          || attribute.name === 'href'
          || attribute.name === 'role'
          || attribute.name === 'title'
          || attribute.name === 'name'
          || attribute.name === 'download'
          || attribute.name === 'ping'
          || attribute.name === 'referrerpolicy'
          || attribute.name === 'target'
          || attribute.name === 'rel'
          || attribute.name === 'tabindex'
          || attribute.name.startsWith('aria-')
          || attribute.name.startsWith('data-')
          || attribute.name.startsWith('on')
        ) {
          element.removeAttribute(attribute.name);
        }
      }
    }
  }

  function replaceVisibleText(root, label) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes = [];

    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim()) {
        textNodes.push(walker.currentNode);
      }
    }

    if (textNodes.length === 0) {
      root.textContent = label;
      return;
    }

    textNodes[0].nodeValue = label;
    for (const textNode of textNodes.slice(1)) {
      textNode.nodeValue = '';
    }
  }

  function createAnalyticsControl(branch, postId) {
    const control = branch.cloneNode(true);
    const link = control.matches(BOOST_LINK_SELECTOR)
      ? control
      : control.querySelector(BOOST_LINK_SELECTOR);

    if (!link) return null;

    stripClonedMetadata(control);
    replaceVisibleText(link, getLabel());

    control.dataset.xjaDetailedAnalytics = 'true';
    link.href = `https://x.com/i/account_analytics/content/${postId}`;
    control.style.marginInlineEnd = 'auto';

    return control;
  }

  function syncFromDocument() {
    const postId = getPostId();
    if (!postId) {
      if (wasOnAnalytics) document.querySelectorAll(`[role="dialog"] ${SHORTCUT}`).forEach(el => el.remove());
      wasOnAnalytics = false;
      return;
    }
    wasOnAnalytics = true;
    const boostLink = findBoostLink();
    if (!boostLink) return;
    const dialog = boostLink.closest('[role="dialog"]');
    const path = `/i/account_analytics/content/${postId}`;
    const isTarget = a => a && a.origin === 'https://x.com' && a.pathname.replace(/\/$/, '') === path;
    // The dialog is shared by all script instances; their JavaScript variables aren't.
    let hasShortcut = [...dialog.querySelectorAll('a[href*="/i/account_analytics/content/"]')]
      .some(a => !a.closest(SHORTCUT) && isTarget(a) && isVisible(a));
    for (const control of dialog.querySelectorAll(SHORTCUT)) {
      const link = control.matches('a') ? control : control.querySelector('a[href]');
      if (!hasShortcut && isTarget(link) && isVisible(link)) hasShortcut = true;
      else control.remove();
    }
    if (hasShortcut) return;
    const row = findActionRow(boostLink);
    if (!row) return;
    const control = createAnalyticsControl(row.branch, postId);
    if (control) row.container.insertBefore(control, row.branch);
  }

  const POST = 'article, [data-testid="tweet"]';
  const INTERNAL = /(^|\.)(x\.com|twitter\.com)$/i;
  const POSTER_AD_HOST = /(^|\.)(twixa\.ink|fl1\.me|hotvideo\.online|cards\.miyacat\.icu)$/i;
  const SOURCE_CAPTION = /^(?:来自|來自|自|from)\s+([a-z0-9.-]+)$/i;
  const AD_LABEL = /^(?:(?:来自|來自)\s*[^\s/]+\.[^\s/]+\s*的\s*[广廣]告|(?:ad|advertisement)\s+(?:from|by)\s+[^\s/]+\.[^\s/]+)$/i;
  const hideCards = GM_getValue('mode', 'play') === 'hide';
  let showRedirectNotice = GM_getValue('showRedirectNotice', true);
  function registerMenu() {
    const zh = document.documentElement.lang.toLowerCase().startsWith('zh');
    GM_registerMenuCommand(hideCards
      ? (zh ? '改为保留视频，只去广告链接' : 'Play linked videos inline instead')
      : (zh ? '改为隐藏整条广告帖' : 'Hide linked-video posts instead'), () => {
      GM_setValue('mode', hideCards ? 'play' : 'hide');
      location.reload();
    });
    function noticeMenu() {
      const label = showRedirectNotice
        ? (zh ? '关闭视频拦截提示' : 'Hide video redirect notices')
        : (zh ? '开启视频拦截提示' : 'Show video redirect notices');
      const id = GM_registerMenuCommand(label, () => {
        showRedirectNotice = !showRedirectNotice;
        GM_setValue('showRedirectNotice', showRedirectNotice);
        scanPosts();
        GM_unregisterMenuCommand(id);
        noticeMenu();
      });
    }
    noticeMenu();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', registerMenu, {once: true});
  else registerMenu();

  const style = document.createElement('style');
  style.textContent = `[data-xe-hidden]{display:none!important}[data-xe-muted]{visibility:hidden!important;pointer-events:none!important}
    [data-xe-note-anchor]:has(> [data-xe-note]){position:relative}
    span[data-xe-note]{position:absolute;inset:auto;inset-block-start:6px;inset-inline-start:6px;
      width:max-content;height:auto;z-index:2147483647;pointer-events:none;user-select:none;
      padding:2px 6px;border-radius:4px;background:rgba(0,0,0,.75);color:white;font:500 11px/1.4 system-ui,sans-serif}`;
  function mountStyle() {
    if (!style.isConnected && document.documentElement) (document.head || document.documentElement).append(style);
  }
  const cached = new WeakMap();
  const players = new WeakSet();
  const notices = new WeakMap();
  const pending = new Set();
  let scheduled = false;

  function hidePost(post) {
    if (post.hasAttribute('data-xe-hidden')) return;
    for (const video of post.querySelectorAll('video')) if (!video.paused) video.pause();
    post.setAttribute('data-xe-hidden', '');
  }

  function useNativePlayer(video) {
    video.controls = true;
    if (players.has(video)) return;
    players.add(video);
    if (getComputedStyle(video).position === 'static') video.style.setProperty('position', 'relative', 'important');
    video.style.setProperty('z-index', '2147483647', 'important');
    video.style.setProperty('pointer-events', 'auto', 'important');
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'keydown', 'keyup']) {
      video.addEventListener(type, event => event.stopPropagation(), true);
    }
  }

  function noticeFor(video) {
    let note = notices.get(video);
    if (!note) {
      note = document.createElement('span');
      note.setAttribute('data-xe-note', '');
      note.textContent = document.documentElement.lang.toLowerCase().startsWith('zh') ? '已拦截广告跳转' : 'Ad redirect blocked';
      notices.set(video, note);
    }
    const parent = video.parentElement;
    if (note.parentElement !== parent) {
      if (getComputedStyle(parent).position === 'static') parent.setAttribute('data-xe-note-anchor', '');
      parent.append(note);
    }
    return note;
  }

  function covers(media, link) {
    const width = Math.min(media.right, link.right) - Math.max(media.left, link.left);
    const height = Math.min(media.bottom, link.bottom) - Math.max(media.top, link.top);
    return width >= media.width * 0.7 && height >= media.height * 0.7;
  }

  function hasAdCaption(link) {
    if (link.closest('[data-testid="tweetText"]')) return false;
    const text = el => el.textContent.replace(/[\u200b-\u200f\u2066-\u2069]/g, '').trim();
    const full = text(link);
    if (AD_LABEL.test(full)) return true;
    // Some cards put the headline, disclosure and CTA in the same link.
    return /[广廣]告|ad(?:vertisement)?\s+(?:from|by)\s/i.test(full)
      && [...link.querySelectorAll('div, span')].some(el => AD_LABEL.test(text(el)));
  }

  function isPaidLink(link) {
    if (!link.search || INTERNAL.test(link.hostname) || link.closest('[data-testid="tweetText"]')) return false;
    const medium = new URLSearchParams(link.search).get('utm_medium');
    return /^(?:ppc|paid(?:[ _-]?(?:social|promotion))?)$/i.test(medium ?? '');
  }

  function isPaidMediaCard(link, post) {
    if (!isPaidLink(link)) return false;
    if (link.querySelector('img, video')) return true;
    // X can render the card's source or shopping link before the video overlay mounts.
    const card = link.parentElement;
    return card !== post && card.querySelector('video')?.closest(POST) === post;
  }

  function isCardActionBar(link) {
    if (!link.matches('.flex-col > .justify-between.rounded-b-md')) return false;
    // X puts the chevron row below either a single media block or the whole carousel.
    const media = link.previousElementSibling;
    return (media?.matches('.w-full.rounded-t-md') || media?.querySelector('[data-card-slide]'))
      && !!link.querySelector(':scope > svg[data-icon="icon-chevron-right-md"]:last-child')
      && !link.closest('[data-testid="tweetText"]');
  }

  function isRedirectPoster(label) {
    const host = SOURCE_CAPTION.exec(label.textContent.trim())?.[1];
    if (!host || !POSTER_AD_HOST.test(host) || label.closest('[data-testid="tweetText"]')) return false;
    // X wraps the picture and its source caption in two sibling links to the same t.co URL.
    const card = label.parentElement;
    return !card.querySelector('video') && [...card.children].some(el =>
      el !== label && el.matches('a[href]') && el.href === label.href && el.querySelector('img'));
  }

  function filterPost(post) {
    if (!post.isConnected) return;
    // X marks the header disclosure link independently of its localized “Ad” text.
    if ([...post.querySelectorAll('a[id$="-promoted"]')].some(a => a.closest(POST) === post)) {
      hidePost(post);
      return;
    }
    const postLinks = [...post.querySelectorAll('a[href]')].filter(a => a.closest(POST) === post && /^https?:$/.test(a.protocol));
    if (postLinks.some(a => hasAdCaption(a) || isCardActionBar(a) || isRedirectPoster(a) || isPaidMediaCard(a, post))) {
      hidePost(post);
      return;
    }
    // A hidden post has no geometry; keep its match until X recycles the link or media.
    const old = cached.get(post);
    if (old && old.a.closest(POST) === post && old.media.closest(POST) === post && old.a.href === old.href) return;
    cached.delete(post);
    post.removeAttribute('data-xe-hidden');
    const muted = new Set();
    const keepNotes = new Set();
    const links = postLinks.filter(a => !INTERNAL.test(a.hostname));
    if (links.length) for (const media of post.querySelectorAll('video,img')) {
      if (media.closest(POST) !== post) continue;
      const r = media.getBoundingClientRect();
      if (r.width < 100 || r.height < 60) continue;
      for (const a of links) {
        if (media.tagName !== 'VIDEO' && !POSTER_AD_HOST.test(a.hostname)) continue;
        if (!covers(r, a.getBoundingClientRect())) continue;
        if (hideCards || isPaidLink(a)) {
          cached.set(post, {a, media, href: a.href});
          hidePost(post);
          return;
        }
        if (media.tagName !== 'VIDEO' || a.contains(media)) continue;
        useNativePlayer(media);
        muted.add(a);
        if (showRedirectNotice) keepNotes.add(noticeFor(media));
        for (const label of links) {
          if (!label.contains(media) && label.hostname === a.hostname
            && label.textContent.trim().toLowerCase().replace(/^www\./, '') === a.hostname.replace(/^www\./, '')) muted.add(label);
        }
      }
    }
    for (const a of post.querySelectorAll('[data-xe-muted]')) if (!muted.has(a)) a.removeAttribute('data-xe-muted');
    for (const a of muted) a.setAttribute('data-xe-muted', '');
    for (const note of post.querySelectorAll('[data-xe-note]')) {
      if (note.closest(POST) === post && !keepNotes.has(note)) note.remove();
    }
  }

  function queuePost(post) {
    if (!post) return;
    pending.add(post);
    if (scheduled) return;
    scheduled = true;
    // A card can be mounted inside an animation frame. Waiting for another frame would flash it.
    queueMicrotask(() => {
      scheduled = false;
      for (const item of pending) filterPost(item);
      pending.clear();
    });
  }

  const observer = new MutationObserver((records) => {
    mountStyle();
    for (const r of records) {
      queuePost((r.target.nodeType === 1 ? r.target : r.target.parentElement)?.closest(POST));
      for (const n of r.addedNodes) if (n instanceof Element) {
        if (n.matches(POST)) queuePost(n);
        n.querySelectorAll(POST).forEach(queuePost);
      }
    }
    syncFromDocument();
  });

  observer.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['href', 'src', 'id', 'data-icon'],
  });
  mountStyle();
  const scanPosts = () => document.querySelectorAll(POST).forEach(queuePost);
  for (const event of ['load', 'loadedmetadata']) document.addEventListener(event, e => queuePost(e.target.closest?.(POST)), true);
  window.addEventListener('resize', scanPosts, {passive: true});
  scanPosts();

  window.addEventListener('pageshow', syncFromDocument);
  window.addEventListener('popstate', syncFromDocument);
  syncFromDocument();
})();
