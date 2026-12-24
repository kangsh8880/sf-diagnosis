/* survey.js — 무기명 진단 응답 화면
   흐름: 안내·담당 분야 선택 → 부문별 문항 응답(①~⑤ 또는 건너뜀, 목표·의견은 선택) → 제출 → 접수번호
   임시 저장: 이 기기 브라우저(localStorage)에 자동 저장, 제출 후 삭제. 이름·사번·연락처는 묻지 않음 */
(function () {
  const { $, $$, esc, ls } = U;
  const DK = 'sfd_draft', SK = 'sfd_submitted';
  const NAMES = ['① 수작업', '② 정보화', '③ 실시간', '④ 실시간 제어', '⑤ 예측·CPS'];
  const FICON = { MGT: '📊', RND: '🧪', PE: '🛠️', SAL: '🤝', PC: '📅', PUR: '🛒', LOG: '📦', PRD: '🏭', QA: '✅', EQ: '⚙️', HR: '👥', FIN: '💰', IT: '💻', ETC: '➕' };
  let D = ls.get(DK, null);
  let curSec = null;
  const app = $('.app');
  U.header('index.html', { noMenu: true });
  const main = document.createElement('main'); main.className = 'main'; app.append(main);
  const save = () => { D.upd = new Date().toISOString(); ls.set(DK, D); };
  // 부문 순서는 항상 원래 순서(A → R) 유지 — 내 분야 관련 부문은 ★ 표시만(위로 모으지 않음: 관련 부문만 답하고 나머지를 건너뛰는 것 방지)
  const order = () => { const f = SFD_FIELDS.find(x => x.code === D.field); const mine = f ? f.secs : [];
    return SFD_SECTIONS.map(s => Object.assign({ mine: mine.indexOf(s.code) >= 0 }, s)); };
  const qOf = code => SFD_QUESTIONS.filter(q => q.sec === code);
  const answered = q => { const a = D.answers[q.id]; return a && a.c != null; };
  const cntSec = code => { const l = qOf(code); return { done: l.filter(answered).length, n: l.length }; };
  const cntAll = () => ({ done: SFD_QUESTIONS.filter(answered).length, n: SFD_QUESTIONS.length });
  const token = () => 'T' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  // ── 1. 시작 화면
  function start() {
    const sub = ls.get(SK, null);
    const f0 = D ? D.field : '', r0 = D ? D.role : '';
    const LVD = ['종이·엑셀·구두', '시스템에 사후 입력', '즉시 기록·실시간 조회', '이상 자동 경고·제어', '예측·시뮬레이션'];
    main.innerHTML = `<div class="start"><div class="card scard">
      <div class="hero"><h2><span class="hmk">🏭</span>${esc(U.cfg().title)}</h2>
        <p class="lead">귀사의 업무 프로세스와 정보시스템이 아래 5단계 중 어디에 있는지 확인하고 개선 과제를 찾기 위한 진단입니다.<br>정답은 없으며 <b class="blue">현재 실제 모습</b>을 골라 주세요.</p>
        <div class="lvrib">${NAMES.map((n, i) => `<span class="lvc l${i + 1}"><b>${n}</b><small>${LVD[i]}</small></span>`).join('<i class="ar">▶</i>')}</div></div>
      <div class="bd">
      <div class="info">
        <div><span class="ic">🔒</span><b>무기명</b>이름·사번·연락처를 묻지 않습니다</div>
        <div><span class="ic">⏭</span><b>건너뜀</b>모르는 문항은 마지막 보기 "건너뜀"</div>
        <div><span class="ic">💾</span><b>임시 저장</b>이 기기에 자동 저장, 이어서 하기 가능</div>
        <div><span class="ic">⏱</span><b>소요 시간</b>모두 ${SFD_QUESTIONS.length}문항, 20~40분</div>
      </div>
      ${sub ? `<div class="badge ok subm">이 기기에서 ${esc(U.fmtTime(sub.at))}에 제출한 응답이 있습니다(접수번호 ${esc(sub.id)}). 다른 분이 응답하려면 아래에서 새로 시작하세요.</div>` : ''}
      <div class="sh"><span class="sn">1</span><b>현재 담당 업무 분야</b><span class="red">*</span><span class="note">선택한 분야와 관련된 부문에 ★가 표시됩니다. 문항은 A부터 순서대로 나오며, 다른 부문도 아는 만큼 답해 주세요.</span></div>
      <div class="fgrid" id="fGrid">${SFD_FIELDS.map(f => `<button class="fbtn ${f.code === f0 ? 'on' : ''}" data-f="${f.code}"><span class="fi">${FICON[f.code] || '📋'}</span><span class="fn">${esc(f.name)}</span><small>${f.secs.length ? f.secs.map(c => SFD_SECTIONS.find(s => s.code === c).short).join(' · ') : '위 분야에 없는 업무 · 아는 문항만 답변'}</small></button>`).join('')}</div>
      <div class="sh"><span class="sn">2</span><b>직위 구분</b><span class="chip">선택</span></div>
      <div class="rgrid" id="rGrid">${SFD_ROLES.map(r => `<button class="fbtn ${r === r0 ? 'on' : ''}" data-r="${esc(r)}"><span class="fn">${esc(r)}</span></button>`).join('')}</div>
      <div class="gorow">
        ${D && Object.keys(D.answers || {}).length ? `<button class="btn big pri" id="goOn">이어서 하기 (${cntAll().done}/${cntAll().n})</button><button class="btn" id="goNew">처음부터 새로 시작</button>` : `<button class="btn big pri" id="goStart">진단 시작 ▶</button>`}
      </div><div id="stMsg" class="red" style="margin-top:6px;text-align:center"></div>
      <div class="note" style="margin-top:8px;text-align:center">CPS(Cyber-Physical System): 가상 모델과 실제 공장이 연동돼 예측·제어하는 시스템</div>
    </div></div></div>`;
    let field = f0, role = r0;
    $$('#fGrid .fbtn').forEach(b => b.onclick = () => { field = b.dataset.f; $$('#fGrid .fbtn').forEach(x => x.classList.toggle('on', x === b)); $('#stMsg').textContent = ''; if (D) { D.field = field; save(); } });
    $$('#rGrid .fbtn').forEach(b => b.onclick = () => { role = b.dataset.r; $$('#rGrid .fbtn').forEach(x => x.classList.toggle('on', x === b)); if (D) { D.role = role; save(); } });
    const begin = fresh => { if (!field) { $('#stMsg').textContent = '담당 업무 분야를 선택해 주세요'; return; }
      if (fresh || !D) D = { field, role, answers: {}, token: token(), started: new Date().toISOString() }; else { D.field = field; D.role = role; }
      save();
      // 이어서 하기 = 마지막으로 보던 부문(없으면 첫 미응답 부문)으로, 마지막으로 답한 문항 위치까지 이동
      const lastSec = !fresh && D.sec && SFD_SECTIONS.some(x => x.code === D.sec) ? D.sec : null;
      const firstOpen = (order().find(x => cntSec(x.code).done < cntSec(x.code).n) || order()[0]).code;
      curSec = fresh ? order()[0].code : (lastSec || firstOpen); survey(fresh ? null : D.lastQ);
      if (!fresh) { const a = cntAll(); U.toast(`이어서 진행합니다 · ${a.done}/${a.n}문항 응답함 · 왼쪽 부문 목록에서 다른 부문 응답 수를 확인하세요`, 3500); } };
    if ($('#goStart')) $('#goStart').onclick = () => begin(true);
    if ($('#goOn')) $('#goOn').onclick = () => begin(false);
    if ($('#goNew')) $('#goNew').onclick = () => { if (confirm('지금까지 이 기기에 임시 저장된 답변을 지우고 새로 시작합니다.')) { ls.del(DK); D = null; begin(true); } };
  }

  // ── 2. 응답 화면
  function survey(focusQ) {
    main.innerHTML = `<div class="sv"><div class="card nav"><div class="hd">진단 부문 <span class="st"><span class="mine">★</span> 내 분야 관련</span></div><div class="bd np" id="nav"></div></div>
      <div class="card qwrap"><div class="hd shd"><span id="secT"></span><span class="st" id="secC"></span><div class="sprog"><i id="secB"></i></div><span class="sp"></span><button class="btn" id="skipSec" title="이 부문에서 아직 답하지 않은 문항을 모두 건너뜀으로 표시">남은 문항 건너뜀</button></div>
      <div class="qlist" id="ql"></div>
      <div class="qbar"><button class="btn" id="prev">◀ 이전 부문</button><span class="note" id="pgT"></span><div class="prog"><i id="pgB"></i></div><span class="sp"></span><button class="btn" id="home" title="분야 변경·안내">처음 화면</button><button class="btn" id="next">다음 부문 ▶</button><button class="btn pri" id="submit">제출</button></div></div></div>`;
    $('#prev').onclick = () => move(-1); $('#next').onclick = () => move(1); $('#home').onclick = start; $('#submit').onclick = submit;
    $('#skipSec').onclick = () => { qOf(curSec).forEach(q => { if (!answered(q)) D.answers[q.id] = { c: 0 }; }); save(); renderQ(); renderNav(); };
    renderNav(); renderQ();
    if (focusQ && SFD_QUESTIONS.some(q => q.id === focusQ && q.sec === curSec)) { const el = $(`#ql .qc[data-q="${focusQ}"]`); if (el) el.scrollIntoView({ block: 'center' }); }
  }
  function renderNav() {
    const o = order(); let html = '', grp = null;
    o.forEach(s => {
      const c = cntSec(s.code); html += `<div class="it ${s.code === curSec ? 'on' : ''} ${c.done === c.n ? 'full' : (c.done ? 'part' : '')} ${s.mine ? 'mine' : ''}" data-s="${s.code}"><span class="lt">${c.done === c.n ? '✔' : s.code}</span><span class="nm">${s.mine ? '<span class="mine">★</span> ' : ''}${esc(s.short)}</span><span class="ct">${c.done}/${c.n}</span><i class="nb" style="width:${c.n ? c.done / c.n * 100 : 0}%"></i></div>`; });
    $('#nav').innerHTML = html; $$('#nav .it').forEach(e => e.onclick = () => { curSec = e.dataset.s; renderNav(); renderQ(); toFirst(); });
    const on = $('#nav .it.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const a = cntAll(); $('#pgT').textContent = `전체 ${a.done}/${a.n}`; $('#pgB').style.width = (a.done / a.n * 100) + '%';
    const o2 = order(); const i = o2.findIndex(s => s.code === curSec); $('#prev').disabled = i <= 0; $('#next').disabled = i >= o2.length - 1;
  }
  // 부문을 고르거나 이전/다음 부문으로 가면 그 부문 1번 문항(맨 위)으로 이동
  function toFirst() { const ql = $('#ql'); ql.scrollTop = 0; const f = $('#ql .qc'); if (f && innerWidth <= 900) f.scrollIntoView({ block: 'start' }); const m = $('.main'); if (m && innerWidth > 900) m.scrollTop = 0; }
  function move(d) { const o = order(); const i = o.findIndex(s => s.code === curSec); const j = Math.min(o.length - 1, Math.max(0, i + d)); curSec = o[j].code; renderNav(); renderQ(); toFirst(); }
  function renderQ(focusId) {
    if (D && D.sec !== curSec) { D.sec = curSec; save(); }
    const sec = SFD_SECTIONS.find(s => s.code === curSec); const mine = order().find(s => s.code === curSec).mine;
    $('#secT').innerHTML = `<span class="lt big">${sec.code}</span>${mine ? '<span class="mine">★</span> ' : ''}${esc(sec.short)}`; const c = cntSec(curSec); $('#secC').textContent = `${c.done}/${c.n}문항 응답`; $('#secB').style.width = (c.n ? c.done / c.n * 100 : 0) + '%';
    $('#ql').innerHTML = qOf(curSec).map(q => card(q)).join('');
    $$('#ql .ocell, #ql .rc').forEach(b => b.onclick = () => { const id = b.closest('.qc').dataset.q; const v = +b.dataset.v; const a = D.answers[id] || {}; a.c = v; if (v === 0 || (a.t && a.t < v)) a.t = null; D.answers[id] = a; D.lastQ = id; save(); refresh(id); });
    $$('#ql .rt').forEach(b => b.onclick = () => { const id = b.closest('.qc').dataset.q; const a = D.answers[id]; if (!a || !(a.c >= 1)) return; const v = +b.dataset.t; a.t = a.t === v ? null : v; save(); refresh(id); });
    $$('#ql .mbtn').forEach(b => b.onclick = () => { const qc = b.closest('.qc'); const ta = $('textarea', qc); ta.style.display = ta.style.display === 'none' ? '' : 'none'; if (ta.style.display === '') ta.focus(); });
    $$('#ql textarea').forEach(t => t.oninput = () => { const id = t.closest('.qc').dataset.q; const a = D.answers[id] || (D.answers[id] = {}); a.m = U.clean(t.value, 300); save(); });
    if (focusId) { const el = $(`#ql .qc[data-q="${focusId}"]`); if (el) { el.classList.add('miss'); el.scrollIntoView({ block: 'center' }); } }
  }
  // 답안 표: 답안 예문은 한 번만, 오른쪽에 "현재 수준(필수)"·"3년 후 목표(선택)" 선택 열을 따로 둠
  function card(q) {
    const a = D.answers[q.id] || {}; const c = a.c, t = a.t;
    const rows = q.ans.map((tx, i) => { const v = i + 1; const isC = c === v, isT = t === v; const tOff = !(c >= 1) || v < c;
      return `<div class="orow o${v} ${isC ? 'cur' : ''} ${isT ? 'tgt' : ''}"><button class="ocell" data-v="${v}" title="현재 수준으로 선택"><span class="no">${NAMES[i]}</span><span class="tx">${esc(tx)}</span></button>
        <button class="rb rc ${isC ? 'on' : ''}" data-v="${v}" title="현재 수준">${isC ? '✔ 현재' : ''}</button>
        <button class="rb rt ${isT ? 'on' : ''}" data-t="${v}" ${tOff ? 'disabled' : ''} title="${tOff ? (c >= 1 ? '현재 수준보다 낮은 단계는 목표로 고를 수 없습니다' : '현재 수준을 먼저 고르세요') : '3년 후 목표'}">${isT ? '★ 목표' : ''}</button></div>`; }).join('')
      + `<div class="orow o0 ${c === 0 ? 'cur' : ''}"><button class="ocell" data-v="0"><span class="no">⏭ 건너뜀</span><span class="tx">담당 분야가 아니거나 잘 몰라서 답하기 어렵습니다</span></button>
        <button class="rb rc ${c === 0 ? 'on' : ''}" data-v="0" title="현재 수준 건너뜀">${c === 0 ? '✔ 건너뜀' : ''}</button>
        <button class="rb rt ${t === 0 ? 'on' : ''}" data-t="0" ${c >= 1 ? '' : 'disabled'} title="${c >= 1 ? '3년 후 목표는 잘 몰라서 건너뜀' : '현재 수준을 먼저 고르세요(현재 수준이 건너뜀이면 목표도 건너뜀)'}">${t === 0 ? '⏭ 건너뜀' : ''}</button></div>`;
    const sum = c == null ? '<span class="red">현재 수준을 골라 주세요</span>' : c === 0 ? '<span class="mut">건너뜀</span>'
      : `현재 <b>${NAMES[c - 1]}</b> → 3년 후 목표 ${t ? `<b class="blue">${NAMES[t - 1]}</b>` : t === 0 ? '<span class="mut">건너뜀(목표 집계에서 제외)</span>' : '<span class="mut">미선택(기본 목표 적용)</span>'}`;
    return `<div class="qc ${c != null ? 'ok' : ''}" data-q="${q.id}"><div class="qh"><span class="qid">${q.id}</span><span class="qa">${esc(q.area)}</span><span class="sp" style="flex:1"></span><span class="qst ${c != null ? 'ok' : ''}">${c != null ? '✔ 응답' : '미응답'}</span></div>
      <div class="qt">${esc(q.q)}</div><div class="qk"><b>🔍 확인 포인트</b>${esc(q.chk)}</div>
      <div class="otab"><div class="ohead"><span>답안 예문</span><span class="hc"><i class="lf">현재 수준</i><i class="ls">현재</i><small>필수 · 1개</small></span><span class="ht"><i class="lf">3년 후 목표</i><i class="ls">3년 후</i><small>선택 · 1개</small></span></div>${rows}</div>
      <div class="ext"><span class="osum">${sum}</span><span class="sp" style="flex:1"></span><button class="btn mbtn" style="padding:3px 10px">💬 의견${a.m ? ' ✓' : ''}</button></div>
      <textarea class="memo" maxlength="300" placeholder="현황·애로사항·거점별 차이 등(선택, 300자 이내 · 이름 등 개인 정보는 적지 마세요)" style="${a.m ? '' : 'display:none'}">${esc(a.m || '')}</textarea></div>`;
  }
  function refresh() { const ql = $('#ql'); const st = ql.scrollTop; renderQ(); ql.scrollTop = st; renderNav(); }

  // ── 3. 제출
  function submit() {
    const miss = SFD_QUESTIONS.filter(q => !answered(q));
    if (miss.length) {
      const p = U.pop({ title: '아직 답하지 않은 문항', key: 'miss', w: 520, h: 300, html: `<p>답하지 않은 문항이 <b class="red">${miss.length}개</b> 있습니다. 모든 문항은 ①~⑤ 중 하나 또는 "건너뜀"을 골라야 제출됩니다.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn pri" id="mGo">첫 미응답 문항으로 이동 (${miss[0].id})</button><button class="btn" id="mSkip">남은 ${miss.length}문항을 건너뜀으로 하고 제출</button></div>` });
      $('#mGo', p.body).onclick = () => { p.close(); curSec = miss[0].sec; renderNav(); renderQ(miss[0].id); };
      $('#mSkip', p.body).onclick = () => { miss.forEach(q => D.answers[q.id] = { c: 0 }); save(); p.close(); send(); };
      return;
    }
    send();
  }
  async function send() {
    const btn = $('#submit'); btn.disabled = true; btn.textContent = '제출 중…';
    const answers = {}; Object.keys(D.answers).forEach(k => { const a = D.answers[k]; if (a.c == null) return; answers[k] = { c: +a.c, t: +a.c >= 1 && a.t != null ? +a.t : null, m: U.clean(a.m, 300) }; });
    try {
      const r = await U.API.submit({ token: D.token, field: D.field, role: D.role || '', answers, ver: SFD_CONFIG.version, started: D.started });
      const s = Calc.respSummary({ answers });
      ls.set(SK, { id: r.id, at: new Date().toISOString() }); ls.del(DK); D = null; done(r.id, s);
    } catch (e) {
      btn.disabled = false; btn.textContent = '제출';
      U.pop({ title: '제출 실패', key: 'err', w: 520, h: 260, html: `<p class="red">제출하지 못했습니다: ${esc(e.message)}</p><p>답변은 이 기기에 그대로 저장돼 있습니다. 네트워크를 확인한 뒤 다시 "제출"을 눌러 주세요.</p>` });
    }
  }
  function done(id, s) {
    main.innerHTML = `<div class="start"><div class="card"><div class="bd done"><div class="dic">✅</div><h2>제출이 완료되었습니다. 감사합니다.</h2>
      <div class="note">접수번호</div><div class="no">${esc(id)}</div>
      <p class="lead">답변 ${s.n}문항 · 건너뜀 ${s.s}문항. 응답은 무기명으로 통계 처리되며 개선 과제 도출에만 사용됩니다.</p>
      ${U.mode() === 'local' ? '<div class="badge warn">로컬 시험 모드: 응답이 이 기기 브라우저에만 저장되었습니다</div>' : ''}
      <div style="margin-top:16px"><button class="btn" id="again">다른 분이 이 기기로 새로 응답하기</button></div></div></div></div>`;
    $('#again').onclick = () => { D = null; start(); };
  }
  start();
})();
