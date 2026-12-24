(function () {
  var JOIN_TIMEOUT_MS = 45000;
  var statusEl = document.getElementById('status');
  var started = false;
  var joinTimer = 0;

  window.addEventListener('error', function (event) {
    if (!started) return;
    fail(event.message || 'The classroom hit a script error.');
  });
  window.addEventListener('unhandledrejection', function (event) {
    if (!started) return;
    fail(zoomErrorMessage(event.reason));
  });

  function setStatus(text) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.textContent = text;
  }

  function hideStatus() {
    if (statusEl) statusEl.hidden = true;
  }

  function post(type, message) {
    var payload = { type: type, message: message || '' };
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, window.location.origin);
      }
    } catch (err) {}
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    } catch (err) {}
  }

  function zoomErrorMessage(err) {
    if (err && typeof err === 'object') {
      if (err.errorCode === 3712 || err.errorCode === 3705) {
        return 'Zoom rejected the join signature. Check ZOOM_SDK_KEY / ZOOM_SDK_SECRET (Meeting SDK app) on the API.';
      }
      var text = err.errorMessage || err.reason || err.message;
      if (text) return err.errorCode ? text + ' (Zoom ' + err.errorCode + ')' : text;
    }
    if (typeof err === 'string' && err.trim()) return err;
    return 'Could not open the classroom. Please try again.';
  }

  function fail(text) {
    window.clearTimeout(joinTimer);
    setStatus(text);
    post('zoom-error', text);
  }

  function currentZoomUser(payload) {
    if (!payload || typeof payload !== 'object') return {};
    var root = payload;
    var user =
      (root.result && root.result.currentUser) ||
      root.currentUser ||
      root.result ||
      root;
    return { userId: user.userId, userName: user.userName };
  }

  function showAssignedHostName(hostName, attempt) {
    var wanted = String(hostName || '').trim();
    if (!wanted || !window.ZoomMtg) return;
    window.ZoomMtg.getCurrentUser({
      success: function (payload) {
        var current = currentZoomUser(payload);
        if (!current.userId || !current.userName) {
          if (attempt < 6) window.setTimeout(function () { showAssignedHostName(wanted, attempt + 1); }, 700);
          return;
        }
        if (String(current.userName).trim() === wanted) return;
        window.ZoomMtg.rename({
          userId: current.userId,
          oldName: current.userName,
          newName: wanted,
          error: function () {
            if (attempt < 6) window.setTimeout(function () { showAssignedHostName(wanted, attempt + 1); }, 900);
          },
        });
      },
      error: function () {
        if (attempt < 6) window.setTimeout(function () { showAssignedHostName(wanted, attempt + 1); }, 700);
      },
    });
  }

  function readStoredConfig() {
    try {
      var raw = sessionStorage.getItem('proassist-zoom-join');
      if (!raw) return null;
      sessionStorage.removeItem('proassist-zoom-join');
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function joinMeeting(config) {
    if (started) return;
    started = true;
    if (!window.ZoomMtg) {
      fail('The classroom files did not load. Reload and try again.');
      return;
    }
    if (!config || !config.sdkKey || !config.signature || !config.meetingNumber) {
      fail('In-app class is not set up yet: the API needs ZOOM_SDK_KEY and ZOOM_SDK_SECRET (Zoom Meeting SDK app).');
      return;
    }

    var meetingNumber = String(config.meetingNumber).replace(/\D/g, '');
    var isHost = config.role === 'host' && Boolean(String(config.zak || '').trim());
    var ZoomMtg = window.ZoomMtg;

    joinTimer = window.setTimeout(function () {
      fail('The class screen stayed blank. Reload the page and join again.');
    }, JOIN_TIMEOUT_MS);

    try {
      setStatus('Loading classroom files…');
      ZoomMtg.setZoomJSLib('/zoom-sdk/lib', '/av');
      ZoomMtg.preLoadWasm();
      ZoomMtg.prepareWebSDK();
    } catch (err) {
      fail(zoomErrorMessage(err));
      return;
    }

    function markLive() {
      window.clearTimeout(joinTimer);
      hideStatus();
      post('zoom-live');
      if (isHost) showAssignedHostName(config.hostDisplayName || config.userName, 0);
    }

    function start() {
      setStatus('Starting the meeting…');
      hideStatus();
      var joined = false;
      function onJoined() {
        if (joined) return;
        joined = true;
        markLive();
      }
      try {
        var initStartedJoin = false;
        function joinAfterInit() {
          if (initStartedJoin) return;
          initStartedJoin = true;
          var joinResult = ZoomMtg.join({
            sdkKey: config.sdkKey,
            signature: config.signature,
            meetingNumber: meetingNumber,
            passWord: config.password || '',
            userName:
              (isHost ? String(config.hostDisplayName || '').trim() : '') ||
              String(config.userName || '').trim() ||
              (isHost ? 'Host' : 'Guest'),
            ...(config.userEmail ? { userEmail: config.userEmail } : {}),
            ...(isHost ? { zak: String(config.zak).trim() } : {}),
            success: onJoined,
            error: function (err) {
              fail(zoomErrorMessage(err));
            },
          });
          if (joinResult && typeof joinResult.then === 'function') {
            joinResult.then(onJoined).catch(function (err) {
              fail(zoomErrorMessage(err));
            });
          }
        }
        var initResult = ZoomMtg.init({
          leaveUrl: config.leaveUrl || window.location.href,
          patchJsMedia: true,
          leaveOnPageUnload: true,
          disableInvite: true,
          disablePreview: true,
          defaultView: 'speaker',
          disableCORP: !window.crossOriginIsolated,
          meetingInfo: isHost
            ? ['topic', 'host', 'mn', 'pwd', 'participant']
            : ['topic', 'host', 'participant'],
          success: joinAfterInit,
          error: function (err) {
            fail(zoomErrorMessage(err));
          },
        });
        if (initResult && typeof initResult.then === 'function') {
          initResult.then(joinAfterInit).catch(function (err) {
            fail(zoomErrorMessage(err));
          });
        }
      } catch (err) {
        fail(zoomErrorMessage(err));
      }
    }

    start();
  }

  if (new URLSearchParams(window.location.search).get('left') === '1') {
    setStatus('You have left the class.');
    post('zoom-leave');
    return;
  }

  var injected = window.__PROASSIST_ZOOM_JOIN__ || readStoredConfig();
  if (injected && injected.meetingNumber) {
    joinMeeting(injected);
  } else {
    post('zoom-ready');
    window.setTimeout(function () {
      if (!started) fail('Open this class from ProAssist to join.');
    }, 8000);
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin) return;
    var data = event.data;
    if (!data || data.type !== 'proassist-zoom-join' || !data.config) return;
    joinMeeting(data.config);
  });
})();
