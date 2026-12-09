/* eslint-disable */
/**
 * Tracker.js — UTM Attribution SDK
 *
 * Flow:
 *   1. Script loads on gtwy.ai → checks URL for utm_source
 *   2. If utm_source found → generates session_id, stores in cookies with domain=.gtwy.ai
 *      (cookies are accessible on both gtwy.ai and app.gtwy.ai)
 *   3. When identify() called on app.gtwy.ai → reads cookies, logs userDetails to console
 *      (API integration pending)
 *   4. Clears cookies (attribution complete)
 *   5. Next UTM visit → new session_id, cycle repeats
 *
 * Usage:
 *   <script src="/tracker.js"></script>
 *
 *   // Later, when user logs in (on app.gtwy.ai):
 *   Tracker.identify({ userId: "123", email: "user@email.com" })
 */
(function () {
    'use strict';

    var COOKIE_SESSION_ID = '_trk_session_id';
    var COOKIE_REFERRAL_ID = '_trk_referral_id';
    var COOKIE_LAST_CLICK_URL = '_trk_last_click_url';
    var COOKIE_EXPIRY_DAYS = 30;
    var _cookieDomain = '';
    var _lastTrackedUrl = '';

    function uuid() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            var r = (Math.random() * 16) | 0;
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
        });
    }

    function getDeviceType() {
        if (typeof navigator === 'undefined') return 'desktop';
        var ua = navigator.userAgent || '';
        if (/ipad/i.test(ua) || ( /android/i.test(ua) && !/mobi/i.test(ua) )) {
            return 'tablet';
        }
        if (/iphone|ipod/i.test(ua) || /mobi/i.test(ua)) {
            return 'mobile';
        }
        return 'desktop';
    }

    function getBrowser() {
        if (typeof navigator === 'undefined') return 'other';
        var ua = navigator.userAgent || '';
        if (/edg/i.test(ua)) return 'Edge';
        if (/opr|opera/i.test(ua)) return 'Opera';
        if (/chrome|crios/i.test(ua)) return 'Chrome';
        if (/firefox|fxios/i.test(ua)) return 'Firefox';
        if (/safari/i.test(ua)) return 'Safari';
        if (/msie|trident/i.test(ua)) return 'IE';
        return 'other';
    }

    function getOS() {
        if (typeof navigator === 'undefined') return 'other';
        var ua = navigator.userAgent || '';
        if (/windows/i.test(ua)) return 'Windows';
        if (/macintosh|mac os x/i.test(ua)) return 'macOS';
        if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
        if (/android/i.test(ua)) return 'Android';
        if (/linux/i.test(ua)) return 'Linux';
        return 'other';
    }

    function getParam(name) {
        try {
            return new URLSearchParams(window.location.search).get(name);
        } catch (e) {
            return null;
        }
    }

    function setCookie(name, value, days) {
        var expires = '';
        if (days) {
            var date = new Date();
            date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
            expires = '; expires=' + date.toUTCString();
        }
        document.cookie = name + '=' + encodeURIComponent(value) + expires +
            '; path=/' +
            (_cookieDomain ? '; domain=' + _cookieDomain : '') +
            '; SameSite=Lax';
    }

    function getCookie(name) {
        var nameEQ = name + '=';
        var cookies = document.cookie.split(';');
        for (var i = 0; i < cookies.length; i++) {
            var c = cookies[i].trim();
            if (c.indexOf(nameEQ) === 0) {
                return decodeURIComponent(c.substring(nameEQ.length));
            }
        }
        return null;
    }

    function deleteCookie(name) {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 UTC' +
            '; path=/' +
            (_cookieDomain ? '; domain=' + _cookieDomain : '') +
            '; SameSite=Lax';
    }

    function init() {
        console.log('[Tracker] init() called');
        var hostname = window.location.hostname;
        if (hostname && hostname !== 'localhost') {
            var parts = hostname.split('.');
            _cookieDomain = parts.length > 2
                ? '.' + parts.slice(-2).join('.')
                : '.' + hostname;
        }

        var referralId = getParam('ref') || getParam('ref_id');
        if (referralId) {
            var existingReferral = getCookie(COOKIE_REFERRAL_ID);
            var existingSession = getCookie(COOKIE_SESSION_ID);
            if (existingReferral === referralId && existingSession) {
                console.log('[Tracker] Same referral ID already active in session. Skipping init.');
                return;
            }
            var sessionId = uuid();
            setCookie(COOKIE_SESSION_ID, sessionId, COOKIE_EXPIRY_DAYS);
            setCookie(COOKIE_REFERRAL_ID, referralId, COOKIE_EXPIRY_DAYS);
            return;
        }

        var existingSession = getCookie(COOKIE_SESSION_ID);
        if (existingSession) {
            return;
        }
    }

    function identify(params) {
        console.log('[Tracker] identify() called with params:', params);
        if (!params || !params.customer_id) {
            console.warn('[Tracker] identify() requires at least a customer_id.');
            return;
        }

        var sessionId = getCookie(COOKIE_SESSION_ID);
        var referralId = getCookie(COOKIE_REFERRAL_ID);
        if (!sessionId) {
            return;
        }

        var payload = {
            customer_id: String(params.customer_id),
            email: params.email || null,
            full_name: params.fullName || null,
            status: params.status || 'active',
            referral_id: referralId
        };
     if(sessionId && referralId){
      fetch('https://apiref.hostnsoft.com/api/v1/webhooks/customer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Api-Key': referralId },
            body: JSON.stringify(payload)
        })
            .then(function (res) {
                if (!res.ok) throw new Error('API responded with ' + res.status);
                deleteCookie(COOKIE_SESSION_ID);
                deleteCookie(COOKIE_REFERRAL_ID);
                deleteCookie(COOKIE_LAST_CLICK_URL);
                return res.json();
            })
            .catch(function (err) {
                console.error('[Tracker] identify() API call failed:', err.message);
            });
        }
     }

    function getParamFromUrl(url, name) {
        try {
            var urlObj = new URL(url);
            return urlObj.searchParams.get(name);
        } catch (e) {
            try {
                var match = RegExp('[?&]' + name + '=([^&]*)').exec(url);
                return match && decodeURIComponent(match[1].replace(/\+/g, ' '));
            } catch (err) {
                return null;
            }
        }
    }

    function getRefId(data, url) {
        var dataVal = data ? (data.ref_id || data.referral_id) : '';
        if (dataVal) return dataVal;

        var cookieVal = getCookie(COOKIE_REFERRAL_ID);
        if (cookieVal) return cookieVal;

        if (url) {
            var urlRef = getParamFromUrl(url, 'ref') || getParamFromUrl(url, 'ref_id');
            if (urlRef) return urlRef;
        }

        return getParam('ref') || getParam('ref_id') || '';
    }

    function trackClick(apiKeyOrData, optionalData) {
        var apiKey = '';
        var data = {};

        if (typeof apiKeyOrData === 'string') {
            apiKey = apiKeyOrData;
            data = optionalData || {};
        } else if (apiKeyOrData && typeof apiKeyOrData === 'object') {
            data = apiKeyOrData;
            apiKey = data.apiKey || data.api_key || data['x-api-key'] || '';
        }

        if (!apiKey) {
            apiKey = getRefId(data, data.landing_url || (typeof window !== 'undefined' ? window.location.href : ''));
        }

        if (!apiKey) {
            console.warn('[Tracker] trackClick() requires an API key or ref_id.');
            return Promise.reject(new Error('API key or ref_id is required'));
        }

        var urlToParse = data.landing_url || (typeof window !== 'undefined' ? window.location.href : '');

        if (urlToParse && getCookie(COOKIE_LAST_CLICK_URL) === urlToParse) {
            console.log('[Tracker] Click already tracked for this URL. Skipping trackClick.');
            return Promise.resolve({ skipped: true, reason: 'Already tracked for this URL' });
        }

        var utmSource = getParamFromUrl(urlToParse, 'utm_source') || data.utm_source;
        var utmMedium = getParamFromUrl(urlToParse, 'utm_medium') || data.utm_medium;
        var utmCampaign = getParamFromUrl(urlToParse, 'utm_campaign') || data.utm_campaign;
        var utmTerm = getParamFromUrl(urlToParse, 'utm_term') || data.utm_term;
        var utmContent = getParamFromUrl(urlToParse, 'utm_content') || data.utm_content;

        var payload = {
            ip_address: data.ip_address || null,
            user_agent: data.user_agent || (typeof navigator !== 'undefined' ? navigator.userAgent : null),
            referrer_url: data.referrer_url || (typeof document !== 'undefined' ? document.referrer : null),
            landing_url: urlToParse || null,
            country_code: data.country_code || null,
            device_type: data.device_type || getDeviceType(),
            browser: data.browser || getBrowser(),
            os: data.os || getOS()
        };

        if (utmSource) payload.utm_source = utmSource;
        if (utmMedium) payload.utm_medium = utmMedium;
        if (utmCampaign) payload.utm_campaign = utmCampaign;
        if (utmTerm) payload.utm_term = utmTerm;
        if (utmContent) payload.utm_content = utmContent;

        if (utmSource || utmMedium || utmCampaign || utmTerm || utmContent) {
            payload.utm_params = {
                utm_source: utmSource || null,
                utm_medium: utmMedium || null,
                utm_campaign: utmCampaign || null,
                utm_term: utmTerm || null,
                utm_content: utmContent || null
            };
        }

        for (var key in data) {
            if (data.hasOwnProperty(key) && key !== 'apiKey' && key !== 'api_key' && key !== 'x-api-key') {
                payload[key] = data[key];
            }
        }
        return fetch('https://apiref.hostnsoft.com/api/v1/webhooks/click', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Api-Key': apiKey
            },
            body: JSON.stringify(payload)
        })
            .then(function (res) {
                if (!res.ok) throw new Error('API responded with ' + res.status);
                if (urlToParse) {
                    setCookie(COOKIE_LAST_CLICK_URL, urlToParse, COOKIE_EXPIRY_DAYS);
                }
                return res.json();
            })
            .catch(function (err) {
                console.error('[Tracker] we() API call failed:', err.message);
                throw err;
            });
    }

    window.Tracker = {
        identify: identify,
        trackClick: trackClick,
        _getSessionId: function () { return getCookie(COOKIE_SESSION_ID); },
        _getReferralId: function () { return getCookie(COOKIE_REFERRAL_ID); }
    };

    function autoTrack() {
        if (typeof window === 'undefined') return;
        var currentUrl = window.location.href;
        if (currentUrl === _lastTrackedUrl) {
            return;
        }

        var hasRef = getParam('ref') || getParam('ref_id');
        var hasUtm = getParam('utm_source') || getParam('utm_medium') || getParam('utm_campaign') || getParam('utm_term') || getParam('utm_content');

        if (hasRef || (hasUtm && getCookie(COOKIE_REFERRAL_ID))) {
            var referralId = getParam('ref') || getParam('ref_id');
            var existingReferral = getCookie(COOKIE_REFERRAL_ID);
            var existingSession = getCookie(COOKIE_SESSION_ID);
            if (referralId && existingReferral === referralId && existingSession) {
                console.log('[Tracker] Same referral ID already active in session. Skipping autoTrack click.');
            }

            _lastTrackedUrl = currentUrl;
            trackClick().catch(function (err) {
                console.warn('[Tracker] Auto-track click failed:', err.message);
            });
        }
    }

    function setupListeners() {
        if (typeof window === 'undefined') return;

        // Hook History API for SPA tracking
        if (window.history) {
            var originalPushState = window.history.pushState;
            if (originalPushState) {
                window.history.pushState = function () {
                    originalPushState.apply(this, arguments);
                    init();
                    autoTrack();
                };
            }

            var originalReplaceState = window.history.replaceState;
            if (originalReplaceState) {
                window.history.replaceState = function () {
                    originalReplaceState.apply(this, arguments);
                    init();
                    autoTrack();
                };
            }
        }

        window.addEventListener('popstate', function () {
            init();
            autoTrack();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            init();
            setupListeners();
            autoTrack();
        });
    } else {
        init();
        setupListeners();
        autoTrack();
    }
})();
