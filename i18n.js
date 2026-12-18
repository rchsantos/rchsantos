/**
 * i18n.js - Lightweight client-side internationalization
 * Loads translations from JSON files and applies them to elements with data-i18n attributes
 */

const I18n = (function() {
  'use strict';

  // State
  let currentLang = 'fr';
  let translations = {};
  let isInitialized = false;
  const SUPPORTED_LANGS = ['fr', 'en'];
  const STORAGE_KEY = 'portfolio-lang';
  const DEFAULT_LANG = 'fr';

  // DOM elements cache
  let langSwitcherBtn = null;
  let langSwitcherText = null;

  /**
   * Get nested value from object using dot notation path
   */
  function getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * Set HTML content for elements with data-i18n attribute
   */
  function applyTranslations(translationsObj) {
    const elements = document.querySelectorAll('[data-i18n]');

    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      const value = getNestedValue(translationsObj, key);

      if (value !== undefined && value !== null) {
        // Handle special cases
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.placeholder = value;
        } else if (el.hasAttribute('data-i18n-html')) {
          el.innerHTML = value;
        } else {
          el.textContent = value;
        }
      }
    });

    // Handle elements with data-i18n-attr for attributes
    const attrElements = document.querySelectorAll('[data-i18n-attr]');
    attrElements.forEach(el => {
      const attrMap = el.getAttribute('data-i18n-attr');
      if (attrMap) {
        try {
          const attrs = JSON.parse(attrMap);
          Object.entries(attrs).forEach(([attr, key]) => {
            const value = getNestedValue(translationsObj, key);
            if (value !== undefined) {
              el.setAttribute(attr, value);
            }
          });
        } catch (e) {
          console.warn('i18n: Invalid data-i18n-attr JSON', attrMap);
        }
      }
    });

    // Update document language
    document.documentElement.lang = currentLang;

    // Update meta description
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && translationsObj.meta?.description) {
      metaDesc.setAttribute('content', translationsObj.meta.description);
    }

    // Update page title
    if (translationsObj.meta?.title) {
      document.title = translationsObj.meta.title;
    }
  }

  /**
   * Load translation file for a language
   */
  async function loadTranslations(lang) {
    try {
      const response = await fetch(`locales/${lang}.json`);
      if (!response.ok) {
        throw new Error(`Failed to load ${lang}.json: ${response.status}`);
      }
      translations[lang] = await response.json();
      return translations[lang];
    } catch (error) {
      console.error(`i18n: Failed to load translations for ${lang}:`, error);
      return null;
    }
  }

  /**
   * Initialize language switcher UI
   */
  function initLangSwitcher() {
    langSwitcherBtn = document.getElementById('lang-switcher');
    langSwitcherText = document.getElementById('lang-switcher-text');

    if (!langSwitcherBtn || !langSwitcherText) return;

    // Set initial text
    const t = translations[currentLang]?.langSwitcher;
    if (t) {
      langSwitcherText.textContent = t.currentLang;
      langSwitcherBtn.setAttribute('aria-label', t.ariaLabel);
    }

    // Click handler
    langSwitcherBtn.addEventListener('click', () => {
      const newLang = currentLang === 'fr' ? 'en' : 'fr';
      switchLanguage(newLang);
    });

    // Keyboard support
    langSwitcherBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const newLang = currentLang === 'fr' ? 'en' : 'fr';
        switchLanguage(newLang);
      }
    });
  }

  /**
   * Update language switcher UI
   */
  function updateLangSwitcher() {
    if (!langSwitcherBtn || !langSwitcherText) return;

    const t = translations[currentLang]?.langSwitcher;
    if (t) {
      langSwitcherText.textContent = t.currentLang;
      langSwitcherBtn.setAttribute('aria-label', t.ariaLabel);
    }
  }

  /**
   * Switch to a new language
   */
  async function switchLanguage(lang) {
    if (!SUPPORTED_LANGS.includes(lang) || lang === currentLang) return;

    currentLang = lang;

    // Load translations if not already loaded
    if (!translations[lang]) {
      await loadTranslations(lang);
    }

    // Apply translations
    if (translations[lang]) {
      applyTranslations(translations[lang]);
      updateLangSwitcher();

      // Persist preference
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch (e) {
        // Ignore localStorage errors (private browsing, etc.)
      }

      // Dispatch custom event for other scripts
      window.dispatchEvent(new CustomEvent('langchange', {
        detail: { lang: currentLang }
      }));
    }
  }

  /**
   * Detect initial language from:
   * 1. localStorage preference
   * 2. Browser navigator.language
   * 3. Default (French)
   */
  function detectInitialLanguage() {
    // Check localStorage
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && SUPPORTED_LANGS.includes(stored)) {
        return stored;
      }
    } catch (e) {
      // Ignore
    }

    // Check browser language
    const browserLang = navigator.language?.toLowerCase() || '';
    if (browserLang.startsWith('en')) return 'en';
    if (browserLang.startsWith('fr')) return 'fr';

    return DEFAULT_LANG;
  }

  /**
   * Initialize i18n system
   */
  async function init() {
    if (isInitialized) return;

    currentLang = detectInitialLanguage();

    // Load initial language
    await loadTranslations(currentLang);

    // Pre-load other language for faster switching
    const otherLang = currentLang === 'fr' ? 'en' : 'fr';
    loadTranslations(otherLang).catch(() => {});

    // Apply translations
    if (translations[currentLang]) {
      applyTranslations(translations[currentLang]);
    }

    // Initialize language switcher
    initLangSwitcher();

    isInitialized = true;

    // Dispatch ready event
    window.dispatchEvent(new CustomEvent('i18nready', {
      detail: { lang: currentLang }
    }));
  }

  // Public API
  return {
    init,
    switchLanguage,
    getCurrentLang: () => currentLang,
    getTranslations: (lang) => translations[lang],
    onReady: (callback) => {
      if (isInitialized) {
        callback(currentLang);
      } else {
        window.addEventListener('i18nready', (e) => callback(e.detail.lang), { once: true });
      }
    },
    onLangChange: (callback) => {
      window.addEventListener('langchange', (e) => callback(e.detail.lang));
    }
  };
})();

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => I18n.init());
} else {
  I18n.init();
}

// Export for module systems (optional)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = I18n;
}