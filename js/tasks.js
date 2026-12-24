/* tasks.js — 과제 리스트: GAP 있는 문항을 우선순위 점수 순으로 자동 도출, 과제명·그룹·담당·기한·상태 관리
   점수 = GAP × 중요도 가중치(상 3·중 2·하 1) + 월결산 영향 2 · 현 수준 3 미만 = 단기 과제(→ ③), 3 이상 = 중장기 과제(→ ⑤) */
(function () {
  const { $, $$, esc, ls } = U;
  let R = null, META = null, dirty = false, fSec = '', fKind = '', fSt = '', view = ls.get('sfd_tk_view', 'sec');
  const fold = new Set(ls.get('sfd_tk_fold', []));
  const ST = ['검토', '확정', '진행', '완료', '보류'];
  Admin.init('tasks.html', async (res, body, first) => {
    R = res;
    if (META == null) { try { const t = await U.API.loadTasks(); META = t.tasks || {}; } catch (e) { META = {}; U.toast('과제 관리 정보를 불러오지 못했습니다: ' + e.message, 4000); } }
    if (!first && dirty && $('#tkTb')) { $('#tkNote').textContent = '저장하지 않은 변경이 있어 표 자동 갱신을 멈췄습니다'; return; }
    if (first || !$('#tkK')) body.innerHTML = `<div class="kpis" id="tkK"></div>
      <div class="grid2" style="grid-template-columns:1fr 300px"><div class="card"><div class="hd"><span class="nw">개선 과제 리스트</span> <span class="st nw">노란 칸 입력 후 저장</span><span class="sp"></span>
        <select class="inp" id="tkSec"><option value="">전체 부문</option>${SFD_SECTIONS.map(s => `<option value="${s.code}">${esc(s.name)}</option>`).join('')}</select>
        <select class="inp" id="tkKind"><option value="">단기·중장기</option><option>단기</option><option>중장기</option></select>
        <select class="inp" id="tkSt"><option value="">전체 상태</option>${ST.map(s => `<option>${s}</option>`).join('')}</select>
        <span class="subtabs" id="tkView"><button data-v="sec">부문별</button><button data-v="rank">우선순위 순</button></span><span class="note" id="tkCnt"></span><button class="btn pri" id="tkSave" disabled>저장</button><button class="xls" data-xls="tkTb" data-name="과제리스트">⬇ 엑셀</button></div>
        <div class="bd np"><table class="tb" id="tkTb"></table></div><div class="hd" style="border-top:1px solid var(--line2);border-bottom:0;font-weight:400"><span class="note" id="tkNote">점수 = GAP × 중요도(상 3·중 2·하 1) + 월결산 영향 2 · 같은 원인·시스템 과제는 같은 "과제 그룹"으로 묶어 실행 과제로 통합하세요.</span></div></div>
      <div class="card"><div class="hd">부문별 과제 <span class="sp"></span><button class="xls" data-xls="tkSum" data-name="부문별과제">⬇ 엑셀</button></div><div class="bd np"><table class="tb" id="tkSum"></table></div></div></div>`;
    $('#tkSec').onchange = e => { fSec = e.target.value; table(); }; $('#tkKind').onchange = e => { fKind = e.target.value; table(); }; $('#tkSt').onchange = e => { fSt = e.target.value; table(); };
    $('#tkSave').onclick = save;
    $$('#tkView button').forEach(b => b.onclick = () => { view = b.dataset.v; ls.set('sfd_tk_view', view); table(); });
    draw();
  });
  const meta = id => META[id] || {};
  function draw() {
    const T = R.tasks; const st = s => T.filter(t => (meta(t.id).st || '검토') === s).length;
    const K = [['도출 과제', T.length, '건', `문항 ${SFD_QUESTIONS.length}개 중 GAP 있음`, 'c1', '산식: GAP > 0 문항 · 점수 = GAP × 중요도(상 3·중 2·하 1) + 월결산 영향 2'], ['단기(→ ③)', T.filter(t => t.kind === '단기').length, '건', '현 수준 3 미만', 'c3'], ['중장기(→ ⑤)', T.filter(t => t.kind === '중장기').length, '건', '현 수준 3 이상', 'c2'],
      ['확정·진행', st('확정') + st('진행'), '건', `확정 ${st('확정')} · 진행 ${st('진행')}`, 'c4'], ['완료', st('완료'), '건', `보류 ${st('보류')}`, 'c6'], ['과제 그룹', new Set(T.map(t => meta(t.id).grp).filter(Boolean)).size, '개', '실행 과제로 묶은 수', 'c5']];
    $('#tkK').innerHTML = K.map(k => `<div class="kpi ${k[4]}" title="${esc(k[5] || k[3])}"><div class="t">${k[0]}</div><div class="v">${k[1]}<small>${k[2]}</small></div><div class="s">${k[3]}</div></div>`).join('');
    table(); summary();
  }
  function table() {
    const list = R.tasks.filter(t => (!fSec || t.sec === fSec) && (!fKind || t.kind === fKind) && (!fSt || (meta(t.id).st || '검토') === fSt));
    const rowOf = t => { const x = t.x, m = meta(t.id);
      return `<tr data-id="${t.id}"><td class="num"><b>${t.rank}</b></td><td class="txt cl nw" style="cursor:pointer" title="문항 상세"><b class="blue">${t.id}</b></td><td class="l nw">${esc(SFD_SECTIONS.find(z => z.code === x.q.sec).short)}</td><td class="l" style="min-width:260px">${esc(x.q.q)}</td><td class="num">${x.n}${x.n < 3 ? '<br><span class="note">잠정</span>' : ''}</td>
        <td class="num ${Admin.hcls(x.cur)}"><b>${U.f1(x.cur)}</b></td><td class="num">${U.f1(x.tgt)}</td><td class="num ${x.gap >= 1.5 ? 'red' : ''}">${U.f1(x.gap)}</td><td class="${x.q.imp === '상' ? 'red' : ''}">${x.q.imp}</td><td>${x.q.close ? '●' : ''}</td><td class="num"><b>${U.f1(x.score)}</b></td>
        <td><span class="chip ${t.kind === '단기' ? 's' : 'l'}">${t.kind === '단기' ? '단기(→ ③)' : '중장기(→ ⑤)'}</span></td>
        <td><input data-k="name" value="${esc(m.name || t.rec)}" style="min-width:220px"></td><td><input data-k="grp" value="${esc(m.grp || '')}" placeholder="예: MES-ERP 실시간 I/F"></td><td><input data-k="owner" value="${esc(m.owner || x.q.dept)}"></td>
        <td><input data-k="due" type="date" value="${esc(m.due || '')}" style="min-width:130px"></td><td><select data-k="st">${ST.map(s => `<option ${(m.st || '검토') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`; };
    let body = '';
    if (view === 'rank') body = list.map(rowOf).join('');
    else SFD_SECTIONS.forEach(sc => { const l = list.filter(t => t.sec === sc.code); if (!l.length) return;
      const a = l.filter(t => t.kind === '단기').length, sc2 = l.reduce((p, t) => p + t.x.score, 0), off = fold.has(sc.code);
      body += `<tr class="grp" data-g="${sc.code}"><td colspan="17" class="l"><b>${off ? '▶' : '▼'} ${esc(sc.name)}</b> <span class="note">과제 ${l.length}건 · 단기 ${a} · 중장기 ${l.length - a} · 점수 합 ${U.f1(sc2)} · 부문 내 최고 순위 ${l[0].rank}위</span></td></tr>`;
      if (!off) body += l.map(rowOf).join(''); });
    $('#tkTb').innerHTML = `<thead><tr><th>순위</th><th>No</th><th>부문</th><th>진단 문항</th><th>답변</th><th>현 수준</th><th>목표</th><th>GAP</th><th>중요도</th><th>월결산</th><th>점수</th><th>구분</th><th>과제명(추천 → 수정 가능)</th><th>과제 그룹</th><th>담당 부서</th><th>기한</th><th>상태</th></tr></thead><tbody>${body || `<tr><td colspan="17" class="empty">${R.respN ? '조건에 맞는 과제가 없습니다' : '아직 응답이 없어 과제가 없습니다'}</td></tr>`}</tbody>`;
    $$('#tkView button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    $$('#tkTb tr.grp').forEach(tr => tr.onclick = () => { const g = tr.dataset.g; fold.has(g) ? fold.delete(g) : fold.add(g); ls.set('sfd_tk_fold', [...fold]); table(); });
    $('#tkCnt').textContent = `${list.length}건`;
    $$('#tkTb input,#tkTb select').forEach(i => i.oninput = i.onchange = () => { const id = i.closest('tr').dataset.id; const m = META[id] || (META[id] = {}); m[i.dataset.k] = U.clean(i.value, 120); dirty = true; $('#tkSave').disabled = false; $('#tkNote').textContent = '변경 사항이 있습니다 — 저장을 누르세요'; });
    $$('#tkTb td.cl').forEach(td => td.onclick = () => Admin.qPop(R.tasks.find(t => t.id === td.closest('tr').dataset.id).x));
  }
  function summary() {
    const rows = R.secs.map(s => { const l = R.tasks.filter(t => t.sec === s.code); return { s, n: l.length, a: l.filter(t => t.kind === '단기').length, b: l.filter(t => t.kind === '중장기').length, sc: l.reduce((p, t) => p + t.x.score, 0) }; });
    const tot = rows.reduce((p, r) => ({ n: p.n + r.n, a: p.a + r.a, b: p.b + r.b, sc: p.sc + r.sc }), { n: 0, a: 0, b: 0, sc: 0 });
    $('#tkSum').innerHTML = `<thead><tr><th>부문</th><th>과제</th><th>단기</th><th>중장기</th><th>점수 합</th></tr></thead><tbody>${rows.map(r => `<tr class="cl" data-s="${r.s.code}"><td class="l">${esc(r.s.name)}</td><td class="num"><b>${r.n}</b></td><td class="num">${r.a}</td><td class="num">${r.b}</td><td class="num">${U.f1(r.sc)}</td></tr>`).join('')}
      <tr><td style="background:var(--h2)"><b>합계</b></td><td class="num" style="background:var(--h2)"><b>${tot.n}</b></td><td class="num" style="background:var(--h2)">${tot.a}</td><td class="num" style="background:var(--h2)">${tot.b}</td><td class="num" style="background:var(--h2)">${U.f1(tot.sc)}</td></tr></tbody>`;
    $$('#tkSum tr.cl').forEach(tr => tr.onclick = () => { fSec = tr.dataset.s; $('#tkSec').value = fSec; table(); });
  }
  async function save() {
    const b = $('#tkSave'); b.disabled = true; b.textContent = '저장 중…';
    try { await U.API.saveTasks(META); dirty = false; $('#tkNote').textContent = '저장했습니다'; U.toast('과제 관리 정보를 저장했습니다'); draw(); }
    catch (e) { b.disabled = false; $('#tkNote').textContent = '저장 실패: ' + e.message; }
    finally { b.textContent = '저장'; }
  }
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
