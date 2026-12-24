/* status.js — 응답 현황: 응답자 수·응답률·분야별 응답·응답자 목록(무기명) */
(function () {
  const { $, $$, esc } = U;
  let R = null;
  Admin.init('index.html', (res, body, first) => {
    R = res;
    if (first || !$('#stK')) body.innerHTML = `<div class="kpis" id="stK"></div>
      <div class="grid2"><div class="card"><div class="hd">담당 분야별 응답자 <span class="st">명</span><span class="sp"></span><button class="xls" data-xls="tbF" data-name="분야별응답">⬇ 엑셀</button></div><div class="bd np"><table class="tb" id="tbF"></table></div></div>
      <div class="card"><div class="hd">응답자 목록 <span class="st">무기명 · 행을 누르면 응답 내용</span><span class="sp"></span><input class="inp" id="fq" placeholder="접수번호·분야 검색" style="width:180px"><span class="note" id="fc"></span><button class="xls" data-xls="tbR" data-name="응답자목록">⬇ 엑셀</button></div><div class="bd np"><table class="tb" id="tbR"></table></div></div></div>`;
    const today = 'R-' + U.ymd(new Date());
    const last = R.resp.slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts)))[0];
    const K = [['응답자 수', R.respN, '명', `오늘 ${R.resp.filter(r => String(r.id).indexOf(today) === 0).length}명`, 'c1'],
      ['문항 응답률', R.ansRate == null ? '—' : U.pct(R.ansRate).replace('%', ''), '%', '답변 + 건너뜀 ÷ (응답자 × 문항)', 'c2'],
      ['건너뜀 비율', R.skipRate == null ? '—' : U.pct(R.skipRate).replace('%', ''), '%', `건너뜀 ${R.allSkip}건`, 'c3'],
      ['1인 평균 답변', R.respN ? Math.round(R.allN / R.respN) : '—', '문항', `전체 ${SFD_QUESTIONS.length}문항 중`, 'c4'],
      ['신뢰도 점검 대상', R.flagged.length, '건', R.excluded ? `분석 제외 ${R.excluded}건` : '분석에 포함 중', 'c5', '같은 단계 일괄 응답(답변 20개 이상 중 90% 이상) · 건너뜀 90% 이상 · 문항당 4초 미만(답변 30개 이상)'],
      ['최근 제출', last ? U.fmtTime(last.ts).slice(5) : '—', '', last ? esc(last.id) : '제출 없음', 'c6']];
    $('#stK').innerHTML = K.map(k => `<div class="kpi ${k[4]}" title="${esc(k[5] || k[3])}"><div class="t">${k[0]}</div><div class="v">${k[1]}<small>${k[2]}</small></div><div class="s">${k[3]}</div></div>`).join('');
    const mx = Math.max(1, ...Object.values(R.fields));
    $('#tbF').innerHTML = `<thead><tr><th>담당 분야</th><th>관련 부문</th><th>응답자</th><th>비율</th></tr></thead><tbody>${SFD_FIELDS.map(f => { const n = R.fields[f.code] || 0;
      return `<tr><td class="l"><b>${esc(f.name)}</b></td><td class="l note">${f.secs.join(' · ') || '—'}</td><td class="num">${n}</td><td><div class="bar"><i style="width:${n / mx * 100}%"></i></div></td></tr>`; }).join('')}</tbody>`;
    const inc = new Set(R.resp.map(r => r.id));
    const rows = R.all.slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts))).map(r => { const s = Calc.respSummary(r); const fl = r._f.list;
      return `<tr class="cl" data-id="${esc(r.id)}"><td class="txt">${esc(r.id)}</td><td>${esc(U.fmtTime(r.ts))}</td><td class="l">${esc(Calc.fieldName(r.field))}</td><td>${esc(r.role || '—')}</td><td class="num">${s.n}</td><td class="num">${s.s}</td><td class="num">${Math.round((s.n + s.s) / s.total * 100)}%</td>
        <td class="num">${r._f.min == null ? '—' : Math.round(r._f.min)}</td><td class="l">${fl.length ? `<span class="red">${esc(fl.join(', '))}</span>` : '<span class="mut">정상</span>'}</td><td>${inc.has(r.id) ? '포함' : '<span class="red">제외</span>'}</td></tr>`; }).join('');
    $('#tbR').innerHTML = `<thead><tr><th>접수번호</th><th>제출 시각</th><th>담당 분야</th><th>직위 구분</th><th>답변</th><th>건너뜀</th><th>응답률</th><th>소요(분)</th><th>신뢰도 점검</th><th>분석</th></tr></thead><tbody>${rows || '<tr><td colspan="10" class="empty">아직 제출된 응답이 없습니다</td></tr>'}</tbody>`;
    const filt = () => { const k = $('#fq').value.trim(); let c = 0; $$('#tbR tbody tr.cl').forEach(tr => { const on = !k || tr.innerText.indexOf(k) >= 0; tr.style.display = on ? '' : 'none'; if (on) c++; }); $('#fc').textContent = `${c}건`; };
    $('#fq').oninput = filt; filt();
    $$('#tbR tr.cl').forEach(tr => tr.onclick = () => detail(tr.dataset.id));
  });
  function detail(id) {
    const r = R.all.find(x => x.id === id); if (!r) return; const s = Calc.respSummary(r);
    const html = SFD_SECTIONS.map(sc => { const qs = SFD_QUESTIONS.filter(q => q.sec === sc.code);
      return `<tr><td colspan="4" class="l" style="background:var(--h2)"><b>${esc(sc.name)}</b></td></tr>` + qs.map(q => { const a = r.answers[q.id];
        const c = a ? +a.c : null; return `<tr><td class="txt">${q.id}</td><td class="l">${esc(q.q)}</td><td class="${c ? Admin.hcls(c) : 'hx'}"><b>${c == null ? '—' : c === 0 ? '건너뜀' : '①②③④⑤'[c - 1]}</b>${a && a.t ? ` → ${'①②③④⑤'[a.t - 1]}` : a && a.t === 0 && +a.c >= 1 ? ' → 건너뜀' : ''}</td><td class="l note">${esc(a && a.m || '')}</td></tr>`; }).join(''); }).join('');
    U.pop({ title: `응답 내용 · ${esc(id)}`, key: 'resp', w: 900, h: 640, html: `<div class="note" style="margin-bottom:8px">${esc(Calc.fieldName(r.field))} · ${esc(r.role || '직위 미응답')} · ${esc(U.fmtTime(r.ts))} 제출 · 답변 ${s.n} · 건너뜀 ${s.s} (무기명)</div>
      <table class="tb"><thead><tr><th>No</th><th>문항</th><th>현 수준 → 목표</th><th>의견</th></tr></thead><tbody>${html}</tbody></table>` });
  }
})();
