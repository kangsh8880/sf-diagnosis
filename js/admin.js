/* admin.js — 관리자 화면 공통 틀: 메뉴·뉴스바·기준시각 배지·잠금(관리자 키)·자동 갱신 */
var Admin = (function () {
  const { $, esc } = U;
  function init(page, render) {
    document.body.classList.add('adm');
    U.header(page, { news: true });
    const main = $('#main');
    main.innerHTML = '<div class="strip" id="strip"><span class="badge" id="asOf"><span class="skel"></span></span><span id="stripInfo"></span><span id="trust"></span><span class="sp"></span><span class="note" id="stripNote"></span><button class="xls" id="fullXls" title="요약·부문·문항·과제·분야별·응답자·응답 원본을 시트별로 한 파일에">⬇ 전체 결과 엑셀</button></div><div id="body" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:10px"></div>';
    const body = $('#body');
    let first = true;
    let reload = null;
    reload = U.adminLoad((items, at, err) => {
      if (err) {
        const locked = /관리자 키|권한|key/i.test(err.message);
        $('#asOf').className = 'badge err'; $('#asOf').textContent = locked ? '관리자 키 필요' : '불러오기 실패';
        if (first || locked) { body.innerHTML = U.lockCard(locked ? '응답 결과는 관리자만 볼 수 있습니다. 관리자 키를 입력하세요.' : '응답을 불러오지 못했습니다: ' + err.message + ' — ⚙ 설정에서 GAS 주소·관리자 키를 확인하세요.'); U.bindLock(reload); }
        U.news([`<span class="r">응답 불러오기 실패: ${esc(err.message)}</span>`]);
        return;
      }
      const R = Calc.run(items, U.cfg().defTarget, { exclude: !!U.cfg().excludeFlagged });
      const ex = !!U.cfg().excludeFlagged;
      $('#trust').innerHTML = R.flagged.length ? `<span class="badge ${ex ? 'ok' : 'warn'}" title="같은 단계 일괄 응답(답변 20개 이상 중 90% 이상 같은 단계) · 건너뜀 90% 이상 · 문항당 4초 미만(답변 30개 이상) — 가설 판정이므로 응답 현황에서 내용을 확인하세요">신뢰도 점검 대상 ${R.flagged.length}건 · ${ex ? '분석에서 제외 중' : '분석에 포함 중'}</span> <button class="xls" id="trustTg">${ex ? '포함하기' : '제외하기'}</button>` : '<span class="badge ok" title="같은 단계 일괄·건너뜀 과다·너무 빠른 응답 점검">신뢰도 점검 대상 0건</span>';
      if ($('#trustTg')) $('#trustTg').onclick = () => { U.saveCfg({ excludeFlagged: !ex }); reload(); };
      $('#fullXls').onclick = () => fullExcel(R);
      const t = new Date(at); $('#asOf').className = 'badge ok'; $('#asOf').textContent = `${U.pad(t.getHours())}:${U.pad(t.getMinutes())} 기준 · 60초마다 갱신`;
      $('#stripInfo').innerHTML = `응답자 <b>${R.respN}</b>명 · 문항 ${SFD_QUESTIONS.length}개 · 기본 목표 수준 ${R.defTarget}(목표 미선택 응답에 적용)`;
      $('#stripNote').textContent = U.mode() === 'local' ? '로컬 시험 모드: 이 브라우저에 저장된 응답만 집계합니다' : '';
      news(R);
      render(R, body, first); first = false; U.bindExcel(document);
    });
    return reload;
  }
  // 전체 결과 엑셀(시트별 1파일): 요약·부문별·문항별·과제·분야별 인식·응답자·응답 원본
  async function fullExcel(R) {
    if (!window.XLSX) { U.toast('엑셀 라이브러리(js/lib/xlsx.full.min.js)를 불러오지 못했습니다'); return; }
    let META = {}; try { META = (await U.API.loadTasks()).tasks || {}; } catch (e) { }
    const L = SFD_LEVELS, f1 = v => v == null ? '' : Math.round(v * 10) / 10, pc = v => v == null ? '' : Math.round(v * 1000) / 10;
    const sheets = {
      '요약': [['항목', '값', '설명'], ['응답자 수(명)', R.respN, R.excluded ? `신뢰도 점검 대상 ${R.excluded}건 제외` : '전체 포함'], ['평균 현 수준', f1(R.cur), Calc.lvName(R.cur)], ['평균 목표 수준', f1(R.tgt), `목표 미선택 응답은 기본 목표 ${R.defTarget} 적용`], ['GAP', f1(R.gap), '목표 − 현 수준'],
        ['문항 응답률(%)', pc(R.ansRate), '(답변 + 건너뜀) ÷ (응답자 × 문항 수)'], ['건너뜀 비율(%)', pc(R.skipRate), '건너뜀 ÷ (답변 + 건너뜀)'], ['도출 과제(건)', R.tasks.length, 'GAP > 0 문항'], ['기준 시각', U.fmtTime(new Date().toISOString()), '']],
      '부문별': [['부문', '문항 수', '답변 수', '건너뜀 비율(%)', '평균 현 수준', '평균 목표', 'GAP', '단계', '과제 수']].concat(R.secs.map(s => [s.name, s.qn, s.n, pc(s.skipRate), f1(s.cur), f1(s.tgt), f1(s.gap), Calc.lvName(s.cur), s.tasks])),
      '문항별': [['No', '부문', '세부영역', '진단 문항', '중요도', '월결산 영향', '답변', '건너뜀', '①', '②', '③', '④', '⑤', '평균 현 수준', '평균 목표', 'GAP', '의견 차이(표준편차)', '의견 수', '우선순위 점수']]
        .concat(R.qs.map(x => [x.id, x.q.sec, x.q.area, x.q.q, x.q.imp, x.q.close ? '●' : '', x.n, x.skip, x.dist[1], x.dist[2], x.dist[3], x.dist[4], x.dist[5], f1(x.cur), f1(x.tgt), f1(x.gap), f1(x.sd), x.memos.length, x.score])),
      '과제리스트': [['순위', 'No', '부문', '진단 문항', '현 수준', '목표', 'GAP', '중요도', '월결산', '점수', '구분', '과제명', '과제 그룹', '담당 부서', '기한', '상태']]
        .concat(R.tasks.map(t => { const m = META[t.id] || {}; return [t.rank, t.id, t.x.q.sec, t.x.q.q, f1(t.x.cur), f1(t.x.tgt), f1(t.x.gap), t.x.q.imp, t.x.q.close ? '●' : '', t.x.score, t.kind === '단기' ? '단기(→ ③)' : '중장기(→ ⑤)', m.name || t.rec, m.grp || '', m.owner || t.x.q.dept, m.due || '', m.st || '검토']; })),
      '분야별인식': [['부문'].concat(SFD_FIELDS.map(f => f.name))].concat(R.secs.map(s => [s.name].concat(SFD_FIELDS.map(f => { const b = s.byField[f.code]; return b && b.n ? f1(b.sum / b.n) : ''; })))),
      '응답자': [['접수번호', '제출 시각', '담당 분야', '직위 구분', '답변', '건너뜀', '소요 시간(분)', '신뢰도 점검', '분석 포함']].concat(R.all.map(r => [r.id, U.fmtTime(r.ts), Calc.fieldName(r.field), r.role || '', r._f.n, r._f.s, r._f.min == null ? '' : Math.round(r._f.min), r._f.list.join(', '), R.resp.indexOf(r) >= 0 || R.resp.some(x => x.id === r.id) ? 'Y' : 'N'])),
      '응답원본': [['접수번호', '담당 분야', '문항', '현 수준(0=건너뜀)', '목표(0=건너뜀, 빈칸=미선택)', '의견']].concat([].concat(...R.all.map(r => Object.keys(r.answers).sort().map(k => [r.id, Calc.fieldName(r.field), k, +r.answers[k].c, r.answers[k].t == null ? '' : +r.answers[k].t, r.answers[k].m || ''])))),
    };
    const wb = XLSX.utils.book_new();
    Object.keys(sheets).forEach(n => { const ws = XLSX.utils.aoa_to_sheet(sheets[n]); ws['!cols'] = sheets[n][0].map((h, i) => ({ wch: Math.min(60, Math.max(8, ...sheets[n].slice(0, 300).map(r => String(r[i] == null ? '' : r[i]).length * 1.5))) })); XLSX.utils.book_append_sheet(wb, ws, n); });
    const d = new Date(); XLSX.writeFile(wb, `스마트팩토리진단_전체결과_${d.getFullYear()}${U.pad(d.getMonth() + 1)}${U.pad(d.getDate())}_${U.pad(d.getHours())}${U.pad(d.getMinutes())}.xlsx`);
  }
  function news(R) {
    if (!R.respN) { U.news([]); return; }
    const today = U.ymd(new Date()); const tN = R.resp.filter(r => String(r.id).indexOf('R-' + today) === 0).length;
    const last = R.resp.slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts))).slice(0, 15);
    const lowSec = R.secs.filter(s => s.cur != null).sort((a, b) => a.cur - b.cur)[0];
    const it = [`<b>응답자 ${R.respN}명</b> (오늘 ${tN}명)`, `평균 현 수준 <b class="b">${U.f1(R.cur)}</b> → 목표 ${U.f1(R.tgt)}`, `건너뜀 ${U.pct(R.skipRate)}`];
    if (lowSec) it.push(`<span class="r">가장 낮은 부문: ${esc(lowSec.name)} ${U.f1(lowSec.cur)}</span>`);
    if (R.tasks.length) it.push(`<span class="r">우선 과제 1위: ${esc(R.tasks[0].id)} ${esc(R.tasks[0].rec)}</span>`, `도출 과제 ${R.tasks.length}건`);
    last.forEach(r => it.push(`✅ <span class="b">${esc(r.id)}</span> ${esc(Calc.fieldName(r.field))} ${esc(U.fmtTime(r.ts).slice(5))}`));
    U.news(it);
  }
  // 공통: 수준 숫자 → 색 칸 클래스
  const hcls = v => v == null ? 'hx' : 'h' + Math.min(5, Math.max(1, Math.round(v)));
  const dist = d => { const t = d.reduce((a, b) => a + b, 0); if (!t) return '<span class="mut">—</span>';
    return `<div class="dist" title="① ${d[1]} · ② ${d[2]} · ③ ${d[3]} · ④ ${d[4]} · ⑤ ${d[5]} · 건너뜀 ${d[0]}">${[1, 2, 3, 4, 5, 0].map(k => d[k] ? `<i class="lv${k}" style="width:${d[k] / t * 100}%"></i>` : '').join('')}</div>`; };
  const legend = '<span class="note">분포: <i class="chip" style="background:var(--l1b)">①</i> <i class="chip" style="background:var(--l2b)">②</i> <i class="chip" style="background:var(--l3b)">③</i> <i class="chip" style="background:var(--l4b)">④</i> <i class="chip" style="background:var(--l5b)">⑤</i> <i class="chip" style="background:var(--skipb)">건너뜀</i></span>';
  // 문항 상세 팝업(결과 분석·과제 리스트 공용)
  function qPop(x) {
    const q = x.q; const tot = x.n + x.skip;
    const rows = q.ans.map((t, i) => { const c = x.dist[i + 1]; return `<tr><td class="num"><b>${'①②③④⑤'[i]}</b></td><td class="l">${esc(t)}</td><td class="num">${c}</td><td><div class="bar"><i class="lv${i + 1}" style="width:${tot ? c / tot * 100 : 0}%"></i></div></td></tr>`; }).join('')
      + `<tr><td>⏭</td><td class="l mut">건너뜀</td><td class="num">${x.skip}</td><td><div class="bar"><i class="lv0" style="width:${tot ? x.skip / tot * 100 : 0}%"></i></div></td></tr>`;
    const bf = Object.keys(x.byField).map(f => `<tr><td class="l">${esc(Calc.fieldName(f))}</td><td class="num">${x.byField[f].n}</td><td class="num ${hcls(x.byField[f].sum / x.byField[f].n)}"><b>${U.f1(x.byField[f].sum / x.byField[f].n)}</b></td></tr>`).join('') || '<tr><td colspan="3" class="mut">응답 없음</td></tr>';
    const memos = x.memos.map(m => `<li><span class="chip">${esc(Calc.fieldName(m.field))} · ${'①②③④⑤'[m.c - 1]}</span> ${esc(m.m)}</li>`).join('') || '<li class="mut">의견 없음</li>';
    U.pop({ title: `${q.id} · ${esc(q.area)}`, key: 'q', w: 860, h: 640, html: `
      <div style="font-weight:700;font-size:15px;margin-bottom:4px">${esc(q.q)}</div><div class="note" style="margin-bottom:10px">확인 포인트: ${esc(q.chk)} · 중요도 ${q.imp}${q.close ? ' · 월결산 영향' : ''}</div>
      <div class="kpis" style="margin-bottom:10px"><div class="kpi c1"><div class="t">응답(건너뜀)</div><div class="v">${x.n}<small>(${x.skip})</small></div></div><div class="kpi c2"><div class="t">평균 현 수준</div><div class="v">${U.f1(x.cur) || '—'}</div><div class="s">${Calc.lvName(x.cur)}</div></div>
        <div class="kpi c3"><div class="t">평균 목표</div><div class="v">${U.f1(x.tgt) || '—'}</div><div class="s">직접 ${x.tN} · 기본 ${x.tDef} · 건너뜀 ${x.tSkip}</div></div><div class="kpi c5"><div class="t">GAP</div><div class="v ${x.gap >= 1.5 ? 'red' : ''}">${U.f1(x.gap) || '—'}</div><div class="s">의견 차이(표준편차) ${U.f1(x.sd) || '—'}</div></div></div>
      <b>답안별 응답 수</b><table class="tb" style="margin:6px 0 12px"><thead><tr><th>단계</th><th>답안 예문</th><th>응답</th><th>비율</th></tr></thead><tbody>${rows}</tbody></table>
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:12px"><div><b>분야별 평균</b><table class="tb hm" style="margin-top:6px"><thead><tr><th>담당 분야</th><th>응답</th><th>평균</th></tr></thead><tbody>${bf}</tbody></table></div>
      <div><b>의견</b><ul style="margin:6px 0;padding-left:18px;line-height:1.7">${memos}</ul><b>과제 후보</b><div class="note" style="font-size:13px;line-height:1.7">단기(→ ③): ${esc(q.ts)}<br>중장기(→ ⑤): ${esc(q.tl)}</div></div></div>` });
  }
  return { init, hcls, dist, legend, qPop };
})();
