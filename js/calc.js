/* calc.js — 진단 결과 계산 모듈(단일 계산 기준). 모든 관리자 화면이 이 결과만 사용
   응답 1건 = { id, ts, field, role, answers: { 'A-01': { c: 0~5 (0 = 건너뜀), t: 1~5|null, m: '의견' } } }
   평균은 응답 단위로 합산 후 나눔(문항 평균의 평균 금지). 목표를 고르지 않은 응답은 기본 목표(설정)를 씀 */
var Calc = (function () {
  const W = { '상': 3, '중': 2, '하': 1 };
  const LV = SFD_LEVELS;
  const lvName = v => v == null || isNaN(v) ? '' : LV[Math.min(4, Math.max(0, Math.round(v) - 1))];
  const fieldName = c => (SFD_FIELDS.find(f => f.code === c) || { name: c || '미선택' }).name;
  // 응답 신뢰도 점검(가설 판정, 분석 제외는 관리자가 선택): 같은 단계 일괄 응답 · 건너뜀 과다 · 너무 빠른 응답
  const RULE = { sameMinN: 20, sameShare: 0.9, skipShare: 0.9, fastMinN: 30, fastSecPerQ: 4 };
  function flags(r) {
    const f = []; let n = 0, s = 0; const cnt = [0, 0, 0, 0, 0, 0];
    Object.values(r.answers || {}).forEach(a => { const c = +a.c; if (c === 0) s++; else if (c >= 1 && c <= 5) { n++; cnt[c]++; } });
    if (n >= RULE.sameMinN && Math.max(...cnt.slice(1)) / n >= RULE.sameShare) f.push('같은 단계 일괄 응답');
    if (n + s > 0 && s / (n + s) >= RULE.skipShare) f.push('건너뜀 과다');
    const t0 = Date.parse(r.started), t1 = Date.parse(r.ts); const sec = (t1 - t0) / 1000;
    if (n >= RULE.fastMinN && isFinite(sec) && sec > 0 && sec / n < RULE.fastSecPerQ) f.push('너무 빠른 응답');
    return { list: f, n, s, min: isFinite(sec) && sec > 0 ? sec / 60 : null };
  }
  function run(items, defTarget, opt) {
    defTarget = +defTarget || 4; opt = opt || {};
    const all = (items || []).filter(r => r && r.answers).map(r => Object.assign({}, r, { _f: flags(r) }));
    const flagged = all.filter(r => r._f.list.length);
    items = opt.exclude ? all.filter(r => !r._f.list.length) : all;
    const Q = {}; SFD_QUESTIONS.forEach(q => Q[q.id] = { q, n: 0, skip: 0, sum: 0, tSum: 0, tN: 0, tDefN: 0, tSkip: 0, dist: [0, 0, 0, 0, 0, 0], byField: {}, memos: [] });
    const resp = items;
    const F = {}; // 분야별 응답자 수
    resp.forEach(r => {
      F[r.field] = (F[r.field] || 0) + 1;
      Object.keys(r.answers).forEach(id => {
        const s = Q[id]; if (!s) return; const a = r.answers[id]; const c = +a.c;
        if (c === 0) { s.skip++; s.dist[0]++; return; }
        if (!(c >= 1 && c <= 5)) return;
        s.n++; s.sum += c; s.dist[c]++;
        // 목표: 1~5 직접 선택 / 0 = 목표 건너뜀(목표 평균에서 제외) / 미선택 = 기본 목표
        const t = +a.t >= 1 && +a.t <= 5 ? +a.t : (a.t === 0 || a.t === '0') ? 0 : null;
        if (t) { s.tSum += Math.max(t, c); s.tN++; } else if (t === 0) { s.tSkip++; } else { s.tSum += Math.max(defTarget, c); s.tDefN++; }
        const bf = s.byField[r.field] || (s.byField[r.field] = { n: 0, sum: 0 }); bf.n++; bf.sum += c;
        if (a.m) s.memos.push({ id: r.id, field: r.field, c, m: a.m });
      });
    });
    const qs = SFD_QUESTIONS.map(q => { const s = Q[q.id]; const tot = s.n + s.skip;
      const cur = s.n ? s.sum / s.n : null, tc = s.tN + s.tDefN, tgt = s.n ? (tc ? s.tSum / tc : cur) : null;
      let sd = null; if (s.n > 1) { let v = 0; for (let k = 1; k <= 5; k++) v += s.dist[k] * Math.pow(k - cur, 2); sd = Math.sqrt(v / s.n); }
      const gap = cur != null ? Math.max(0, tgt - cur) : null;
      const score = gap != null && gap > 0 ? Math.round((gap * (W[q.imp] || 1) + (q.close ? 2 : 0)) * 10) / 10 : 0;
      return { id: q.id, sec: q.sec, q, n: s.n, skip: s.skip, tot, skipRate: tot ? s.skip / tot : null, cur, tgt, gap, sd, dist: s.dist, tDef: s.tDefN, tN: s.tN, tSkip: s.tSkip, byField: s.byField, memos: s.memos, score };
    });
    // 부문별: 응답 단위 합산
    const secs = SFD_SECTIONS.map(sc => { const list = qs.filter(x => x.sec === sc.code);
      const n = list.reduce((a, x) => a + x.n, 0), skip = list.reduce((a, x) => a + x.skip, 0), sum = list.reduce((a, x) => a + (x.cur || 0) * x.n, 0), tsum = list.reduce((a, x) => a + (x.tgt || 0) * x.n, 0);
      const cur = n ? sum / n : null, tgt = n ? tsum / n : null;
      const byField = {}; list.forEach(x => Object.keys(x.byField).forEach(f => { const b = byField[f] || (byField[f] = { n: 0, sum: 0 }); b.n += x.byField[f].n; b.sum += x.byField[f].sum; }));
      return { code: sc.code, name: sc.name, short: sc.short, qn: list.length, n, skip, skipRate: (n + skip) ? skip / (n + skip) : null, cur, tgt, gap: cur != null ? Math.max(0, tgt - cur) : null, byField,
        tasks: list.filter(x => x.score > 0).length };
    });
    const allN = qs.reduce((a, x) => a + x.n, 0), allSkip = qs.reduce((a, x) => a + x.skip, 0);
    const cur = allN ? qs.reduce((a, x) => a + (x.cur || 0) * x.n, 0) / allN : null, tgt = allN ? qs.reduce((a, x) => a + (x.tgt || 0) * x.n, 0) / allN : null;
    // 과제: GAP > 0 문항, 점수 큰 순 → 같으면 문항 순서
    const tasks = qs.filter(x => x.score > 0).sort((a, b) => b.score - a.score || SFD_QUESTIONS.indexOf(a.q) - SFD_QUESTIONS.indexOf(b.q))
      .map((x, i) => ({ rank: i + 1, id: x.id, sec: x.sec, x, kind: x.cur < 3 ? '단기' : '중장기', rec: x.cur < 3 ? x.q.ts : x.q.tl }));
    return { all, flagged, excluded: opt.exclude ? flagged.length : 0, resp, respN: resp.length, fields: F, qs, secs, tasks, allN, allSkip, cur, tgt, gap: cur != null ? Math.max(0, tgt - cur) : null,
      skipRate: (allN + allSkip) ? allSkip / (allN + allSkip) : null, ansRate: resp.length ? (allN + allSkip) / (resp.length * SFD_QUESTIONS.length) : null, defTarget };
  }
  // 응답 1건 요약(응답 현황용)
  function respSummary(r) { let n = 0, s = 0; Object.values(r.answers || {}).forEach(a => { if (+a.c === 0) s++; else if (+a.c >= 1) n++; }); return { n, s, total: SFD_QUESTIONS.length }; }
  const W_ = W;
  return { run, respSummary, lvName, fieldName, flags, RULE, W: W_ };
})();
