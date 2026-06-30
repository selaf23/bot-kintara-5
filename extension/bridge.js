(function () {
  var B = window.__kintaraBridge = {};

  B.sendHarvestHit = sendHarvestHit;
  B.cancelMining = cancelMining;
  B.cancelChopping = cancelChopping;
  B.cancelPondFishingIfActive = cancelPondFishingIfActive;
  B.beginPondFishingAtTile = beginPondFishingAtTile;
  B.getActiveFishableWaterCells = getActiveFishableWaterCells;
  B.getEquippedItemType = getEquippedItemType;
  B.setEquippedHotbarSlot = setEquippedHotbarSlot;
  B.findPath = findPath;
  B.stepToNext = stepToNext;
  B.stopWalkClearPath = stopWalkClearPath;
  B.harvestHitsForRock = harvestHitsForRock;
  B.harvestHitsForTree = harvestHitsForTree;
  B.harvestYieldForKind = harvestYieldForKind;
  B.getPathfindingBlockedSet = getPathfindingBlockedSet;
  B.pondTileIsFishableFromPlayer = pondTileIsFishableFromPlayer;
  B.MINE_ROCK_SWING_PERIOD = MINE_ROCK_SWING_PERIOD;
  B.CHOP_TREE_SWING_PERIOD = CHOP_TREE_SWING_PERIOD;
  B.hotbarSlots = hotbarSlots;
  B.mountSlots = mountSlots;
  B.inventorySlots = inventorySlots;
  B.tilePath = tilePath;
  B.worldRockMap = worldRockMap;
  B.worldTreeMap = worldTreeMap;
  B.wildRockMap = wildRockMap;
  B.wildTreeMap = wildTreeMap;
  B.pondRockMap = pondRockMap;
  B.pondTreeMap = pondTreeMap;
  B.eldergroveRockMap = eldergroveRockMap;
  B.eldergroveTreeMap = eldergroveTreeMap;
  B.frostmereRockMap = frostmereRockMap;
  B.frostmereTreeMap = frostmereTreeMap;
  B.faceRemotePlayer = faceRemotePlayer;
  B.openPlayerInteractPopup = openPlayerInteractPopup;
  B.executeSwordStrike = executeSwordStrike;
  B.tryTradeMerchantBundleForGold = tryTradeMerchantBundleForGold;
  B.merchantGoldTradeEnabledFromServer = merchantGoldTradeEnabledFromServer;
  B.merchantGoldCampaign = merchantGoldCampaign;
  B.bankStorageSlots = bankStorageSlots;
  B.countResourceInSlots = countResourceInSlots;
  B.openDialogue = openDialogue;
  B.merchantDialogueStepKey = merchantDialogueStepKey;

  function g(n, fn) {
    Object.defineProperty(B, n, { get: fn, enumerable: true, configurable: true });
  }
  g('miningState', function () { return miningState; });
  g('gameState', function () { return gameState; });
  g('charCol', function () { return charCol; });
  g('charRow', function () { return charRow; });
  g('moving', function () { return moving; });

  B.tileToScreen = function (col, row) {
    try {
      var v = new THREE.Vector3(gridOffX + Number(col), TILE_THICKNESS / 2, gridOffZ + Number(row));
      v.project(camera);
      var rect = renderer.domElement.getBoundingClientRect();
      return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
    } catch (e) { return null; }
  };

  B.clickTile = function (col, row) {
    var scr = B.tileToScreen(col, row);
    if (!scr) return false;
    try {
      window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      window.dispatchEvent(new MouseEvent('click', { clientX: scr.x, clientY: scr.y, button: 0, bubbles: true, cancelable: true, view: window }));
      return true;
    } catch (e) { return false; }
  };

  // Anti-AFK heartbeat
  setInterval(function () {
    try { window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } catch (e) {}
  }, 45000);

  // ???? Controller ????
  var R = false, S = false, A = null, ST = { mined: 0, chopped: 0, fished: 0, actions: 0, startTime: 0 }, TM = [];
  var C = { mining: false, chopping: false, fishing: false, speed: 1, radius: 30, mount: false, hitSpeed: 1 };
  var _stopBuyGold = false;
  var _origMinePeriod = typeof MINE_ROCK_SWING_PERIOD !== 'undefined' ? MINE_ROCK_SWING_PERIOD : 0;
  var _origChopPeriod = typeof CHOP_TREE_SWING_PERIOD !== 'undefined' ? CHOP_TREE_SWING_PERIOD : 0;

  function w(ms) { return new Promise(function (r) { var t = setTimeout(r, ms); TM.push(t); }); }
  function cl() { for (var i = 0; i < TM.length; i++) clearTimeout(TM[i]); TM = []; }

  function sv() {
    try {
      window.postMessage({ type: 'kintara-status', data: { running: R, started: S, activeTask: A, stats: ST, speed: C.speed, hitSpeed: C.hitSpeed, elapsed: ST.startTime ? (Date.now() - ST.startTime) / 1000 : 0 } }, '*');
    } catch (e) {}
  }
  function lg(m) {
    console.log('[KintaraAuto]', m);
    try { window.postMessage({ type: 'kintara-status', data: { running: R, started: S, activeTask: A, stats: ST, log: m, elapsed: ST.startTime ? (Date.now() - ST.startTime) / 1000 : 0, speed: C.speed, hitSpeed: C.hitSpeed } }, '*'); } catch (e) {}
  }
  function eq(t) {
    try { if (getEquippedItemType() === t) return true; var h = hotbarSlots; for (var i = 0; i < h.length; i++) { if (h[i] && h[i].type === t && h[i].count > 0) { setEquippedHotbarSlot(i); return true; } } } catch (e) {}
    return false;
  }
  function idl(n) {
    try { if (n === 'mining') return miningState === 'idle'; if (n === 'chopping') return choppingState === 'idle'; if (n === 'fishing') return pondFishPhase === 'idle' || pondFishPhase === undefined; } catch (e) {}
    return true;
  }
  function cn(n) {
    try { if (n === 'mining' && !idl('mining')) cancelMining(); if (n === 'chopping' && !idl('chopping')) cancelChopping(); if (n === 'fishing' && !idl('fishing')) cancelPondFishingIfActive(); } catch (e) {}
  }
  function wid(n, t) { var s = Date.now(); return new Promise(function (r) { function ch() { if (!R) { r(false); return; } if (idl(n)) { r(true); return; } if (Date.now() - s > t) { r(false); return; } setTimeout(ch, 150); } ch(); }); }
  function waitStop(t) { var s = Date.now(); var last = { col: charCol, row: charRow }; return new Promise(function (r) { function ch() { if (!R) { r(false); return; } if (charCol === last.col && charRow === last.row) { if (Date.now() - s > 300) { r(true); return; } } else { last.col = charCol; last.row = charRow; s = Date.now(); } if (Date.now() - s > t) { r(false); return; } setTimeout(ch, 200); } ch(); }); }
  function dl() { return (2000 / C.speed) * (0.8 + Math.random() * 0.4); }
  function an() { if (Math.random() < 0.12) return w(1500 + Math.random() * 3000 / C.speed); }

  function gm(t) {
    try { var gs = gameState; if (t === 'rock') { if (gs === 'wild' && wildRockMap) return wildRockMap; if (gs === 'pond' && pondRockMap) return pondRockMap; if (gs === 'eldergrove' && eldergroveRockMap) return eldergroveRockMap; if (gs === 'frostmere' && frostmereRockMap) return frostmereRockMap; return worldRockMap; } if (t === 'tree') { if (gs === 'wild' && wildTreeMap) return wildTreeMap; if (gs === 'pond' && pondTreeMap) return pondTreeMap; if (gs === 'eldergrove' && eldergroveTreeMap) return eldergroveTreeMap; if (gs === 'frostmere' && frostmereTreeMap) return frostmereTreeMap; return worldTreeMap; } } catch (e) {}
    return null;
  }

  function autoConsume(type, label) {
    try {
      var prevSlot = typeof equippedHotbarSlot !== 'undefined' ? equippedHotbarSlot : -1;
      for (var i = 0; i < hotbarSlots.length; i++) {
        if (hotbarSlots[i] && hotbarSlots[i].type === type && hotbarSlots[i].count > 0) {
          setEquippedHotbarSlot(i);
          if (typeof consumeEquippedConsumableNow !== 'undefined') consumeEquippedConsumableNow();
          lg('Auto ' + label);
          if (prevSlot >= 0 && prevSlot < hotbarSlots.length && hotbarSlots[prevSlot] && hotbarSlots[prevSlot].count > 0) setEquippedHotbarSlot(prevSlot);
          break;
        }
      }
    } catch (e) {}
  }

  function countBankResource(type) {
    var n = 0;
    try { for (var i = 0; i < bankStorageSlots.length; i++) if (bankStorageSlots[i] && bankStorageSlots[i].type === type) n += bankStorageSlots[i].count; } catch (e) {}
    return n;
  }
  function getResourceCount(type) {
    try { var inv = inventorySlots; var t = 0; for (var i = 0; i < inv.length; i++) { if (inv[i] && inv[i].type === type) t += inv[i].count; } return t; } catch (e) { return -1; }
  }

  var _accountId = 'default';
  try { if (typeof window.__kintaraSession !== 'undefined' && window.__kintaraSession && window.__kintaraSession.walletPubkey) _accountId = String(window.__kintaraSession.walletPubkey).slice(-8); } catch (e) {}

  function loadGhostTiles(key) {
    var s = new Set();
    try { var k = 'kintara_ghost_' + _accountId + '_' + key; var arr = JSON.parse(localStorage.getItem(k) || '[]'); for (var i = 0; i < arr.length; i++) s.add(arr[i]); } catch (e) {}
    return s;
  }
  function saveGhostTiles(key, set) {
    try { var k = 'kintara_ghost_' + _accountId + '_' + key; var arr = []; set.forEach(function (v) { arr.push(v); }); localStorage.setItem(k, JSON.stringify(arr)); } catch (e) {}
  }

  function forceMine(c, r) {
    try {
      lg('forceMine: ' + c + ',' + r);
      if (!idl('mining')) cancelMining(); if (!idl('chopping')) cancelChopping(); stopWalkClearPath();
      for (var d = 0; d < 8; d++) {
        var dc = [0,0,-1,1,-1,-1,1,1][d], dr = [-1,1,0,0,-1,1,-1,1][d];
        var ac = c + dc, ar = r + dr;
        if (ac >= 0 && ar >= 0) {
          var blk = typeof getPathfindingBlockedSet !== 'undefined' ? getPathfindingBlockedSet() : new Set();
          if (!blk.has(ac + ',' + ar)) {
            miningTarget = { col: c, row: r }; miningState = 'approaching';
            tilePath.length = 0;
            var p = findPath(charCol, charRow, ac, ar);
            if (p) { for (var i = 0; i < p.length; i++) tilePath.push(p[i]); stepToNext(); return true; }
          }
        }
      }
      miningTarget = { col: c, row: r }; miningState = 'approaching';
      tilePath.length = 0;
      var p2 = findPath(charCol, charRow, c, r);
      if (p2) { for (var i = 0; i < p2.length; i++) tilePath.push(p2[i]); stepToNext(); return true; }
      return false;
    } catch (e) { lg('forceMine error: ' + String(e)); return false; }
  }

  function forceChop(c, r) {
    try {
      lg('forceChop: ' + c + ',' + r);
      if (!idl('mining')) cancelMining(); if (!idl('chopping')) cancelChopping(); stopWalkClearPath();
      for (var d = 0; d < 8; d++) {
        var dc = [0,0,-1,1,-1,-1,1,1][d], dr = [-1,1,0,0,-1,1,-1,1][d];
        var ac = c + dc, ar = r + dr;
        if (ac >= 0 && ar >= 0) {
          var blk = typeof getPathfindingBlockedSet !== 'undefined' ? getPathfindingBlockedSet() : new Set();
          if (!blk.has(ac + ',' + ar)) {
            choppingTarget = { col: c, row: r }; choppingState = 'approaching';
            tilePath.length = 0;
            var p = findPath(charCol, charRow, ac, ar);
            if (p) { for (var i = 0; i < p.length; i++) tilePath.push(p[i]); stepToNext(); return true; }
          }
        }
      }
      choppingTarget = { col: c, row: r }; choppingState = 'approaching';
      tilePath.length = 0;
      var p2 = findPath(charCol, charRow, c, r);
      if (p2) { for (var i = 0; i < p2.length; i++) tilePath.push(p2[i]); stepToNext(); return true; }
      return false;
    } catch (e) { lg('forceChop error: ' + String(e)); return false; }
  }

  function walkToTile(col, row, onArrive) {
    try {
      if (typeof stopWalkClearPath !== 'undefined') stopWalkClearPath();
      var d = Math.max(Math.abs(charCol - col), Math.abs(charRow - row));
      if (d <= 1) { if (onArrive) onArrive(); return; }
      tilePath.length = 0;
      var p = findPath(charCol, charRow, col, row);
      if (p && p.length > 0) {
        for (var i = 0; i < p.length; i++) tilePath.push(p[i]);
        stepToNext();
      }
      if (onArrive) {
        var check = setInterval(function () {
          try {
            var dd = Math.max(Math.abs(charCol - col), Math.abs(charRow - row));
            if (dd <= 1) { clearInterval(check); onArrive(); }
            if (!moving && dd > 1 && tilePath.length === 0) { clearInterval(check); }
          } catch (e) {}
        }, 300);
      }
    } catch (e) { lg('walkToTile err: ' + String(e)); }
  }

  function walkToReturnPortal(gs) {
    lg('Finding portal to world from ' + gs);
    var portalSet = null;
    try {
      if (gs === 'wild' && typeof wildReturnSet !== 'undefined') portalSet = wildReturnSet;
      else if (gs === 'arena' && typeof arenaReturnSet !== 'undefined') portalSet = arenaReturnSet;
      else if (gs === 'pond' && typeof pondReturnSet !== 'undefined') portalSet = pondReturnSet;
      else if (gs === 'eldergrove' && typeof eldergroveReturnSet !== 'undefined') portalSet = eldergroveReturnSet;
      else if (gs === 'frostmere' && typeof frostmereReturnSet !== 'undefined') portalSet = frostmereReturnSet;
    } catch (e) {}
    if (!portalSet || portalSet.size === 0) { lg('No return portal for ' + gs); return; }
    var portalTile = null;
    portalSet.forEach(function (v, k) { if (!portalTile) portalTile = k; });
    if (!portalTile) { lg('Empty portal set'); return; }
    var parts = portalTile.split(',');
    var pCol = parseInt(parts[0]), pRow = parseInt(parts[1]);
    lg('Walking to portal at ' + pCol + ',' + pRow);
    stopWalkClearPath();
    tilePath.length = 0;
    var p = findPath(charCol, charRow, pCol, pRow);
    if (p) { for (var i = 0; i < p.length; i++) tilePath.push(p[i]); stepToNext(); }
    var targetGs = gs;
    var checkPortal = setInterval(function () {
      try {
        var curGs = (typeof gameState !== 'undefined') ? gameState : '';
        if (curGs === 'world') {
          clearInterval(checkPortal);
          lg('Arrived in world, walking to bank');
        } else if (curGs !== targetGs) {
          clearInterval(checkPortal);
          targetGs = curGs;
          setTimeout(function () { walkToReturnPortal(curGs); }, 1000);
        }
      } catch (e) {}
    }, 500);
  }

  function goToBank() {
    lg('Going to bank');
    R = false; cl(); cn('mining'); cn('chopping'); cn('fishing');
    A = null; sv();
    var gs = (typeof gameState !== 'undefined') ? gameState : '';
    if (gs === 'world') {
      walkToTile(9, 13, function () { try { enterBankShop(); } catch (e) { lg('bank err: ' + String(e)); } });
    } else {
      walkToReturnPortal(gs);
    }
  }

  function getRealmOffsets() {
    try {
      var gs = typeof gameState !== 'undefined' ? gameState : '';
      if (gs === 'wild' && typeof wildOffX !== 'undefined') return { x: wildOffX, z: wildOffZ };
      if (gs === 'pond' && typeof pondOffX !== 'undefined') return { x: pondOffX, z: pondOffZ };
      if (gs === 'eldergrove' && typeof gridOffX !== 'undefined') return { x: gridOffX, z: gridOffZ };
      if (gs === 'frostmere' && typeof frostmereOffX !== 'undefined') return { x: frostmereOffX, z: frostmereOffZ };
      if (gs === 'beach' && typeof beachOffX !== 'undefined') return { x: beachOffX, z: beachOffZ };
    } catch (e) {}
    return { x: typeof gridOffX !== 'undefined' ? gridOffX : 0, z: typeof gridOffZ !== 'undefined' ? gridOffZ : 0 };
  }

  function targetPlayer(pid) {
    try {
      var rp = remotePlayerMap.get(pid);
      if (!rp) { lg('Target: not found ' + pid); return; }
      stopWalkClearPath();
      faceRemotePlayer(rp);
      openPlayerInteractPopup(rp);
      try {
        for (var si = 0; si < hotbarSlots.length; si++)
          if (hotbarSlots[si] && (hotbarSlots[si].type === 'wild_sword' || hotbarSlots[si].type === 'wild_sword_l2') && hotbarSlots[si].count > 0) { setEquippedHotbarSlot(si); break; }
      } catch (e) {}
      var off = getRealmOffsets();
      var tc = Math.round(rp.group.position.x - off.x);
      var tr = Math.round(rp.group.position.z - off.z);
      lg('Target: ' + rp.nameTag.textContent.trim() + ' at ' + tc + ',' + tr);
      var appCol = tc, appRow = tr;
      var blk = typeof getPathfindingBlockedSet !== 'undefined' ? getPathfindingBlockedSet() : new Set();
      for (var d = 0; d < 8; d++) {
        var dc = [0,0,-1,1,-1,-1,1,1][d], dr = [-1,1,0,0,-1,1,-1,1][d];
        var ac = tc + dc, ar = tr + dr;
        if (ac >= 0 && ar >= 0 && !blk.has(ac + ',' + ar)) { appCol = ac; appRow = ar; break; }
      }
      walkToTile(appCol, appRow, function () {
        try { faceRemotePlayer(rp); executeSwordStrike('remote', null, null, pid); lg('Strike at ' + rp.nameTag.textContent.trim()); } catch (e) { lg('Strike err: ' + String(e)); }
      });
    } catch (e) { lg('Target err: ' + String(e)); }
  }

  var ROUTES = {
    wild: ['world', 'wild'], pond: ['world', 'pond'], eldergrove: ['world', 'eldergrove'], arena: ['world', 'arena'],
    frostmere: ['world', 'eldergrove', 'frostmere'], beach: ['world', 'pond', 'beach'],
  };

  function getPortalCoords(fromRealm, toRealm) {
    var key = fromRealm + '_' + toRealm;
    var portalMap = {
      world_wild: { col: typeof WILD_PORTAL_MID !== 'undefined' ? WILD_PORTAL_MID : 0, row: typeof WILD_PORTAL_ROW !== 'undefined' ? WILD_PORTAL_ROW : 0 },
      world_pond: { col: typeof POND_PORTAL_COL !== 'undefined' ? POND_PORTAL_COL : 0, row: typeof POND_PORTAL_ROWS !== 'undefined' ? POND_PORTAL_ROWS[0] : 0 },
      world_eldergrove: { col: typeof ELDERGROVE_PORTAL_COLS !== 'undefined' ? ELDERGROVE_PORTAL_COLS[0] : 0, row: typeof ELDERGROVE_PORTAL_ROW !== 'undefined' ? ELDERGROVE_PORTAL_ROW : 0 },
      world_arena: { col: typeof ARENA_RETURN_COLS !== 'undefined' ? ARENA_RETURN_COLS[0] : 0, row: typeof ARENA_WORLD_RETURN_ROW !== 'undefined' ? ARENA_WORLD_RETURN_ROW : 0 },
      eldergrove_frostmere: { col: typeof ELDERGROVE_FROSTMERE_ENTRY_COLS !== 'undefined' ? ELDERGROVE_FROSTMERE_ENTRY_COLS[0] : 0, row: typeof ELDERGROVE_FROSTMERE_ENTRY_ROW !== 'undefined' ? ELDERGROVE_FROSTMERE_ENTRY_ROW : 0 },
      pond_beach: { col: typeof POND_BEACH_ENTRY_COL !== 'undefined' ? POND_BEACH_ENTRY_COL : 0, row: typeof POND_BEACH_ENTRY_ROWS !== 'undefined' ? POND_BEACH_ENTRY_ROWS[0] : 0 },
    };
    return portalMap[key] || null;
  }

  function navStep(route, idx) {
    if (idx >= route.length) { lg('Navigation complete'); return; }
    var targetRealm = route[idx];
    var gs = (typeof gameState !== 'undefined') ? gameState : '';
    if (gs === targetRealm) { lg('At ' + targetRealm); if (idx + 1 < route.length) setTimeout(function () { navStep(route, idx + 1); }, 300); return; }
    var portal = getPortalCoords(gs, targetRealm);
    if (portal) {
      lg('Walking to portal ' + gs + ' -> ' + targetRealm + ' at ' + portal.col + ',' + portal.row);
      walkToTile(portal.col, portal.row, function () {
        lg('Arrived at portal, waiting...');
        var prev = gs;
        var check = setInterval(function () {
          try {
            var cur = (typeof gameState !== 'undefined') ? gameState : '';
            if (cur !== prev) { clearInterval(check); setTimeout(function () { navStep(route, idx); }, 500); }
          } catch (e) {}
        }, 300);
      });
    } else {
      lg('No portal from ' + gs + ' to ' + targetRealm + ', going to world');
      walkToReturnPortal(gs);
    }
  }

  function navigateTo(realm) {
    lg('Navigating to ' + realm);
    if (typeof ROUTES[realm] === 'undefined') { lg('No route for ' + realm); return; }
    R = false; cl(); cn('mining'); cn('chopping'); cn('fishing');
    A = null; sv();
    navStep(ROUTES[realm], 0);
  }

  // ???? Captcha auto-solve ????
  var _captchaAttempted = false;
  if (typeof showGameCaptchaModal === 'function') {
    var _origShowCaptcha = showGameCaptchaModal;
    showGameCaptchaModal = function (data) {
      if (!data || !data.id) return;
      if (_captchaAttempted) { lg('Captcha already attempted, waiting for manual input'); return; }
      _captchaAttempted = true;
      var cid = data.id;
      lg('Captcha ID: ' + cid);
      try {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
          try {
            var cvs = document.createElement('canvas');
            cvs.width = img.naturalWidth || img.width;
            cvs.height = img.naturalHeight || img.height;
            var ctx = cvs.getContext('2d');
            ctx.drawImage(img, 0, 0);
            var idt = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
            var w = cvs.width, h = cvs.height;
            // Binarize by saturation (text has color, noise is gray)
            var bw = new Uint8Array(w * h);
            var thresh = 0.22;
            for (var i = 0; i < idt.length; i += 4) {
              var r = idt[i] / 255, g2 = idt[i + 1] / 255, b2 = idt[i + 2] / 255;
              var max = Math.max(r, g2, b2), min = Math.min(r, g2, b2);
              var sat = max === 0 ? 0 : (max - min) / Math.max(max, 0.001);
              bw[i / 4] = sat > thresh ? 1 : 0;
            }
            // Flood fill components
            function floodFill(sx, sy) {
              var pix = [], stack = [{ x: sx, y: sy }];
              var minX = sx, maxX = sx, minY = sy, maxY = sy;
              while (stack.length) {
                var p = stack.pop();
                var idx2 = p.y * w + p.x;
                if (bw[idx2] !== 1) continue;
                bw[idx2] = 2;
                pix.push(p);
                if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
                if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
                if (p.x > 0) stack.push({ x: p.x - 1, y: p.y });
                if (p.x < w - 1) stack.push({ x: p.x + 1, y: p.y });
                if (p.y > 0) stack.push({ x: p.x, y: p.y - 1 });
                if (p.y < h - 1) stack.push({ x: p.x, y: p.y + 1 });
              }
              return { pix: pix, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, bw: maxX - minX + 1, bh: maxY - minY + 1 };
            }
            var components = [];
            for (var y = 0; y < h; y++)
              for (var x = 0; x < w; x++)
                if (bw[y * w + x] === 1) components.push(floodFill(x, y));
            // Filter: chars are 15-120px area, not too thin
            var filtered = [];
            for (var ci = 0; ci < components.length; ci++) {
              var comp = components[ci];
              if (comp.pix.length < 15 || comp.pix.length > 120) continue;
              var thin = Math.max(comp.bw, comp.bh) / Math.max(1, Math.min(comp.bw, comp.bh));
              if (thin > 3 && comp.pix.length < 40) continue;
              filtered.push(comp);
            }
            // Sort left to right, max 6 chars
            filtered.sort(function (a, b) { return a.cx - b.cx; });
            if (filtered.length > 6) filtered = filtered.slice(0, 6);
            // Recognize each char
            var answer = '';
            for (var fi = 0; fi < filtered.length; fi++) {
              var comp = filtered[fi];
              var density = comp.pix.length / Math.max(1, comp.bw * comp.bh);
              var ratio = comp.bw / Math.max(1, comp.bh);
              var topPix = 0, botPix = 0;
              for (var pi = 0; pi < comp.pix.length; pi++)
                if (comp.pix[pi].y < comp.cy) topPix++; else botPix++;
              var topRatio = topPix / Math.max(1, topPix + botPix);
              var leftP = 0, rightP = 0, midXc = comp.cx, botLeftP = 0;
              for (var pi = 0; pi < comp.pix.length; pi++) {
                if (comp.pix[pi].x < midXc) leftP++; else rightP++;
                if (comp.pix[pi].y > comp.cy && comp.pix[pi].x < comp.cx) botLeftP++;
              }
              var rightRatio = rightP / Math.max(1, leftP + rightP);
              var botLeftRatio = botLeftP / Math.max(1, comp.pix.length);
              var ch = '';
              if (ratio < 0.35) ch = (topRatio < 0.3) ? 'J' : 'I';
              else if (ratio > 0.75) ch = (topRatio < 0.45) ? 'W' : 'M';
              else if (density > 0.5) ch = 'B';
              else if (density < 0.2) ch = 'L';
              else if (topRatio > 0.6) ch = 'T';
              else if (topRatio < 0.35) ch = '6';
              else if (botLeftRatio > 0.25) ch = 'G';
              else ch = (rightRatio > 0.55) ? 'R' : 'P';
              answer += ch;
            }
            lg('OCR: ' + answer);
            if (answer && answer.length >= 3) {
              fetch('/api/captcha/answer', {
                method: 'POST', credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: data.id, answer: answer })
              }).then(function (r) {
                lg('Captcha sent: ' + r.status);
                if (r.status === 200) try { window.postMessage({ type: 'kintara-status', data: { captchaSolved: true } }, '*'); } catch (e) {}
              }).catch(function () {});
            }
          } catch (e) { lg('OCR err: ' + String(e)); }
        };
        img.onerror = function () { lg('OCR img err'); };
        img.src = window.location.origin + '/api/captcha/image?id=' + encodeURIComponent(data.id);
      } catch (e) { lg('Captcha err: ' + String(e)); }
      // Always show modal + signal popup for manual input
      _origShowCaptcha(data);
      try { window.postMessage({ type: 'kintara-status', data: { captchaNeedsInput: true, captchaId: data.id } }, '*'); } catch (e) {}
    };
    lg('Captcha auto-solve ready');
  }

  // ???? Periodic tasks ????
  setInterval(function () {
    try {
      if (typeof playerWildShieldCharges !== 'undefined' && playerWildShieldCharges > 0 && playerWildShieldCharges <= 2)
        autoConsume('potion_shield', 'shield: ' + playerWildShieldCharges + ' -> 5');
      if (typeof playerHp !== 'undefined' && typeof WILD_QTE_MISS_HP !== 'undefined' && playerHp <= WILD_QTE_MISS_HP * 4)
        autoConsume('potion_health', 'health: ' + playerHp);
      // Periodic captcha check
      try {
        fetch('/api/captcha/active', { credentials: 'same-origin' }).then(function (r) {
          if (!r.ok) return;
          r.json().then(function (d) {
            if (d && d.ok && d.captcha && d.captcha.id && typeof showGameCaptchaModal === 'function')
              showGameCaptchaModal(d.captcha);
          }).catch(function () {});
        }).catch(function () {});
      } catch (e) {}
      // AFK auto-dismiss
      try {
        var idleRoot = document.getElementById('kintara-idle-warn-root');
        if (idleRoot && idleRoot.style.display !== 'none') {
          var btn = idleRoot.querySelector('.kintara-friends__btn--success');
          if (btn) { btn.click(); lg('AFK dismissed'); }
        }
      } catch (e) {}
    } catch (e) {}
  }, 1500);

  // ???? Auto-buy gold ????
  B.autoBuyGold = async function () {
    if (typeof tryTradeMerchantBundleForGold !== 'function') { lg('No merchant fn'); return; }
    _stopBuyGold = false;
    var cerca = Math.max(Math.abs(charCol - 21), Math.abs(charRow - 11)) <= 4;
    if (typeof merchantGoldTradeEnabledFromServer === 'function' && merchantGoldTradeEnabledFromServer()) {
      lg('Gold available NOW!');
      if (!cerca) { lg('Walking to merchant'); walkToTile(21, 11); await w(4000); }
      var bought = 0;
      for (var j = 0; j < 100; j++) {
        if (_stopBuyGold) break;
        try { if (!merchantGoldTradeEnabledFromServer()) break; await tryTradeMerchantBundleForGold(); bought++; } catch (e) { break; }
        await w(50);
      }
      lg('Bought: ' + bought + ' gold');
      return;
    }
    lg('No gold now, waiting...');
    if (!cerca) { lg('Walking to merchant'); walkToTile(21, 11); }
    while (true) {
      if (_stopBuyGold) { lg('Gold buy stopped'); break; }
      lg('Checking gold...');
      await w(3000);
      if (typeof merchantGoldTradeEnabledFromServer === 'function' && merchantGoldTradeEnabledFromServer()) {
        lg('Gold appeared! Buying...');
        var bought2 = 0;
        for (var j = 0; j < 100; j++) {
          if (_stopBuyGold) break;
          try { if (!merchantGoldTradeEnabledFromServer()) break; await tryTradeMerchantBundleForGold(); bought2++; } catch (e) { break; }
          await w(50);
        }
        lg('Bought: ' + bought2 + ' gold');
        return;
      }
    }
    lg('No gold appeared');
  };

  // ---- Mining ----
  async function dM() {
    var visitedTiles = new Set();
    var ghostTiles = loadGhostTiles('rocks');
    var lastFullClear = Date.now();
    var skipTiles = new Set();
    while (R && C.mining) {
      if (Date.now() - lastFullClear > 120000) { visitedTiles.clear(); lastFullClear = Date.now(); lg('visitedTiles cleared'); }
      if (A !== 'mining') { A = 'mining'; sv(); }
      if (!eq('tool_pickaxe') && !eq('tool_pickaxe_l2')) { lg('No pickaxe'); await w(3000); continue; }
      await w(250 / C.speed);
      var mp = gm('rock'); if (!mp || mp.size === 0) { lg('No rocks'); await w(3000); continue; }
      var px = { col: charCol, row: charRow }; var bst = null, bd = Infinity;
      mp.forEach(function (v, k) {
        if (visitedTiles.has(k) || skipTiles.has(k)) return;
        if (ghostTiles.has(k)) { visitedTiles.add(k); return; }
        if (!v || !v.group || (v.group.scale && v.group.scale.x < 0.1)) {
          visitedTiles.add(k); ghostTiles.add(k); saveGhostTiles('rocks', ghostTiles); return;
        }
        var pp = k.split(','), cx = parseInt(pp[0]), cr = parseInt(pp[1]), dd = Math.abs(cx - px.col) + Math.abs(cr - px.row);
        if (dd < bd && dd <= C.radius) { bd = dd; bst = { col: cx, row: cr }; }
      });
      if (!bst) { lg('All rocks filtered'); await w(5000); continue; }
      var antesStone = getResourceCount('stone');
      lg('Mining at ' + bst.col + ',' + bst.row);
      if (!idl('mining')) cn('mining');
      B.clickTile(bst.col, bst.row);
      var tick = Date.now();
      while (R && C.mining && idl('mining') && Date.now() - tick < 7000) {
        await w(200);
      }
      if (idl('mining')) {
        visitedTiles.add(bst.col + ',' + bst.row);
        skipTiles.add(bst.col + ',' + bst.row);
        lg('Rock timeout, skipped'); cn('mining'); await w(300); continue;
      }
      await wid('mining', 35000);
      var ganado = getResourceCount('stone') > antesStone;
      lg('Mine result: ' + (ganado ? 'stone+' : 'empty'));
      if (ganado) { visitedTiles.add(bst.col + ',' + bst.row); ST.mined++; ST.actions++; sv(); await an(); await w(dl() * 0.5); }
      else {
        visitedTiles.add(bst.col + ',' + bst.row);
        ghostTiles.add(bst.col + ',' + bst.row); saveGhostTiles('rocks', ghostTiles);
        cn('mining'); await w(500);
      }
    }
    if (A === 'mining') { A = null; sv(); }
  }

  // ---- Chopping ----
  async function dC() {
    var visitedTiles = new Set();
    var ghostTiles = loadGhostTiles('trees');
    var lastFullClear = Date.now();
    var skipTiles = new Set();
    while (R && C.chopping) {
      if (Date.now() - lastFullClear > 120000) { visitedTiles.clear(); lastFullClear = Date.now(); lg('visitedTiles cleared'); }
      if (A !== 'chopping') { A = 'chopping'; sv(); }
      if (!eq('tool_axe') && !eq('tool_axe_l2')) { lg('No axe'); await w(3000); continue; }
      await w(250 / C.speed);
      var mp = gm('tree'); if (!mp || mp.size === 0) { lg('No trees'); await w(3000); continue; }
      var px = { col: charCol, row: charRow }; var bst = null, bd = Infinity;
      mp.forEach(function (v, k) {
        if (visitedTiles.has(k) || skipTiles.has(k)) return;
        if (ghostTiles.has(k)) { visitedTiles.add(k); return; }
        if (!v || !v.group || (v.group.scale && v.group.scale.x < 0.1)) {
          visitedTiles.add(k); ghostTiles.add(k); saveGhostTiles('trees', ghostTiles); return;
        }
        var pp = k.split(','), cx = parseInt(pp[0]), cr = parseInt(pp[1]), dd = Math.abs(cx - px.col) + Math.abs(cr - px.row);
        if (dd < bd && dd <= C.radius) { bd = dd; bst = { col: cx, row: cr }; }
      });
      if (!bst) { lg('All trees filtered'); await w(5000); continue; }
      var antesWood = getResourceCount('wood');
      lg('Chopping at ' + bst.col + ',' + bst.row);
      if (!idl('chopping')) cn('chopping');
      B.clickTile(bst.col, bst.row);
      var tick = Date.now();
      while (R && C.chopping && idl('chopping') && Date.now() - tick < 7000) {
        await w(200);
      }
      if (idl('chopping')) {
        visitedTiles.add(bst.col + ',' + bst.row);
        skipTiles.add(bst.col + ',' + bst.row);
        lg('Tree timeout, skipped'); cn('chopping'); await w(300); continue;
      }
      await wid('chopping', 30000);
      var ganado = getResourceCount('wood') > antesWood;
      lg('Chop result: ' + (ganado ? 'wood+' : 'empty'));
      if (ganado) { visitedTiles.add(bst.col + ',' + bst.row); ST.chopped++; ST.actions++; sv(); await an(); await w(dl() * 0.5); }
      else {
        visitedTiles.add(bst.col + ',' + bst.row);
        ghostTiles.add(bst.col + ',' + bst.row); saveGhostTiles('trees', ghostTiles);
        cn('chopping'); await w(500);
      }
    }
    if (A === 'chopping') { A = null; sv(); }
  }

  // ???? Fishing ????
  async function dF() {
    while (R && C.fishing) {
      if (A !== 'fishing') { A = 'fishing'; sv(); }
      if (!eq('tool_fishing_rod')) { lg('No rod'); await w(3000); continue; }
      var gs = gameState; if (gs !== 'pond' && gs !== 'eldergrove' && gs !== 'beach') { lg('Go to pond'); await w(5000); continue; }
      var cells = getActiveFishableWaterCells(); if (!cells || cells.size === 0) { lg('No fishable water'); await w(3000); continue; }
      var px = { col: charCol, row: charRow }; var bst = null, bd = Infinity;
      cells.forEach(function (v, k) { var pp = k.split(','), cx = parseInt(pp[0]), cr = parseInt(pp[1]), dd = Math.abs(cx - px.col) + Math.abs(cr - px.row); if (dd < bd && dd <= C.radius) { bd = dd; bst = { col: cx, row: cr }; } });
      if (!bst) { await w(2000); continue; }
      lg('Fishing at ' + bst.col + ',' + bst.row);
      beginPondFishingAtTile(bst.col, bst.row);
      var dn = await wid('fishing', 65000);
      if (dn) { ST.fished++; ST.actions++; sv(); await an(); await w(dl() * 1.2); } else { cn('fishing'); await w(500); }
    }
    if (A === 'fishing') { A = null; sv(); }
  }

  function equipFirstMount() {
    try {
      for (var i = 0; i < mountSlots.length; i++) {
        if (!mountSlots[i] || !mountSlots[i].type || mountSlots[i].count <= 0) continue;
        var t = mountSlots[i].type;
        var fn = null;
        if (t === 'mount_dragon' || t === 'mount_eagle') fn = applyDragonMountFromLoc;
        else if (t === 'mount_whale') fn = applyWhaleMountFromLoc;
        else if (t === 'mount_whale_gold') fn = applyGoldWhaleMountFromLoc;
        else if (t === 'mount_spider' || t === 'mount_venom_weaver') fn = applySpiderMountFromLoc;
        else if (t === 'mount_wolf') fn = applyWolfMountFromLoc;
        else if (t === 'mount_tiger') fn = applyTigerMountFromLoc;
        else if (t === 'mount_unicorn') fn = applyUnicornMountFromLoc;
        else if (t === 'mount_crocodile') fn = applyCrocodileMountFromLoc;
        else if (t === 'mount_trex') fn = applyTrexMountFromLoc;
        else if (t === 'mount_giraffe') fn = applyGiraffeMountFromLoc;
        else if (t === 'mount_harambe') fn = applyHarambeMountFromLoc;
        else if (t === 'mount_tralalero_tralala') fn = applyTralaleroMountFromLoc;
        else if (t === 'mount_wooly_mammoth') fn = applyWoolyMammothMountFromLoc;
        if (fn) { fn({ kind: 'mount', idx: i }); lg('Mount: ' + t); return true; }
      }
      for (var i = 0; i < hotbarSlots.length; i++)
        if (hotbarSlots[i] && hotbarSlots[i].type && hotbarSlots[i].type.indexOf('mount_') === 0 && hotbarSlots[i].count > 0) { setEquippedHotbarSlot(i); lg('Mount from hotbar'); return true; }
    } catch (e) { lg('Mount err: ' + String(e)); }
    lg('No mount found');
    return false;
  }

  var MP, CP, FP;

  var _starting = false;

  function start() {
    if (R || _starting) return;
    _starting = true;
    R = false; cl();
    cn('mining'); cn('chopping'); cn('fishing');
    setTimeout(function () {
      if (C.mount) equipFirstMount();
      R = true; S = true;
      ST = { mined: 0, chopped: 0, fished: 0, actions: 0, startTime: Date.now() };
      lg('Started');
      _starting = false;
      if (C.mining) MP = dM(); if (C.chopping) CP = dC(); if (C.fishing) FP = dF();
    }, 100);
  }

  function stop() { R = false; cl(); cn('mining'); cn('chopping'); cn('fishing'); A = null; lg('Stopped'); }

  window.addEventListener('message', function (e) {
    if (!e || !e.data || e.data.type !== 'kintara-cmd') return;
    var c = e.data.data || {};
    if (c.mining !== undefined) C.mining = !!c.mining;
    if (c.chopping !== undefined) C.chopping = !!c.chopping;
    if (c.fishing !== undefined) C.fishing = !!c.fishing;
    if (c.speed !== undefined) C.speed = Math.max(0.1, Math.min(10, Number(c.speed) || 1));
    if (c.radius !== undefined) C.radius = Math.max(1, Math.min(100, Number(c.radius) || 30));
    if (c.mount !== undefined) C.mount = !!c.mount;
    if (c.hitSpeed !== undefined) C.hitSpeed = Math.max(1, Math.min(5, Number(c.hitSpeed) || 1));
    if (c.action === 'start') start(); else if (c.action === 'stop') stop(); else if (c.action === 'bank') { goToBank(); } else if (c.action === 'goto' && c.realm) { navigateTo(c.realm); } else if (c.action === 'target' && c.pid) { targetPlayer(c.pid); } else if (c.action === 'buygold') { B.autoBuyGold(); } else if (c.action === 'stopgold') { _stopBuyGold = true; lg('Gold buy stopped'); } else if (c.action === 'captcha_answer' && c.id && c.answer) { fetch('/api/captcha/answer', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, answer: c.answer }) }).then(function (r) { lg('Captcha manual: ' + r.status); try { window.postMessage({ type: 'kintara-status', data: { captchaSolved: true } }, '*'); } catch (e) {} }).catch(function () {}); }
    sv();
  });

  sv();
  // ???? Radar Panel ????
  function initRadar() {
    try {
      var el = document.createElement('div');
      el.id = 'kintara-radar';
      el.style.cssText = 'position:fixed;right:0;top:38vh;width:220px;background:rgba(15,17,23,0.94);border-radius:8px 0 0 8px;padding:8px;z-index:1000;color:#e2e6ed;font-family:system-ui,sans-serif;font-size:12px;max-height:55vh;overflow-y:auto;border-left:1px solid #252a36;box-shadow:-2px 0 8px rgba(0,0,0,0.3)';
      var title = document.createElement('div');
      title.style.cssText = 'font-weight:700;margin-bottom:6px;color:#38bdf8;font-size:13px';
      title.textContent = '\uD83C\uDFAF Radar';
      var minim = document.createElement('span');
      minim.textContent = '\u2212';
      minim.style.cssText = 'cursor:pointer;margin-left:8px;font-size:18px;color:#6b7280';
      title.appendChild(minim);
      el.appendChild(title);
      var listDiv = document.createElement('div');
      el.appendChild(listDiv);
      document.body.appendChild(el);
      var visible = true;
      var lastGs = '';
      minim.onclick = function () { visible = !visible; listDiv.style.display = visible ? '' : 'none'; minim.textContent = visible ? '\u2212' : '+'; };
      setInterval(function () {
        try {
          var gs = typeof gameState !== 'undefined' ? gameState : '';
          if (gs === '') return;
          if (gs !== lastGs) { lastGs = gs; title.textContent = '\uD83C\uDFAF Radar (0) '; title.appendChild(minim); listDiv.innerHTML = '<div style="color:#6b7280;padding:8px;text-align:center">No players nearby</div>'; return; }
          var players = [];
          if (typeof remotePlayerMap !== 'undefined') remotePlayerMap.forEach(function (rp, pid) {
            if (!rp || !rp.nameTag || !rp.nameTag.textContent) return;
            if (rp.group && rp.group.visible === false) return;
            players.push({ id: pid, name: rp.nameTag.textContent.trim(), hp: rp.netHp || 0, shield: rp.netWildShieldCharges || 0, dist: rp.group ? Math.floor(Math.abs(rp.group.position.x - character.position.x) + Math.abs(rp.group.position.z - character.position.z)) : 0 });
          });
          title.textContent = '\uD83C\uDFAF Radar (' + players.length + ') ';
          title.appendChild(minim);
          if (!players.length) { listDiv.innerHTML = '<div style="color:#6b7280;padding:8px;text-align:center">No players nearby</div>'; return; }
          var h = '';
          for (var i = 0; i < players.length; i++) {
            var p = players[i];
            var hpC = p.hp > 60 ? '#22c55e' : p.hp > 30 ? '#f59e0b' : '#ef4444';
            h += '<div class="krp" data-pid="' + p.id + '" style="padding:5px 6px;margin-bottom:3px;border-radius:4px;cursor:pointer;background:#1a1f2e;border-left:3px solid ' + hpC + '"><div style="font-weight:600;color:#e2e6ed;font-size:12px">' + p.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</div><div style="font-size:10px;color:#9ca3af">\u2764\ufe0f' + hpBar(p.hp) + ' \uD83D\uDEE1\ufe0f' + hpBar(p.shield * 20) + ' \uD83D\uDCCF' + p.dist + '</div></div>';
          }
          listDiv.innerHTML = h;
          listDiv.querySelectorAll('.krp').forEach(function (x) {
            x.onclick = function (e) { if (e) { e.stopPropagation(); e.preventDefault(); } var pid = parseInt(this.getAttribute('data-pid')); try { targetPlayer(pid); } catch (err) { lg('Target err: ' + String(err)); } };
          });
        } catch (e) {}
      }, 1500);
    } catch (e) { lg('Radar init err: ' + String(e)); }
  }

  function hpBar(v) { var n = Math.max(0, Math.min(5, Math.ceil(v / 20))); var s = ''; for (var i = 0; i < 5; i++) s += i < n ? '\u2588' : '\u2591'; return s; }

  setTimeout(function () { try { initRadar(); } catch (e) {} }, 3000);
  console.log('[KintaraBridge] loaded');
})();






