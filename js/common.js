/* common.js — 공통 모듈: 설정·저장소(API)·메뉴·뉴스바·다크모드·팝업·엑셀 */
var U = (function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const fmtTime = iso => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return String(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const f1 = v => (v == null || isNaN(v)) ? '' : (Math.round(v * 10) / 10).toFixed(1);
  const pct = v => (v == null || isNaN(v)) ? '' : (Math.round(v * 1000) / 10).toFixed(1) + '%';
  const clean = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, '').trim().slice(0, n || 300);

  // ── 설정: config.js 기본값 + 관리자 브라우저에서 바꾼 값(localStorage)
  const CK = 'sfd_cfg';
  function cfg() { return Object.assign({}, SFD_CONFIG, ls.get(CK, {})); }
  function saveCfg(o) { ls.set(CK, Object.assign(ls.get(CK, {}), o)); }
  const mode = () => (cfg().gasUrl ? 'gas' : 'local');

  // ── 저장소: GAS(Google 시트) 또는 로컬 시험 모드
  const LK = 'sfd_local_responses', TK = 'sfd_local_tasks';
  // 문항 체계가 바뀌면(문항 번호 변경) 이 기기의 임시 저장·로컬 시험 응답을 비움 — 번호가 다른 문항에 잘못 붙는 것을 막음
  (function () { const V = (typeof SFD_DATA_VER !== 'undefined') ? SFD_DATA_VER : ''; if (V && ls.get('sfd_data_ver', '') !== V) { ['sfd_draft', 'sfd_submitted', LK, TK].forEach(k => ls.del(k)); ls.set('sfd_data_ver', V); } })();
  async function gasGet(params) {
    const c = cfg(); const q = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 20000);
    try { const r = await fetch(c.gasUrl + (c.gasUrl.indexOf('?') >= 0 ? '&' : '?') + q, { signal: ac.signal }); return await parseRes(r); } finally { clearTimeout(tm); }
  }
  async function gasPost(body) {
    const c = cfg(); const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 25000);
    try { const r = await fetch(c.gasUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac.signal }); return await parseRes(r); } finally { clearTimeout(tm); }
  }
  async function parseRes(r) {
    let j; try { j = await r.json(); } catch (e) { throw new Error('GAS 응답이 JSON이 아닙니다(웹앱 배포·액세스 "모든 사용자" 확인, HTTP ' + r.status + ')'); }
    if (!j.ok) throw new Error(j.err || '처리 실패'); return j;
  }
  function localNextId(list) {
    const pre = 'R-' + ymd(new Date()) + '-'; let mx = 0;
    list.forEach(x => { if (String(x.id).indexOf(pre) === 0) mx = Math.max(mx, +String(x.id).slice(pre.length) || 0); });
    return pre + String(mx + 1).padStart(4, '0');
  }
  const API = {
    async ping() { if (mode() === 'local') return { ok: true, mode: 'local' }; return gasGet({ a: 'ping' }); },
    async submit(resp) {
      if (mode() === 'local') {
        const list = ls.get(LK, []); const ex = list.find(x => x.token === resp.token); if (ex) return { ok: true, id: ex.id, dup: true };
        const id = localNextId(list); list.push(Object.assign({ id, ts: new Date().toISOString() }, resp)); ls.set(LK, list); return { ok: true, id };
      }
      return gasPost(Object.assign({ a: 'submit' }, resp));
    },
    async list() {
      if (mode() === 'local') return { ok: true, items: ls.get(LK, []), at: new Date().toISOString() };
      const c = cfg(); if (!c.adminKey) throw new Error('관리자 키가 필요합니다');
      return gasGet({ a: 'list', key: c.adminKey });
    },
    async loadTasks() {
      if (mode() === 'local') return { ok: true, tasks: ls.get(TK, {}) };
      return gasGet({ a: 'tasks', key: cfg().adminKey || '' });
    },
    async saveTasks(tasks) {
      if (mode() === 'local') { ls.set(TK, tasks); return { ok: true }; }
      return gasPost({ a: 'tasks_save', key: cfg().adminKey || '', tasks });
    },
    localItems: () => ls.get(LK, []), setLocalItems: v => ls.set(LK, v)
  };

  // ── 테마
  function initTheme() { if (ls.get('sfd_dark', false)) document.body.classList.add('dark'); }
  function toggleTheme() { const on = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', on); ls.set('sfd_dark', on); const b = $('#tbTheme'); if (b) b.textContent = on ? '☀️' : '🌙'; }

  // ── 상단 메뉴(관리자 화면 공통). 업무 흐름 순: 진단 응답 | 응답 현황 → 결과 분석 → 과제 리스트
  // 응답자 주소(루트 index.html)와 관리자 주소(admin/ 폴더)를 분리. 관리자 화면 메뉴는 admin/ 안에서만 쓰임
  const MENU = [['../index.html', '진단 응답 화면'], '|', ['index.html', '응답 현황'], ['analysis.html', '결과 분석'], ['tasks.html', '과제 리스트']];
  function header(active, opts) {
    opts = opts || {}; const c = cfg();
    const tabs = opts.noMenu ? '' : MENU.map(m => m === '|' ? '<span class="sep"></span>' : `<a href="${m[0]}" class="${m[0] === active ? 'on' : ''}">${m[1]}</a>`).join('');
    const md = mode() === 'gas' ? '<span class="badge ok" id="mdBadge" title="응답이 Google 시트에 저장됩니다">● 서버 연결</span>' : '<span class="badge warn" id="mdBadge" title="GAS 주소가 없어 이 기기 브라우저에만 저장됩니다">● 로컬 시험 모드</span>';
    // 응답자 화면(noMenu)은 작은 연결 표시만: 실제 서버에 ping 해서 결과로 바꿈
    const mdS = mode() === 'gas' ? '<span class="badge sm" id="mdBadge" title="서버 연결 확인 중">● 연결 확인 중</span>' : '<span class="badge warn sm" id="mdBadge" title="GAS 주소가 없어 이 기기 브라우저에만 저장됩니다">● 로컬 시험 모드</span>';
    const tools = `${opts.news ? '<button class="ib" id="tbNews" title="뉴스바 보이기/숨기기">📰</button>' : ''}${opts.noMenu ? mdS : ''}<button class="ib" id="tbTheme" title="다크 모드">${document.body.classList.contains('dark') ? '☀️' : '🌙'}</button>${opts.noMenu ? '' : '<button class="ib" id="tbSet" title="설정(GAS 주소·관리자 키·백업)">⚙</button>'}${opts.noMenu ? '' : md}`;
    const h = document.createElement('header'); h.className = 'top';
    h.innerHTML = `<div class="logo"><span class="mk">🏭</span><span id="appTitle">${esc(c.title)}</span></div><nav class="tabs">${tabs}</nav><div class="tools">${tools}</div>`;
    $('.app').prepend(h);
    $('#tbTheme').onclick = toggleTheme;
    if (opts.noMenu && mode() === 'gas') {
      const bd = $('#mdBadge'), set = (cls, t, tip) => { if (!bd) return; bd.className = 'badge sm ' + cls; bd.textContent = t; bd.title = tip; };
      API.ping().then(() => set('ok', '● 서버 연결', '응답이 서버(Google 시트)에 저장됩니다')).catch(e => set('err', '● 연결 오류', '서버에 연결하지 못했습니다: ' + (e && e.message || e) + ' · 응답은 이 기기에 임시 저장되며 제출 때 다시 시도합니다'));
    }
    if ($('#tbSet')) $('#tbSet').onclick = settings;
    if (opts.news) { const n = document.createElement('div'); n.className = 'news'; n.id = 'news'; n.innerHTML = '<span class="lb">📰 뉴스</span><div class="rail"><div class="run" id="newsRun">불러오는 중…</div></div><button class="x" id="newsX" title="닫기">✕</button>'; h.after(n);
      const st = () => { const hide = ls.get('sfd_news_hide', false); n.classList.toggle('hide', hide); $('#tbNews').classList.toggle('off', hide); };
      $('#newsX').onclick = () => { ls.set('sfd_news_hide', true); st(); }; $('#tbNews').onclick = () => { ls.set('sfd_news_hide', !ls.get('sfd_news_hide', false)); st(); }; st(); }
  }
  function news(items) {
    const run = $('#newsRun'); if (!run) return;
    const html = items && items.length ? items.join('<span class="mut">·</span>') : '표시할 소식이 없습니다';
    run.innerHTML = `<span>${html}</span><span>${html}</span>`;
    const len = run.textContent.length; run.style.animationDuration = Math.max(25, Math.round(len / 6)) + 's';
  }

  // ── 팝업: 제목줄 끌기 이동, 우측 아래 모서리 크기 조절, 화면 밖 이탈 방지, 바깥 클릭·Esc 닫기, 크기 기억
  let popSeq = 0;
  function pop(o) {
    const key = 'sfd_pop_' + (o.key || 'x'); const mem = ls.get(key, null);
    const w = Math.min((mem && mem.w) || o.w || 720, innerWidth * 0.94), h = Math.min((mem && mem.h) || o.h || 520, innerHeight * 0.94);
    const mask = document.createElement('div'); mask.className = 'pop-mask';
    const p = document.createElement('div'); p.className = 'pop'; p.style.width = w + 'px'; p.style.height = h + 'px';
    p.style.left = Math.max(8, (innerWidth - w) / 2 + (popSeq % 3) * 0) + 'px'; p.style.top = Math.max(8, (innerHeight - h) / 2) + 'px';
    p.innerHTML = `<div class="ph"><span>${o.title || ''}</span><span class="sp"></span><button title="닫기">✕</button></div><div class="pb"></div><div class="pf">제목줄을 끌어 이동 · 우측 아래 모서리를 끌어 크기 조절 · Esc 닫기</div><div class="rz"></div>`;
    $('.pb', p).innerHTML = o.html || ''; document.body.append(mask, p); popSeq++;
    let dragging = false;
    const close = () => { mask.remove(); p.remove(); document.removeEventListener('keydown', onKey); o.onClose && o.onClose(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    mask.addEventListener('mousedown', e => { if (!dragging) close(); });
    $('.ph button', p).onclick = close;
    const drag = (e, fn) => { e.preventDefault(); dragging = true; const sx = e.clientX, sy = e.clientY, r = p.getBoundingClientRect();
      const mv = ev => fn(ev.clientX - sx, ev.clientY - sy, r); const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); setTimeout(() => dragging = false, 0); ls.set(key, { w: p.offsetWidth, h: p.offsetHeight }); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); };
    $('.ph', p).addEventListener('mousedown', e => { if (e.target.tagName === 'BUTTON' || innerWidth <= 900) return; drag(e, (dx, dy, r) => { p.style.left = Math.min(Math.max(0, r.left + dx), innerWidth - 80) + 'px'; p.style.top = Math.min(Math.max(0, r.top + dy), innerHeight - 40) + 'px'; }); });
    $('.rz', p).addEventListener('mousedown', e => drag(e, (dx, dy, r) => { p.style.width = Math.min(Math.max(320, r.width + dx), innerWidth - r.left - 4) + 'px'; p.style.height = Math.min(Math.max(180, r.height + dy), innerHeight - r.top - 4) + 'px'; }));
    if (o.onOpen) o.onOpen(p, close);
    return { el: p, body: $('.pb', p), close };
  }
  function toast(msg, ms) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), ms || 2600); }

  // ── 엑셀: data-xls 표 → .xlsx(라이브러리 실패 시 CSV). 화면 그대로(필터 반영), 액션 열(.noxls)·이모지 제외
  function stamp() { const d = new Date(); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`; }
  function tableRows(tb) {
    const strip = s => String(s).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
    const skip = new Set(); $$('thead th', tb).forEach((th, i) => { if (th.classList.contains('noxls')) skip.add(i); });
    const rows = [];
    $$('tr', tb).forEach(tr => { if (tr.style.display === 'none') return; const r = []; Array.from(tr.children).forEach((td, i) => { if (skip.has(i)) return;
      const inp = td.querySelector('input,select'); let v = inp ? inp.value : (td.dataset.v != null ? td.dataset.v : td.innerText); v = strip(v);
      r.push(/^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v) && !td.classList.contains('txt') ? +v : v); }); rows.push(r); });
    return rows;
  }
  function excel(tb, name) {
    const rows = tableRows(tb); const fn = `스마트팩토리진단_${name}_${stamp()}`;
    try { if (!window.XLSX) throw 0; const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = rows[0].map((_, i) => ({ wch: Math.min(60, Math.max(8, ...rows.slice(0, 200).map(r => String(r[i] == null ? '' : r[i]).length * 1.6))) }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, String(name).slice(0, 30)); XLSX.writeFile(wb, fn + '.xlsx'); }
    catch (e) { const csv = '\uFEFF' + rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = fn + '.csv'; a.click(); toast('엑셀 라이브러리를 불러오지 못해 CSV로 저장했습니다'); }
  }
  function bindExcel(root) { $$('[data-xls]', root).forEach(b => { if (b._x) return; b._x = 1; b.onclick = () => { const tb = document.getElementById(b.dataset.xls); if (tb) excel(tb, b.dataset.name || '표'); }; }); }

  // ── 설정 팝업(관리자): GAS 주소·관리자 키·기본 목표·백업
  function settings() {
    const c = cfg();
    const p = pop({ title: '⚙ 설정', key: 'set', w: 640, h: 560, html: `
      <div class="frm">
        <label>GAS 웹앱 주소</label><input class="inp in" id="sUrl" value="${esc(c.gasUrl || '')}" placeholder="https://script.google.com/macros/s/…/exec (비우면 로컬 시험 모드)">
        <label>관리자 키</label><input class="inp in" id="sKey" type="password" value="${esc(c.adminKey || '')}" placeholder="GAS 스크립트 속성 ADMIN_KEY 와 같은 값">
        <label>화면 제목</label><input class="inp in" id="sTitle" value="${esc(c.title)}">
        <label>기본 목표 수준</label><select class="inp in" id="sTgt">${[1, 2, 3, 4, 5].map(v => `<option ${+c.defTarget === v ? 'selected' : ''}>${v}</option>`).join('')}</select>
      </div>
      <div class="note" style="margin:8px 0 12px">이 설정은 지금 쓰는 브라우저에만 저장됩니다. 응답자 화면에 적용하려면 js/config.js의 gasUrl·title을 고쳐 다시 올리세요. 관리자 키는 config.js에 넣지 마세요(GitHub에 노출됨).</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="sSave">저장</button><button class="btn" id="sTest">연결 시험</button><span id="sRes" class="note" style="align-self:center"></span></div>
      <hr style="border:0;border-top:1px solid var(--line2);margin:14px 0">
      <b>백업</b><div class="note" style="margin:4px 0 8px">응답 전체를 JSON 파일로 내려받습니다(관리자 키 필요). 로컬 시험 모드에서는 JSON을 다시 불러올 수 있습니다.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="sBk">⬇ 응답 백업(JSON)</button><label class="btn" ${mode() === 'local' ? '' : 'style="display:none"'}>⬆ 백업 불러오기(로컬)<input type="file" id="sImp" accept=".json" hidden></label><button class="btn" id="sClr" ${mode() === 'local' ? '' : 'style="display:none"'}>로컬 시험 응답 삭제</button></div>` });
    const b = p.body; const res = m => $('#sRes', b).textContent = m;
    $('#sSave', b).onclick = () => { const url = $('#sUrl', b).value.trim(); if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { res('주소 형식이 다릅니다 — https://script.google.com/… 로 시작해야 합니다'); return; }
      saveCfg({ gasUrl: url, adminKey: $('#sKey', b).value.trim(), title: clean($('#sTitle', b).value, 60) || SFD_CONFIG.title, defTarget: +$('#sTgt', b).value }); toast('저장했습니다'); p.close(); location.reload(); };
    $('#sTest', b).onclick = async () => { saveCfg({ gasUrl: $('#sUrl', b).value.trim(), adminKey: $('#sKey', b).value.trim() }); res('시험 중…');
      try { await API.ping(); if (mode() === 'gas') { await API.list(); res('연결됨 · 관리자 키 확인됨'); } else res('로컬 시험 모드(서버 없음)'); } catch (e) { res('실패: ' + e.message); } };
    $('#sBk', b).onclick = async () => { try { const r = await API.list(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(r.items, null, 1)], { type: 'application/json' })); a.download = `스마트팩토리진단_응답백업_${stamp()}.json`; a.click(); } catch (e) { res('실패: ' + e.message); } };
    const imp = $('#sImp', b); if (imp) imp.onchange = () => { const fl = imp.files[0]; if (!fl) return; const rd = new FileReader(); rd.onload = () => { try { const v = JSON.parse(rd.result); if (!Array.isArray(v)) throw new Error('배열 형식이 아닙니다'); API.setLocalItems(v); toast(`${v.length}건을 불러왔습니다`); location.reload(); } catch (e) { res('불러오기 실패: ' + e.message); } }; rd.readAsText(fl); };
    const clr = $('#sClr', b); if (clr) clr.onclick = () => { if (confirm('이 브라우저의 로컬 시험 응답을 모두 지웁니다. 계속할까요?')) { API.setLocalItems([]); location.reload(); } };
  }

  // ── 관리자 데이터 로딩(공통): 화면 틀 먼저 → 응답 받기 → 60초마다 갱신(화면이 보일 때만)
  function adminLoad(render) {
    let timer = null, busy = false;
    async function load() {
      if (busy) return; busy = true;
      try { const r = await API.list(); render(r.items || [], r.at || new Date().toISOString(), null); }
      catch (e) { render(null, null, e); }
      finally { busy = false; }
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInterval(timer); timer = null; } else { load(); if (!timer) timer = setInterval(load, 60000); } });
    load(); timer = setInterval(load, 60000);
    return load;
  }
  function lockCard(msg) {
    return `<div class="lock"><div class="card"><b style="font-size:16px">🔒 관리자 화면</b><div class="note" style="font-size:13px;line-height:1.6">${esc(msg)}</div>
      <input class="inp in" id="lkKey" type="password" placeholder="관리자 키 입력"><button class="btn pri" id="lkGo">확인</button></div></div>`;
  }
  function bindLock(reload) { const b = $('#lkGo'); if (!b) return; const go = () => { saveCfg({ adminKey: $('#lkKey').value.trim() }); reload(); }; b.onclick = go; $('#lkKey').onkeydown = e => { if (e.key === 'Enter') go(); }; }

  initTheme();
  return { $, $$, esc, ls, cfg, saveCfg, mode, API, header, news, pop, toast, excel, bindExcel, settings, adminLoad, lockCard, bindLock, fmtTime, f1, pct, clean, ymd, pad };
})();
