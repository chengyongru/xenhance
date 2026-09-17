// ==UserScript==
// @name         X: View detailed post analytics
// @namespace    https://github.com/chengyongru/xja
// @version      1.1.0
// @description  Adds a manual link from X's post analytics dialog to the detailed analytics page.
// @homepageURL  https://github.com/chengyongru/xja
// @supportURL   https://github.com/chengyongru/xja/issues
// @license      MIT
// @match        https://x.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const BOOST_LINK_SELECTOR = 'a[href*="/quick_promote_web"]';
  const ANALYTICS_PATH = /^\/[A-Za-z0-9_]+\/status\/(\d+)\/analytics\/?$/;

  let activePostId = null;
  let injectedControl = null;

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

  function isBoostLink(element) {
    return element.matches(BOOST_LINK_SELECTOR)
      && element.closest('[role="dialog"]')
      && isVisible(element);
  }

  function findBoostLink(root = document) {
    if (root instanceof Element && isBoostLink(root)) return root;

    return [...root.querySelectorAll(BOOST_LINK_SELECTOR)].find(isBoostLink) ?? null;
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

  function removeInjectedControl() {
    injectedControl?.remove();
    injectedControl = null;
  }

  function injectForBoostLink(boostLink, postId) {
    if (injectedControl?.isConnected && activePostId === postId) return true;

    const actionRow = findActionRow(boostLink);
    if (!actionRow) return false;

    const control = createAnalyticsControl(actionRow.branch, postId);
    if (!control) return false;

    removeInjectedControl();
    actionRow.container.insertBefore(control, actionRow.branch);
    injectedControl = control;
    activePostId = postId;

    return true;
  }

  function syncFromDocument() {
    const postId = getPostId();

    if (!postId) {
      removeInjectedControl();
      activePostId = null;
      return;
    }

    if (activePostId !== postId) {
      removeInjectedControl();
      activePostId = postId;
    } else if (injectedControl?.isConnected) {
      return;
    }

    const boostLink = findBoostLink();
    if (boostLink) injectForBoostLink(boostLink, postId);
  }

  function inspectAddedNode(node, postId) {
    if (!(node instanceof Element)) return false;

    const boostLink = findBoostLink(node);
    return boostLink ? injectForBoostLink(boostLink, postId) : false;
  }

  const observer = new MutationObserver((records) => {
    const postId = getPostId();

    if (!postId) {
      if (injectedControl || activePostId) {
        removeInjectedControl();
        activePostId = null;
      }
      return;
    }

    if (activePostId !== postId) {
      removeInjectedControl();
      activePostId = postId;
    } else if (injectedControl?.isConnected) {
      return;
    }

    for (const record of records) {
      for (const node of record.addedNodes) {
        if (inspectAddedNode(node, postId)) return;
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  window.addEventListener('pageshow', syncFromDocument);
  window.addEventListener('popstate', syncFromDocument);
  syncFromDocument();
})();
