/* الجسر مع تطبيق أندرويد (BBNative). في المتصفح العادي لا يوجد جسر ويبقى BB.Native = null */
(function (BB) {
  'use strict';
  const N = window.BBNative;
  if (!N) { BB.Native = null; return; }
  let seq = 0; const cbs = {};
  window.__bbCb = (id, ok, data) => { const c = cbs[id]; if (!c) return; delete cbs[id]; ok ? c.res(data) : c.rej(new Error(data || 'error')); };
  window.__bbProgress = (id, done, total) => { const c = cbs[id]; if (c && c.prog) c.prog(done, total); };
  const call = (fn, args, prog) => new Promise((res, rej) => {
    const id = 'c' + (++seq); cbs[id] = {res, rej, prog};
    try { N[fn].apply(N, [id].concat(args)); } catch (e) { delete cbs[id]; rej(e); }
  });
  let info = {};
  try { info = JSON.parse(N.info()); } catch (e) { info = {}; }
  const safe = f => { try { f(); } catch (e) {} };
  BB.Native = {
    info,
    check: () => call('check', []).then(t => JSON.parse(t)),
    applyContent: (ver, files, sha, prog) => call('applyContent', [ver, files, sha], prog),
    installApk: (url, sha, prog) => call('installApk', [url, sha], prog),
    reload: () => safe(() => N.reload()),
    bootOk: () => safe(() => N.bootOk()),
    vibrate: ms => safe(() => N.vibrate(ms | 0)),
    keepAwake: on => safe(() => N.keepAwake(!!on)),
    openSite: () => safe(() => N.openSite())
  };
})(window.BB);
