(function() {
  var cfg = { mining: false, chopping: false, fishing: false, combat: false, spiderBoss: false, speed: 1, radius: 30, combatRange: 10, mount: false,   hitSpeed: 1, protectionMode: 0, autoHeal: false, strengthBuff: false, speedToggle: false, fakeMount: '', fakeAura: '', fakePet: '', fakeCape: '', fakeGlasses: '', fakeHat: '0', fakeTop: '0', fakePants: '0', fakeShoe: '0', fakeHatC: '', fakeTopC: '', fakePantsC: '', fakeShoeC: '', running: false };
  var st = { running: false, activeTask: null, stats: { mined: 0, chopped: 0, fished: 0 }, elapsed: 0 };
  var logs = [];
  var statusTimer = null;

  function $(id) { return document.getElementById(id); }

  function ui() {
    var running = st.running || cfg.running;
    $('toggle-mining').checked = cfg.mining;
    $('toggle-chopping').checked = cfg.chopping;
    $('toggle-fishing').checked = cfg.fishing;
    $('toggle-mount').checked = cfg.mount;
    $('toggle-combat').checked = cfg.combat;
    $('toggle-spider').checked = cfg.spiderBoss;
    $('toggle-speed').checked = cfg.speedToggle;
    $('fake-mount').value = cfg.fakeMount;
    $('fake-aura').value = cfg.fakeAura;
    $('fake-pet').value = cfg.fakePet;
    $('fake-cape').value = cfg.fakeCape;
    $('fake-glasses').value = cfg.fakeGlasses;
    $('fake-hat').value = cfg.fakeHat;
    $('fake-top').value = cfg.fakeTop;
    $('fake-pants').value = cfg.fakePants;
    $('fake-shoe').value = cfg.fakeShoe;
    if (cfg.fakeHatC) { try { $('fake-hatc').value = cfg.fakeHatC; } catch(e) {} }
    if (cfg.fakeTopC) { try { $('fake-topc').value = cfg.fakeTopC; } catch(e) {} }
    if (cfg.fakePantsC) { try { $('fake-pantsc').value = cfg.fakePantsC; } catch(e) {} }
    if (cfg.fakeShoeC) { try { $('fake-shoec').value = cfg.fakeShoeC; } catch(e) {} }
    $('toggle-heal').checked = cfg.autoHeal;
    $('toggle-strength').checked = cfg.strengthBuff;
    $('speed-slider').value = cfg.speed;
    $('radius-slider').value = cfg.radius;
    $('speed-value').textContent = cfg.speed.toFixed(1) + 'x';
    $('radius-value').textContent = '' + cfg.radius;
    $('combat-range-slider').value = cfg.combatRange;
    $('combat-range-value').textContent = '' + cfg.combatRange;
    $('hitspeed-slider').value = cfg.hitSpeed;
    $('hitspeed-value').textContent = cfg.hitSpeed.toFixed(1) + 'x';
    $('btn-start').disabled = running;
    $('btn-stop').disabled = !running;
    var protLabels = ['🔓 Off', '🛡️ Seguro', '👻 Discreto'];
    $('prot-status').textContent = protLabels[cfg.protectionMode] || 'Off';
    $('prot-status').style.color = cfg.protectionMode === 1 ? '#4ade80' : cfg.protectionMode === 2 ? '#9ca3af' : '#9ca3af';
    $('status-indicator').className = 'status-dot ' + (running ? 'running' : 'stopped');
    $('status-text').textContent = running ? 'Ejecutando' : 'Detenido';
    $('task-text').textContent = (running && st.activeTask) ? st.activeTask : '';
    var s = st.stats || {};
    $('stat-mined').textContent = '' + (s.mined || 0);
    $('stat-chopped').textContent = '' + (s.chopped || 0);
    $('stat-fished').textContent = '' + (s.fished || 0);
    var secs = Math.floor(st.elapsed || 0);
    var m = Math.floor(secs / 60);
    var s2 = secs % 60;
    $('stat-time').textContent = (m < 10 ? '0' : '') + m + ':' + (s2 < 10 ? '0' : '') + s2;
  }

  function send(action, extra, revertFn) {
    extra = extra || {};
    var data = { action: action, mining: cfg.mining, chopping: cfg.chopping, fishing: cfg.fishing, combat: cfg.combat, spiderBoss: cfg.spiderBoss, speed: cfg.speed, radius: cfg.radius,   combatRange: cfg.combatRange, mount: cfg.mount, hitSpeed: cfg.hitSpeed, protectionMode: cfg.protectionMode, autoHeal: cfg.autoHeal, strengthBuff: cfg.strengthBuff, speedToggle: cfg.speedToggle, fakeMount: cfg.fakeMount, fakeAura: cfg.fakeAura, fakePet: cfg.fakePet, fakeCape: cfg.fakeCape, fakeGlasses: cfg.fakeGlasses, fakeHat: cfg.fakeHat, fakeTop: cfg.fakeTop, fakePants: cfg.fakePants, fakeShoe: cfg.fakeShoe, fakeHatC: cfg.fakeHatC, fakeTopC: cfg.fakeTopC, fakePantsC: cfg.fakePantsC, fakeShoeC: cfg.fakeShoeC };
    for (var k in extra) { if (extra.hasOwnProperty(k)) data[k] = extra[k]; }
    chrome.storage.local.set({ pendingCommand: data });
    // Timeout 2s: si no hay respuesta, revierte el estado
    var cmdTimeout = setTimeout(function () {
      if (typeof revertFn === 'function') { revertFn(); }
      ui();
      log('Comando "' + action + '" sin respuesta, reintenta');
    }, 2000);
    // El próximo poll exitoso cancelará el timeout
    var checkDone = setInterval(function () {
      chrome.runtime.sendMessage({ type: 'get-automation-state' }, function (s) {
        if (s) { clearTimeout(cmdTimeout); clearInterval(checkDone); }
      });
    }, 500);
  }

  function start() {
    if (cfg.running) return;
    cfg.running = true;
    send('start', {}, function () { cfg.running = false; });
    log('Iniciado');
    ui();
    poll();
  }

  function stopIt() {
    cfg.running = false;
    send('stop', {}, function () { cfg.running = true; });
    log('Detenido');
    if (statusTimer) { clearInterval(statusTimer); statusTimer = null; }
    ui();
  }

  function poll() {
    if (statusTimer) clearInterval(statusTimer);
    statusTimer = setInterval(function() {
      try {
        chrome.runtime.sendMessage({ type: 'get-automation-state' }, function(s) {
          if (!s) return;
          st = s;
          if (s.log && s.log !== st._lastLog) { st._lastLog = s.log; log(s.log); }
          if (s._log && s._log !== st._lastLog) { st._lastLog = s._log; log(s._log); }
          ui();
          if (!s.running && s.started) { cfg.running = false; if (statusTimer) { clearInterval(statusTimer); statusTimer = null; } ui(); }
        });
      } catch(e) {}
    }, 1000);
  }

  function log(msg) {
    if (!msg) return;
    logs.push('[' + new Date().toLocaleTimeString() + '] ' + msg);
    if (logs.length > 50) logs.shift();
    var c = $('log-container');
    if (!c) return;
    if (logs.length === 0) { c.innerHTML = '<div class="log-empty">Esperando...</div>'; return; }
    var h = '';
    for (var i = 0; i < logs.length; i++) {
      h += '<div class="log-entry">' + logs[i].replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</div>';
    }
    c.innerHTML = h;
    c.scrollTop = c.scrollHeight;
  }

  function save() { try { chrome.storage.local.set({ automationConfig: cfg }); } catch(e) {} }
  function load() {
    try {
      chrome.storage.local.get('automationConfig', function(r) {
        if (r && r.automationConfig) {
          var c = r.automationConfig;
          if (c.mining !== undefined) cfg.mining = !!c.mining;
          if (c.chopping !== undefined) cfg.chopping = !!c.chopping;
          if (c.fishing !== undefined) cfg.fishing = !!c.fishing;
          if (c.combat !== undefined) cfg.combat = !!c.combat;
          if (c.spiderBoss !== undefined) cfg.spiderBoss = !!c.spiderBoss;
          if (c.speedToggle !== undefined) cfg.speedToggle = !!c.speedToggle;
          if (c.fakeMount !== undefined) cfg.fakeMount = c.fakeMount;
          if (c.fakeAura !== undefined) cfg.fakeAura = c.fakeAura;
          if (c.fakePet !== undefined) cfg.fakePet = c.fakePet;
          if (c.fakeCape !== undefined) cfg.fakeCape = c.fakeCape;
          if (c.fakeGlasses !== undefined) cfg.fakeGlasses = c.fakeGlasses;
          if (c.fakeHat !== undefined) cfg.fakeHat = c.fakeHat;
          if (c.fakeTop !== undefined) cfg.fakeTop = c.fakeTop;
          if (c.fakePants !== undefined) cfg.fakePants = c.fakePants;
          if (c.fakeShoe !== undefined) cfg.fakeShoe = c.fakeShoe;
          if (c.fakeHatC !== undefined) cfg.fakeHatC = c.fakeHatC;
          if (c.fakeTopC !== undefined) cfg.fakeTopC = c.fakeTopC;
          if (c.fakePantsC !== undefined) cfg.fakePantsC = c.fakePantsC;
          if (c.fakeShoeC !== undefined) cfg.fakeShoeC = c.fakeShoeC;
          if (c.autoHeal !== undefined) cfg.autoHeal = !!c.autoHeal;
          if (c.strengthBuff !== undefined) cfg.strengthBuff = !!c.strengthBuff;
          if (c.mount !== undefined) cfg.mount = !!c.mount;
          if (c.speed !== undefined) cfg.speed = Number(c.speed) || 1;
          if (c.radius !== undefined) cfg.radius = Number(c.radius) || 30;
          if (c.combatRange !== undefined) cfg.combatRange = Number(c.combatRange) || 10;
          if (c.protectionMode !== undefined) cfg.protectionMode = Number(c.protectionMode) || 0;
          if (c.hitSpeed !== undefined) cfg.hitSpeed = Number(c.hitSpeed) || 1;
        }
        send('config');
        updateStatus();
      });
    } catch(e) { updateStatus(); }
  }

  function updateStatus() {
    try {
      chrome.runtime.sendMessage({ type: 'get-automation-state' }, function(s) {
        if (s) { st = s; }
        ui();
      });
    } catch(e) { ui(); }
  }

  function b(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }

  b('toggle-mining', 'change', function() { cfg.mining = this.checked; save(); send('config'); });
  b('toggle-chopping', 'change', function() { cfg.chopping = this.checked; save(); send('config'); });
  b('toggle-fishing', 'change', function() { cfg.fishing = this.checked; save(); send('config'); });
  b('toggle-mount', 'change', function() { cfg.mount = this.checked; save(); send('config'); });
  b('toggle-combat', 'change', function() { cfg.combat = this.checked; save(); send('config'); });
  b('toggle-spider', 'change', function() { cfg.spiderBoss = this.checked; save(); send('config'); });
  b('toggle-speed', 'change', function() { cfg.speedToggle = this.checked; save(); send('config'); });
  b('toggle-heal', 'change', function() { cfg.autoHeal = this.checked; save(); try { localStorage.setItem('kintara_autoheal', cfg.autoHeal ? '1' : '0'); } catch(e) {} send('config'); });
  b('toggle-strength', 'change', function() { cfg.strengthBuff = this.checked; save(); send('config'); });
  b('speed-slider', 'input', function() { cfg.speed = parseFloat(this.value); $('speed-value').textContent = cfg.speed.toFixed(1) + 'x'; save(); send('config'); });
  b('radius-slider', 'input', function() { cfg.radius = parseInt(this.value, 10); $('radius-value').textContent = '' + cfg.radius; save(); send('config'); });
  b('combat-range-slider', 'input', function() { cfg.combatRange = parseInt(this.value, 10); $('combat-range-value').textContent = '' + cfg.combatRange; save(); send('config'); });
  b('hitspeed-slider', 'input', function() { cfg.hitSpeed = parseFloat(this.value); $('hitspeed-value').textContent = cfg.hitSpeed.toFixed(1) + 'x'; save(); send('config'); });
  b('btn-start', 'click', start);
  b('btn-stop', 'click', stopIt);
  b('btn-telestrike', 'click', function() { send('telestrike'); log('⚔️ TeleStrike'); });
  b('btn-bank', 'click', function() { send('bank'); log('🏦 Caminando al banco...'); });
  b('btn-goto', 'click', function() { var r = $('realm-select').value; send('goto', {realm: r}); log('🌍 Yendo a ' + r + '...'); });
  b('btn-prot-off', 'click', function() { cfg.protectionMode = 0; save(); send('config'); log('🔓 Protección Off'); ui(); });
  b('btn-prot-safe', 'click', function() { cfg.protectionMode = 1; save(); send('config'); log('🛡️ Protección Seguro'); ui(); });
  b('btn-prot-stealth', 'click', function() { cfg.protectionMode = 2; save(); send('config'); log('👻 Protección Discreto'); ui(); });
  b('btn-shovel', 'click', function() { send('shovel'); log('🪤 Toggle shovel...'); });
  b('btn-mp-buy', 'click', function() {
    var item = $('mp-item-select').value || $('mp-item-custom').value.trim();
    if (!item) { log('❌ Select or type an item'); return; }
    var maxPrice = parseFloat($('mp-max-price').value) || 0;
    var minQty = parseInt($('mp-min-qty').value) || 1;
    send('buytoken', {itemType: item, maxPrice: maxPrice, minQty: minQty});
    log('🛒 Buying ' + item + ' via token...');
  });
  b('btn-mp-stop', 'click', function() { send('stoptokenbuy'); log('⏹ Stopping token buy...'); });
  b('btn-gold', 'click', function() { send('buygold'); log('🏅 Comprando oro...'); });
  b('btn-stopgold', 'click', function() { send('stopgold'); log('⏹ Deteniendo compra...'); });
  b('btn-tp', 'click', function() {
    var realm = $('realm-select').value;
    var input = $('tp-input').value.trim();
    var parts = input.split(',');
    if (parts.length === 2) {
      var c = parseInt(parts[0], 10);
      var r = parseInt(parts[1], 10);
      if (Number.isFinite(c) && Number.isFinite(r)) {
        send('tprealm', { realm: realm, col: c, row: r });
        log('📌 TP to ' + realm + ' ' + c + ',' + r);
      }
    }
  });
  function sendFakes() { send('fakes'); }
  b('fake-mount', 'change', function() { cfg.fakeMount = this.value; save(); sendFakes(); });
  b('fake-aura', 'change', function() { cfg.fakeAura = this.value; save(); sendFakes(); });
  b('fake-pet', 'change', function() { cfg.fakePet = this.value; save(); sendFakes(); });
  b('fake-cape', 'change', function() { cfg.fakeCape = this.value; save(); sendFakes(); });
  b('fake-glasses', 'change', function() { cfg.fakeGlasses = this.value; save(); sendFakes(); });
  b('fake-hat', 'change', function() { cfg.fakeHat = this.value; save(); sendFakes(); });
  b('fake-top', 'change', function() { cfg.fakeTop = this.value; save(); sendFakes(); });
  b('fake-pants', 'change', function() { cfg.fakePants = this.value; save(); sendFakes(); });
  b('fake-shoe', 'change', function() { cfg.fakeShoe = this.value; save(); sendFakes(); });
  b('fake-hatc', 'change', function() { cfg.fakeHatC = this.value; save(); sendFakes(); });
  b('fake-topc', 'change', function() { cfg.fakeTopC = this.value; save(); sendFakes(); });
  b('fake-pantsc', 'change', function() { cfg.fakePantsC = this.value; save(); sendFakes(); });
  b('fake-shoec', 'change', function() { cfg.fakeShoeC = this.value; save(); sendFakes(); });

  load();
  ui();

  // Captcha input handling
  function checkCaptcha() {
    chrome.storage.local.get('captchaPending', function (r) {
      var el = $('captcha-section');
      if (r && r.captchaPending) {
        if (el) el.style.display = '';
      } else {
        if (el) el.style.display = 'none';
      }
    });
    setTimeout(checkCaptcha, 1000);
  }
  checkCaptcha();

  $('btn-captcha').addEventListener('click', function () {
    var answer = $('captcha-input').value.trim().toUpperCase();
    if (!answer) return;
    chrome.storage.local.get('captchaPending', function (r) {
      if (!r || !r.captchaPending || !r.captchaPending.id) return;
      chrome.storage.local.set({ pendingCommand: { action: 'captcha_answer', id: r.captchaPending.id, answer: answer } });
      $('captcha-input').value = '';
      log('📝 Captcha answer sent: ' + answer);
    });
  });
})();

