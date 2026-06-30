(function() {
  var RECIPE = { wood: 2500, stone: 1500, coal: 700, cooked: 30 };
  var LABELS = { wood: '\uD83E\uDEB5 Madera', stone: '\uD83E\uDEA8 Piedra', coal: '\uD83D\uDD25 Carb\u00F3n', cooked: '\uD83D\uDC1F Pescado coc' };

  // Build panel
  var el = document.createElement('div');
  el.id = 'kgc-panel';
  el.innerHTML = '<div id="kgc-head">\uD83C\uDFC5 Gold Calc</div><div id="kgc-body"><div id="kgc-resources"></div><div id="kgc-input-row"><input id="kgc-input" type="number" min="1" value="1" placeholder="Oro"><button id="kgc-btn">Calc</button></div><div id="kgc-result"></div></div>';
  Object.assign(el.style, {
     position:'fixed', left:'0', top:'25vh', width:'260px', zIndex:'9999',
    fontFamily:'system-ui,sans-serif', fontSize:'11px', color:'#e2e6ed',
    background:'rgba(15,17,23,0.96)', borderRadius:'0 8px 8px 0',
    padding:'8px', pointerEvents:'none', boxShadow:'2px 0 8px rgba(0,0,0,0.3)',
    borderRight:'1px solid #252a36'
  });
  document.body.appendChild(el);

  var headEl = document.getElementById('kgc-head');
  headEl.innerHTML = '\uD83C\uDFC5 Gold Calc <span id="kgc-minim" style="cursor:pointer;margin-left:4px;font-size:16px;color:#6b7280;pointerEvents:auto">\u2212</span>';
  Object.assign(headEl.style, { fontWeight:'700', marginBottom:'6px', color:'#fbbf24', fontSize:'12px', cursor:'pointer', pointerEvents:'auto' });

  var bodyEl = document.getElementById('kgc-body');
  var resEl = document.getElementById('kgc-resources');
  var resInput = document.getElementById('kgc-input');
  var btnEl = document.getElementById('kgc-btn');
  var resultEl = document.getElementById('kgc-result');

  Object.assign(btnEl.style, {
    pointerEvents:'auto', cursor:'pointer', background:'#2563eb', color:'#fff',
    border:'none', borderRadius:'4px', padding:'4px 8px', fontSize:'11px', fontWeight:'600',
    marginLeft:'4px'
  });
  Object.assign(resInput.style, {
    width:'60px', padding:'4px', borderRadius:'4px', background:'#0c0f17',
    color:'#e2e6ed', border:'1px solid #38445a', fontSize:'11px', textAlign:'center',
    pointerEvents:'auto'
  });
  Object.assign(document.getElementById('kgc-input-row').style, {
    display:'flex', alignItems:'center', gap:'4px', marginTop:'6px'
  });

  var hidden = false;
  headEl.onclick = function() {
    hidden = !hidden; bodyEl.style.display = hidden ? 'none' : '';
    document.getElementById('kgc-minim').textContent = hidden ? '+' : '\u2212';
  };

  function fmt(n) { if (n >= 1000000) return (n/1000000).toFixed(1)+'M'; if (n >= 1000) return (n/1000).toFixed(1)+'k'; return String(n); }
  function fmtFull(n) { return n.toLocaleString(); }

  var lastData = { wood:0, stone:0, coal:0, cooked:0 };
  var lastGold = 1;

  function getData() {
    try {
      var raw = document.documentElement.dataset.kgc;
      return raw ? JSON.parse(raw) : null;
    } catch(e) { return null; }
  }

  function update() {
    var d = getData();
    if (!d) { setTimeout(update, 1000); return; }
    lastData = d;

    var gold = parseInt(resInput.value) || 1;
    lastGold = gold;

    var h = '';
    for (var k in RECIPE) {
      var have = d[k] || 0;
      var totalNeeded = RECIPE[k] * gold;
      var falta = Math.max(0, totalNeeded - have);
      var pct = totalNeeded > 0 ? Math.min(100, Math.round(have / totalNeeded * 100)) : 0;
      h += '<div style="margin:3px 0;font-size:12px">' + LABELS[k] + ': <b>' + fmtFull(have) + '</b> / ' + fmtFull(totalNeeded) + ' (' + pct + '%) <span style="color:' + (falta > 0 ? '#ef4444' : '#22c55e') + '">' + (falta > 0 ? 'faltan ' + fmtFull(falta) : 'completo') + '</span></div>';
    }
    resEl.innerHTML = h;

    if (gold > 0) {
      var h2 = '<div style="border-top:1px solid #252a36;margin-top:6px;padding-top:4px;font-weight:600;color:#fbbf24">Total faltante para ' + fmtFull(gold) + ' oro:</div>';
      for (var k in RECIPE) {
        var total = RECIPE[k] * gold;
        var have = d[k] || 0;
        var falta = Math.max(0, total - have);
        h2 += '<div style="margin:2px 0;font-size:10px">' + LABELS[k] + ': ' + (falta > 0 ? '<span style="color:#ef4444">faltan ' + fmtFull(falta) + '</span>' : '<span style="color:#22c55e">completo</span>') + '</div>';
      }
      resultEl.innerHTML = h2;
    }

    setTimeout(update, 3000);
  }

  btnEl.onclick = function() { update(); };
  resInput.onchange = function() { update(); };
  resInput.oninput = function() { update(); };

  setTimeout(update, 2000);
})();
