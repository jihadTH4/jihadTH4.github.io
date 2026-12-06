(function () {
  var cfg = window.IWAA_SITE || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  // download card: reads the same signed manifest the program itself uses
  function size(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' ميغابايت' : Math.round(n / 1024) + ' كيلوبايت'; }
  fetch('version.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
    var w = v.windows || {};
    if (!w.url) throw new Error('no windows package');
    document.querySelectorAll('[data-dl]').forEach(function (a) { a.href = w.url; a.removeAttribute('aria-disabled'); });
    var el = $('#dl-ver'); if (el) el.textContent = 'الإصدار ' + v.version + (v.date ? ' — ' + v.date : '') + (w.size ? ' — ' + size(w.size) : '');
    var n = $('#dl-notes'); if (n && v.notes) n.textContent = v.notes;
  }).catch(function () {
    var el = $('#dl-ver'); if (el) el.textContent = 'تعذر قراءة معلومات الإصدار الآن. حدّث الصفحة بعد قليل.';
  });
  // contact details the owner typed in config.js
  var c = $('#contact');
  if (c) {
    var h = '';
    if (cfg.supportEmail) h += '<a href="mailto:' + cfg.supportEmail + '">' + cfg.supportEmail + '</a>';
    if (cfg.supportWhatsapp) h += '<a href="https://wa.me/' + cfg.supportWhatsapp.replace(/\D/g, '') + '">واتساب: ' + cfg.supportWhatsapp + '</a>';
    if (cfg.supportHours) h += '<span>' + cfg.supportHours + '</span>';
    c.innerHTML = h || '<span>بيانات التواصل ستُضاف قريباً.</span>';
  }
  // screenshots open large
  var lb = $('#lb');
  document.querySelectorAll('.gallery figure').forEach(function (f) {
    f.addEventListener('click', function () { $('img', lb).src = $('img', f).src; lb.classList.add('on'); });
  });
  if (lb) lb.addEventListener('click', function () { lb.classList.remove('on'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lb) lb.classList.remove('on'); });
})();
