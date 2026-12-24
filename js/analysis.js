/* analysis.js — 결과 분석: 부문별 수준 / 문항별 결과 / 분야별 인식 차이 */
(function () {
  const { $, $$, esc, ls } = U;
  let R = null, tab = ls.get('sfd_an_tab', 'sec'), fSec = ls.get('sfd_an_sec', ''), sortBy = ls.get('sfd_an_sort', 'no');
  Admin.init('analysis.html', (res, body, first) => {
    R = res;
    if (first || !$('#anTabs')) {
      body.innerHTML = `<div class="kpis" id="anK"></div><div class="subtabs" id="anTabs"><button data-t="sec">부문별 수준</button><button data-t="q">문항별 결과</button><button data-t="fld">분야별 인식 차이</button></div><div id="anBody" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>`;
      $$('#anTabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; ls.set('sfd_an_tab', tab); draw(); });
    }
    const low = R.secs.filter(s => s.cur != null).sort((a, b) => a.cur - b.cur)[0], big = R.secs.filter(s => s.gap != null).sort((a, b) => b.gap - a.gap)[0];
    const K = [['평균 현 수준', U.f1(R.cur) || '—', '', Calc.lvName(R.cur) || '응답 없음', 'c1', '산식: Σ 현 수준 ÷ 답변 수(건너뜀 제외, 응답 단위 합산)'], ['평균 목표 수준', U.f1(R.tgt) || '—', '', '3년 후 필요 수준', 'c2', '산식: Σ 목표 ÷ 답변 수 · 목표 미선택 응답은 기본 목표 적용 · 목표가 현 수준보다 낮으면 현 수준으로 봄'], ['GAP', U.f1(R.gap) || '—', '', '목표 − 현 수준', 'c5', '산식: 평균 목표 − 평균 현 수준'],
      ['가장 낮은 부문', low ? U.f1(low.cur) : '—', '', low ? low.name : '—', 'c3'], ['GAP 최대 부문', big ? U.f1(big.gap) : '—', '', big ? big.name : '—', 'c4'], ['건너뜀 비율', R.skipRate == null ? '—' : U.pct(R.skipRate).replace('%', ''), '%', '답하기 어려운 문항 비율', 'c6', '산식: 건너뜀 ÷ (답변 + 건너뜀)']];
    $('#anK').innerHTML = K.map(k => `<div class="kpi ${k[4]}" title="${esc(k[5] || k[3])}"><div class="t">${k[0]}</div><div class="v ${k[0] === 'GAP' && R.gap >= 1.5 ? 'red' : ''}">${k[1]}<small>${k[2]}</small></div><div class="s" title="${esc(k[3])}">${esc(k[3])}</div></div>`).join('');
    draw();
  });
  function draw() {
    $$('#anTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    const el = $('#anBody');
    if (tab === 'sec') secView(el); else if (tab === 'q') qView(el); else fldView(el);
    U.bindExcel(el);
  }
  function secView(el) {
    const rows = R.secs.map(s => `<tr class="cl" data-s="${s.code}"><td class="l"><b>${esc(s.name)}</b></td><td class="num">${s.qn}</td><td class="num">${s.n}</td><td class="num">${s.skipRate == null ? '' : U.pct(s.skipRate)}</td>
      <td class="num ${Admin.hcls(s.cur)}"><b>${U.f1(s.cur)}</b></td><td class="num">${U.f1(s.tgt)}</td><td class="num ${s.gap >= 1.5 ? 'red' : ''}">${U.f1(s.gap)}</td><td>${s.cur == null ? '<span class="mut">응답 없음</span>' : esc(Calc.lvName(s.cur))}</td><td class="num">${s.tasks}</td></tr>`).join('');
    const svg = bars();
    el.innerHTML = `<div class="grid2" style="grid-template-columns:1.25fr 1fr"><div class="card"><div class="hd">부문별 수준 <span class="st">행을 누르면 그 부문 문항별 결과</span><span class="sp"></span><button class="xls" data-xls="tbS" data-name="부문별수준">⬇ 엑셀</button></div>
      <div class="bd np"><table class="tb" id="tbS"><thead><tr><th>부문</th><th>문항</th><th>답변 수</th><th>건너뜀</th><th>평균 현 수준</th><th>평균 목표</th><th>GAP</th><th>단계</th><th>과제</th></tr></thead><tbody>${rows}</tbody></table></div></div>
      <div class="card"><div class="hd">부문별 현 수준 vs 목표 <span class="st">막대 = 현 수준 · 세로선 = 목표</span></div><div class="bd">${svg}</div></div></div>`;
    $$('#tbS tr.cl').forEach(tr => tr.onclick = () => { fSec = tr.dataset.s; ls.set('sfd_an_sec', fSec); tab = 'q'; ls.set('sfd_an_tab', tab); draw(); });
  }
  function bars() {
    const W = 520, rh = 24, L = 150, H = R.secs.length * rh + 30, sx = v => L + (v - 0) / 5 * (W - L - 20);
    let g = '';
    for (let v = 0; v <= 5; v++) g += `<line x1="${sx(v)}" y1="4" x2="${sx(v)}" y2="${H - 22}" stroke="var(--line2)"/><text x="${sx(v)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="var(--sub)">${v}</text>`;
    R.secs.forEach((s, i) => { const y = 6 + i * rh;
      g += `<text x="${L - 6}" y="${y + 13}" font-size="11.5" text-anchor="end" fill="var(--txt)">${esc(s.code + '. ' + s.short.slice(0, 11))}</text>`;
      if (s.cur != null) { g += `<rect x="${L}" y="${y + 3}" width="${sx(s.cur) - L}" height="13" rx="3" fill="var(--l5b)"/><text x="${sx(s.cur) + 4}" y="${y + 13}" font-size="11" fill="var(--txt)">${U.f1(s.cur)}</text>`;
        g += `<line x1="${sx(s.tgt)}" y1="${y}" x2="${sx(s.tgt)}" y2="${y + 19}" stroke="var(--red)" stroke-width="2.5"/>`; }
      else g += `<text x="${L + 4}" y="${y + 13}" font-size="11" fill="var(--mut)">응답 없음</text>`; });
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:100%">${g}</svg><div class="note">수준: 1 수작업 · 2 정보화 · 3 실시간 · 4 실시간 제어 · 5 예측·CPS</div>`;
  }
  function qView(el) {
    el.innerHTML = `<div class="card" style="flex:1"><div class="hd">문항별 결과 <span class="st">행을 누르면 답안별 분포·분야별 평균·의견</span><span class="sp"></span>
      <select class="inp" id="qSec"><option value="">전체 부문</option>${SFD_SECTIONS.map(s => `<option value="${s.code}" ${s.code === fSec ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <select class="inp" id="qSort">${[['no', '번호순'], ['gap', 'GAP 큰 순'], ['cur', '현 수준 낮은 순'], ['skip', '건너뜀 많은 순'], ['sd', '의견 차이 큰 순']].map(o => `<option value="${o[0]}" ${o[0] === sortBy ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
      <input class="inp" id="qFind" placeholder="문항 검색" style="width:150px"><span class="note" id="qCnt"></span><button class="xls" data-xls="tbQ" data-name="문항별결과">⬇ 엑셀</button></div>
      <div class="bd np"><table class="tb" id="tbQ"></table></div><div class="hd" style="border-top:1px solid var(--line2);border-bottom:0">${Admin.legend}</div></div>`;
    const render = () => {
      let list = R.qs.filter(x => !fSec || x.sec === fSec); const k = $('#qFind').value.trim(); if (k) list = list.filter(x => (x.id + x.q.q + x.q.area).indexOf(k) >= 0);
      const nv = v => v == null ? -1 : v;
      if (sortBy === 'gap') list.sort((a, b) => nv(b.gap) - nv(a.gap)); else if (sortBy === 'cur') list.sort((a, b) => (a.cur == null ? 9 : a.cur) - (b.cur == null ? 9 : b.cur)); else if (sortBy === 'skip') list.sort((a, b) => b.skip - a.skip); else if (sortBy === 'sd') list.sort((a, b) => nv(b.sd) - nv(a.sd));
      $('#tbQ').innerHTML = `<thead><tr><th>No</th><th>세부영역</th><th>진단 문항</th><th>중요도</th><th>답변</th><th>건너뜀</th><th>분포</th><th>평균 현 수준</th><th>평균 목표</th><th>GAP</th><th>의견 차이</th><th>의견</th></tr></thead><tbody>${list.map(x => `<tr class="cl" data-q="${x.id}">
        <td class="txt nw"><b>${x.id}</b></td><td>${esc(x.q.area)}</td><td class="l" style="min-width:260px">${esc(x.q.q)}</td><td class="${x.q.imp === '상' ? 'red' : ''}">${x.q.imp}</td><td class="num">${x.n}</td><td class="num">${x.skip}</td><td data-v="${x.dist.slice(1).join('/')}">${Admin.dist(x.dist)}</td>
        <td class="num ${Admin.hcls(x.cur)}"><b>${U.f1(x.cur)}</b></td><td class="num">${U.f1(x.tgt)}</td><td class="num ${x.gap >= 1.5 ? 'red' : ''}">${U.f1(x.gap)}</td><td class="num">${U.f1(x.sd)}</td><td class="num">${x.memos.length || ''}</td></tr>`).join('') || '<tr><td colspan="12" class="empty">조건에 맞는 문항이 없습니다</td></tr>'}</tbody>`;
      $('#qCnt').textContent = `${list.length}문항`;
      $$('#tbQ tr.cl').forEach(tr => tr.onclick = () => Admin.qPop(R.qs.find(x => x.id === tr.dataset.q)));
    };
    $('#qSec').onchange = e => { fSec = e.target.value; ls.set('sfd_an_sec', fSec); render(); };
    $('#qSort').onchange = e => { sortBy = e.target.value; ls.set('sfd_an_sort', sortBy); render(); };
    $('#qFind').oninput = render; render();
  }
  function fldView(el) {
    const fl = SFD_FIELDS.filter(f => R.fields[f.code]);
    const head = `<tr><th>부문</th>${fl.map(f => `<th title="${esc(f.name)}">${esc(f.name.replace(/\(.*\)/, ''))}<br><span class="note">${R.fields[f.code]}명</span></th>`).join('')}<th>전체</th><th>최대-최소</th></tr>`;
    const body = R.secs.map(s => { const vals = fl.map(f => { const b = s.byField[f.code]; return b && b.n ? b.sum / b.n : null; }); const ok = vals.filter(v => v != null);
      const spread = ok.length > 1 ? Math.max(...ok) - Math.min(...ok) : null;
      return `<tr><td class="l"><b>${esc(s.name)}</b></td>${fl.map((f, i) => { const b = s.byField[f.code]; const v = vals[i]; const few = b && b.n < 3;
        return `<td class="c ${v == null ? 'hx' : few ? 'hx' : Admin.hcls(v)}" title="${b ? b.n + '개 답변' : '답변 없음'}">${v == null ? '' : U.f1(v)}</td>`; }).join('')}<td class="c ${Admin.hcls(s.cur)}">${U.f1(s.cur)}</td><td class="num ${spread >= 1 ? 'red' : ''}">${U.f1(spread)}</td></tr>`; }).join('');
    el.innerHTML = `<div class="card" style="flex:1"><div class="hd">담당 분야별 인식 차이 <span class="st">같은 부문을 분야마다 어떻게 보는가 · 칸 = 평균 현 수준</span><span class="sp"></span><button class="xls" data-xls="tbH" data-name="분야별인식차이">⬇ 엑셀</button></div>
      <div class="bd np">${fl.length ? `<table class="tb hm" id="tbH"><thead>${head}</thead><tbody>${body}</tbody></table>` : '<div class="empty">아직 응답이 없습니다</div>'}</div>
      <div class="hd" style="border-top:1px solid var(--line2);border-bottom:0;font-weight:400"><span class="note">흐린 칸 = 답변 3개 미만(참고만) · 최대-최소 1.0 이상(빨강)은 분야 간 인식 차이가 커서 인터뷰로 확인이 필요한 부문입니다.</span></div></div>`;
  }
})();
