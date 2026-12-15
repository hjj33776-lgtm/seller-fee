/* seller. — 국내 셀러 수수료 계산기
   요율 출처: 각 사 공식 공개 안내, 2026-12-15 확인.
   서버 호출·저장 없음. 모든 계산은 이 파일 안에서 끝난다. */

(function () {
  'use strict';

  var VAT = 1.1;           // 부가세 별도 표기 → 실제 차감
  var CONFIRMED = '2026-12-15';

  /* ───────── 데이터: 쿠팡 카테고리(대분류 기본 수수료, 부가세 별도) ─────────
     출처: 쿠팡 마켓플레이스 카테고리별 판매 수수료 표(표 기준일 2019-11-25, 2026-12-15 현재 게시) */
  var COUPANG_CATS = [
    { key: 'ce',      label: '가전·디지털 (기본 7.8%)',              rate: 7.8,  big: true },
    { key: 'life',    label: '생활용품 (기본 7.8%)',                  rate: 7.8 },
    { key: 'beauty',  label: '뷰티 (기본 9.6%)',                      rate: 9.6 },
    { key: 'baby',    label: '출산·유아 (기본 10%)',                  rate: 10 },
    { key: 'car',     label: '자동차용품 (기본 10%)',                 rate: 10 },
    { key: 'fashion', label: '패션 (기본 10.5%)',                     rate: 10.5 },
    { key: 'food',    label: '식품 (기본 10.6%)',                     rate: 10.6 },
    { key: 'furn',    label: '가구·홈인테리어 (기본 10.8%)',          rate: 10.8 },
    { key: 'book',    label: '도서·음반 (기본 10.8%)',                rate: 10.8 },
    { key: 'stat',    label: '문구·사무용품 (기본 10.8%)',            rate: 10.8 },
    { key: 'sports',  label: '스포츠·레저 (기본 10.8%)',              rate: 10.8 },
    { key: 'toy',     label: '완구·취미 (기본 10.8%)',                rate: 10.8 },
    { key: 'kitchen', label: '주방용품 (기본 10.8%)',                 rate: 10.8 },
    { key: 'pet',     label: '반려·애완용품 (기본 10.8%)',            rate: 10.8 },
    { key: 'custom',  label: '직접 입력 (소분류 요율)',               rate: 8 }
  ];

  /* 스마트스토어: Npay 수수료(부가세 포함, 2025-10-01 결제분부터)
     출처: 스마트스토어 고객센터 [정산관리] 매출 규모에 따른 Npay 수수료 기준 */
  var SS_GRADES = [
    { key: 'tiny', label: '영세 1.947%',  rate: 1.947 },
    { key: 's1',   label: '중소1 2.563%', rate: 2.563 },
    { key: 's2',   label: '중소2 2.728%', rate: 2.728 },
    { key: 's3',   label: '중소3 3.003%', rate: 3.003 },
    { key: 'gen',  label: '일반 3.630%',  rate: 3.630 }
  ];

  /* 배민배달·쿠팡이츠 상생 요금제 (부가세 별도, 2025-02-26 ~ 2028-02-25)
     배달비는 구간별 범위의 상한을 기본값으로 둔다(지역 할인 전). */
  var TIERS = [
    { key: 't1', label: '1구간 · 상위 35% 이내(신규) · 7.8%', fee: 7.8, delivery: 3400 },
    { key: 't2', label: '2구간 · 35% 초과~50% · 6.8%',         fee: 6.8, delivery: 3100 },
    { key: 't3', label: '3구간 · 50% 초과~80% · 6.8%',         fee: 6.8, delivery: 2900 },
    { key: 't4', label: '4구간 · 80% 초과~100% · 2.0%',        fee: 2.0, delivery: 2900 }
  ];

  var SOURCES = [
    { p: '쿠팡', item: '판매수수료', rate: '카테고리별 4~10.9%', vat: '별도', links: [
      ['https://marketplace.coupang.com/information-center/almyeon-alsurog-deo-joheun-kupang-susuryo-2', '쿠팡 수수료 안내'],
      ['https://cloud.mkt.coupang.com/Fee-Table', '카테고리별 표']] },
    { p: '쿠팡', item: '배송비 수수료', rate: '배송비의 3%', vat: '별도', links: [
      ['https://helpseller.coupangcorp.com/hc/ko/articles/360023048413', 'Wing 판매자 도움말']] },
    { p: '쿠팡', item: '판매자서비스이용료', rate: '월 55,000원 (배송비 제외 월 매출 100만원 이상, 가전·컴퓨터·디지털 500만원)', vat: '포함', links: [
      ['https://marketplace.coupang.com/information-center/almyeon-alsurog-deo-joheun-kupang-susuryo-2', '쿠팡 수수료 안내']] },
    { p: '스마트스토어', item: 'Npay 수수료', rate: '영세 1.947% ~ 일반 3.630%', vat: '포함', links: [
      ['https://help.sell.smartstore.naver.com/faq/content.help?faqId=5004', 'Npay 수수료 기준']] },
    { p: '스마트스토어', item: '판매수수료', rate: '표기 2.73%(부가세 별도) = 정산 3% / 판매자 마케팅 0.91% = 1%', vat: '표기 별도·정산 포함', links: [
      ['https://help.sell.smartstore.naver.com/faq/content.help?faqId=15759', '판매수수료 정산 기준']] },
    { p: '11번가', item: '판매수수료', rate: '카테고리별 (공개 자료 7~13%, 도서 15%) — 정확한 값은 셀러오피스 공지', vat: '자료마다 표기 다름', links: [
      ['https://cs.11st.co.kr/page/seller', '11번가 판매자 고객센터'],
      ['https://www.11st.co.kr/annc/AnncMainPreview.tmall?anncCd=05', '판매이용약관']] },
    { p: '배달의민족', item: '배민배달 중개이용료', rate: '7.8% (상생 요금제 2.0~7.8%)', vat: '별도', links: [
      ['https://ceo.baemin.com/guide/12699', '배민배달의 이해']] },
    { p: '배달의민족', item: '가게배달·픽업 중개이용료', rate: '6.8%', vat: '별도', links: [
      ['https://ceo.baemin.com/guide/G52001', '가게배달의 이해']] },
    { p: '배달의민족', item: '사장님 부담 배달비', rate: '건당 1,900~3,400원 (구간별, 지역 할인 전)', vat: '별도', links: [
      ['https://ceo.baemin.com/guide/13419', '상생 요금제 배달비']] },
    { p: '쿠팡이츠', item: '중개이용료', rate: '7.8% (상생 요금제 2.0~7.8%)', vat: '별도', links: [
      ['https://partners.coupangeats.com/onboarding/', '쿠팡이츠 입점 안내']] },
    { p: '쿠팡이츠', item: '결제대행사 수수료', rate: '주문금액의 3%', vat: '별도', links: [
      ['https://store.coupangeats.com/merchant/app/fee', '서비스 이용요금']] },
    { p: '쿠팡이츠', item: '포장 중개이용료', rate: '6.8% (2026-04-01부터, 전통시장·영세 매장 예외)', vat: '별도', links: [
      ['https://news.coupang.com/archives/59590/', '쿠팡 뉴스룸']] }
  ];

  /* ───────── helpers ───────── */
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function pct(n, base) { return base > 0 ? (n / base * 100) : 0; }
  function num(el, fallback) {
    var v = parseInt(String(el.value).replace(/[^0-9-]/g, ''), 10);
    return isNaN(v) ? (fallback || 0) : v;
  }
  function fnum(el, fallback) {
    var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
    return isNaN(v) ? (fallback || 0) : v;
  }
  function ceil100(n) { return Math.ceil(n / 100) * 100; }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var $ = function (id) { return document.getElementById(id); };

  /* ───────── 상태 읽기 ───────── */
  var defaults = { price: 30000, cost: 12000, ship: 0, dfee: 3400, agent: 3000, units: 100, fixed: 0, goal: 5000,
                   coupgCat: 'life', ssGrade: 'gen', ssType: '3', st11: '13', tier: 't1' };
  var st11Touched = false;

  function readCtx() {
    var cat = COUPANG_CATS.filter(function (c) { return c.key === $('coupgCat').value; })[0] || COUPANG_CATS[0];
    var catRate = cat.key === 'custom' ? fnum($('coupgCustom'), 8) : cat.rate;
    var grade = SS_GRADES.filter(function (g) { return g.key === $('ssGrade').value; })[0] || SS_GRADES[4];
    var tier = TIERS.filter(function (t) { return t.key === $('tier').value; })[0] || TIERS[0];
    return {
      price: num($('price')), cost: num($('cost')), ship: num($('ship')),
      dfee: num($('dfee')), agent: num($('agent')),
      units: num($('units')), fixed: num($('fixed')), goal: num($('goal')),
      catRate: catRate, catLabel: cat.label, catBig: !!cat.big,
      grade: grade, ssSale: fnum($('ssType'), 3), st11: fnum($('st11'), 13),
      st11Flag: !st11Touched, tier: tier
    };
  }

  /* ───────── 채널 정의 ─────────
     각 채널은 (가격, ctx)로 수수료 줄과 결과를 만든다. */
  function channels(ctx) {
    var p = ctx.price;

    /* 공통: 배달앱 배달비 부담 */
    var dfeeVat = Math.round(ctx.dfee * VAT);

    return [
      /* ---- 온라인 마켓 ---- */
      {
        id: 'coupang', group: 'market', name: '쿠팡', mode: '판매자배송 · 카테고리 수수료',
        rate: ctx.catRate * VAT / 100, shipRate: 0.03 * VAT,
        deliveryCost: 0,
        fees: function (price) {
          return [
            ['판매수수료 ' + ctx.catRate + '% + 부가세', Math.round(price * ctx.catRate * VAT / 100)],
            ['배송비 수수료 3% + 부가세', ctx.ship > 0 ? Math.round(ctx.ship * 0.03 * VAT) : 0]
          ];
        },
        fixed: function () {
          var monthlySales = p * ctx.units;
          var need = ctx.catBig ? 5000000 : 1000000;
          return monthlySales >= need && monthlySales > 0
            ? { amount: 55000, basis: '판매자서비스이용료 — 배송비 제외 월 매출 ' + won(monthlySales) + '원 ≥ 기준 ' + won(need) + '원' }
            : { amount: 0, basis: '판매자서비스이용료 없음 — 배송비 제외 월 매출 ' + won(monthlySales) + '원 < 기준 ' + won(need) + '원' };
        },
        notes: ['요율은 부가세 별도 공개라 실제 차감은 ×1.1입니다.', '수수료는 할인·쿠폰이 적용된 최종 결제금액 기준입니다.'],
        flags: []
      },
      {
        id: 'smartstore', group: 'market', name: '스마트스토어', mode: ctx.grade.label + ' · 판매수수료 ' + ctx.ssSale + '%',
        rate: (ctx.grade.rate + ctx.ssSale) / 100, shipRate: ctx.grade.rate / 100,
        deliveryCost: 0,
        fees: function (price) {
          return [
            ['Npay 수수료 ' + ctx.grade.rate + '%', Math.round(price * ctx.grade.rate / 100)],
            ['판매수수료 ' + ctx.ssSale + '%', Math.round(price * ctx.ssSale / 100)],
            ['배송비 Npay ' + ctx.grade.rate + '%', ctx.ship > 0 ? Math.round(ctx.ship * ctx.grade.rate / 100) : 0]
          ];
        },
        fixed: function () { return { amount: 0, basis: '스마트스토어는 개설·등록·월 이용료가 없습니다.' }; },
        notes: ['Npay 수수료와 판매수수료 모두 부가세 포함 금액으로 이미 계산돼 있습니다.', 'Npay는 배송비에도 붙고, 판매수수료는 상품금액에만 붙습니다.'],
        flags: []
      },
      {
        id: 'eleven', group: 'market', name: '11번가', mode: '카테고리 수수료 ' + ctx.st11 + '% (직접 입력)',
        rate: ctx.st11 / 100, shipRate: 0,
        deliveryCost: 0,
        fees: function (price) {
          return [['판매수수료 ' + ctx.st11 + '%', Math.round(price * ctx.st11 / 100)]];
        },
        fixed: function () { return { amount: 0, basis: '서버이용료 등은 조건이 확인되지 않아 넣지 않았습니다.' }; },
        notes: ['11번가는 카테고리별 요율표가 셀러오피스 로그인 뒤에만 있습니다. 공개 자료 기준 7~13%(도서 15%)입니다.', '서버이용료·제휴수수료가 붙는 조건이 있으니 셀러오피스에서 확인하세요.'],
        flags: ctx.st11Flag ? ['요율 확인 필요'] : []
      },

      /* ---- 배달·포장 ---- */
      {
        id: 'baemin_delivery', group: 'delivery', name: '배민배달', mode: '배민 라이더 배달 · ' + ctx.tier.label,
        rate: ctx.tier.fee * VAT / 100, shipRate: 0,
        deliveryCost: dfeeVat,
        fees: function (price) {
          return [['중개이용료 ' + ctx.tier.fee + '% + 부가세', Math.round(price * ctx.tier.fee * VAT / 100)]];
        },
        fixed: function () { return { amount: 0, basis: '배민은 월 고정 이용료를 공개하지 않습니다(광고비는 월 고정비 칸에).' }; },
        notes: ['사장님 부담 배달비 ' + won(ctx.dfee) + '원 + 부가세 = ' + won(dfeeVat) + '원을 비용으로 뺐습니다.', '고객이 내는 배달팁은 매출에 잡히지 않습니다.'],
        flags: []
      },
      {
        id: 'baemin_store', group: 'delivery', name: '가게배달', mode: '직접 배달 · 대행사 · 6.8%',
        rate: 6.8 * VAT / 100, shipRate: 0,
        deliveryCost: ctx.agent,
        fees: function (price) { return [['중개이용료 6.8% + 부가세', Math.round(price * 6.8 * VAT / 100)]]; },
        fixed: function () { return { amount: 0, basis: '월 고정 이용료 없음.' }; },
        notes: ['대행료 ' + won(ctx.agent) + '원을 비용으로 뺐습니다. 직접 배달이면 0으로 바꾸세요.', '배달팁은 사장님이 직접 정하고, 그 돈은 매출에 포함되지 않습니다.'],
        flags: []
      },
      {
        id: 'baemin_pickup', group: 'delivery', name: '배민 픽업', mode: '포장 주문 · 6.8%',
        rate: 6.8 * VAT / 100, shipRate: 0,
        deliveryCost: 0,
        fees: function (price) { return [['중개이용료 6.8% + 부가세', Math.round(price * 6.8 * VAT / 100)]]; },
        fixed: function () { return { amount: 0, basis: '월 고정 이용료 없음.' }; },
        notes: ['배달비가 없는 대신 손님이 직접 가지러 옵니다.', '메뉴 구성·가격은 배달과 같게 운영해야 합니다(플랫폼 정책).'],
        flags: []
      },
      {
        id: 'eats_delivery', group: 'delivery', name: '쿠팡이츠 배달', mode: '쿠팡이츠 배달 · ' + ctx.tier.label,
        rate: (ctx.tier.fee * VAT + 3 * VAT) / 100, shipRate: 0,
        deliveryCost: dfeeVat,
        fees: function (price) {
          return [
            ['중개이용료 ' + ctx.tier.fee + '% + 부가세', Math.round(price * ctx.tier.fee * VAT / 100)],
            ['결제대행사 수수료 3% + 부가세', Math.round(price * 3 * VAT / 100)]
          ];
        },
        fixed: function () { return { amount: 0, basis: '월 고정 이용료는 공개되어 있지 않습니다.' }; },
        notes: ['쿠팡이츠는 결제대행사 수수료 3%(별도)가 중개이용료와 따로 붙습니다.', '주문금액은 할인 전 판매가 기준이고, 사장님 부담 배달비 ' + won(dfeeVat) + '원을 비용으로 뺐습니다.'],
        flags: []
      },
      {
        id: 'eats_pickup', group: 'delivery', name: '쿠팡이츠 포장', mode: '포장 주문 · 6.8%',
        rate: (6.8 * VAT + 3 * VAT) / 100, shipRate: 0,
        deliveryCost: 0,
        fees: function (price) {
          return [
            ['중개이용료 6.8% + 부가세', Math.round(price * 6.8 * VAT / 100)],
            ['결제대행사 수수료 3% + 부가세', Math.round(price * 3 * VAT / 100)]
          ];
        },
        fixed: function () { return { amount: 0, basis: '월 고정 이용료 없음.' }; },
        notes: ['포장 중개이용료 6.8%는 2026-04-01부터 적용됐습니다. 전통시장·영세 매장은 무료 프로모션 대상일 수 있습니다.'],
        flags: []
      }
    ];
  }

  /* ───────── 계산 ───────── */
  function evaluate(ch, ctx) {
    var p = ctx.price;
    var gross = p + (ch.group === 'market' ? ctx.ship : 0);
    var lines = ch.fees(p).filter(function (l) { return l[1] !== 0; });
    var feeTotal = lines.reduce(function (s, l) { return s + l[1]; }, 0);
    var fx = ch.fixed();
    var fixedTotal = fx.amount + ctx.fixed;
    var fixedPer = ctx.units > 0 ? fixedTotal / ctx.units : 0;
    var net = gross - feeTotal - ch.deliveryCost - ctx.cost - fixedPer;
    var contrib = gross - feeTotal - ch.deliveryCost - ctx.cost;
    return {
      ch: ch, gross: gross, lines: lines, feeTotal: feeTotal, fixed: fixedTotal, fixedBasis: fx.basis,
      deliveryCost: ch.deliveryCost, net: net, contrib: contrib, fixedPer: fixedPer,
      rate: pct(net, p)
    };
  }

  /* 역산: 목표 실수령을 만드는 판매가 */
  function solvePrice(ch, ctx) {
    var fixedTotal = ch.fixed().amount + ctx.fixed;
    var fixedPer = ctx.units > 0 ? fixedTotal / ctx.units : 0;
    var shipRevenue = ch.group === 'market' ? ctx.ship * (1 - (ch.shipRate || 0)) : 0;
    var denom = 1 - (ch.rate || 0);
    if (!(denom > 0.01)) return null;
    var p = (ctx.goal + ctx.cost + ch.deliveryCost + fixedPer - shipRevenue) / denom;
    if (!isFinite(p)) return null;
    return Math.max(0, ceil100(p));
  }

  /* ───────── 렌더 ───────── */
  function renderCard(res, best) {
    var ch = res.ch;
    var price = $('price') && num($('price'));
    var base = price || 1;
    var feeW = Math.max(0, Math.min(100, pct(res.feeTotal, base)));
    var costW = Math.max(0, Math.min(100 - feeW, pct($('cost') ? num($('cost')) : 0, base)));
    var fixW = Math.max(0, Math.min(100 - feeW - costW, pct(res.fixedPer, base)));
    var netW = Math.max(0, 100 - feeW - costW - fixW);
    var good = res.net > 0;

    var brk = res.lines.map(function (l) {
      return '<div><dt>' + esc(l[0]) + '</dt><dd>−' + won(l[1]) + '원</dd></div>';
    }).join('');
    if (res.deliveryCost > 0) brk += '<div><dt>사장님 부담 배달비(원가 아님)</dt><dd>−' + won(res.deliveryCost) + '원</dd></div>';
    brk += '<div><dt>상품 원가</dt><dd>−' + won(ctxNow.cost) + '원</dd></div>';
    if (res.fixedPer > 0) brk += '<div><dt>고정비 나눈 몫</dt><dd>−' + won(res.fixedPer) + '원</dd></div>';
    brk += '<div><dt>실수령</dt><dd>' + won(res.net) + '원</dd></div>';

    var flags = (ch.flags || []).map(function (f) {
      return '<span class="badge warn">' + esc(f) + '</span>';
    }).join('');

    return '' +
      '<article class="card' + (best ? ' best' : '') + '">' +
        '<div class="card-h"><h3>' + esc(ch.name) + '</h3>' +
          (best ? '<span class="badge best">가장 많이 남음</span>' : '') + flags +
        '</div>' +
        '<p class="mode">' + esc(ch.mode) + '</p>' +
        '<p class="net' + (good ? '' : ' neg') + '">' + won(res.net) + '<small>원</small></p>' +
        '<p class="margin">마진율 <b>' + res.rate.toFixed(1) + '%</b> · 수수료 ' + won(res.feeTotal) + '원' +
          (res.fixedPer > 0 ? ' · 고정비 몫 ' + won(res.fixedPer) + '원' : '') + '</p>' +
        '<div class="bar" role="img" aria-label="판매가 대비 수수료·원가·고정비·남는 돈 비율">' +
          '<span class="b-fee" style="width:' + feeW.toFixed(1) + '%"></span>' +
          '<span class="b-cost" style="width:' + costW.toFixed(1) + '%"></span>' +
          '<span class="b-fix" style="width:' + fixW.toFixed(1) + '%"></span>' +
          '<span class="b-net" style="width:' + netW.toFixed(1) + '%"></span>' +
        '</div>' +
        '<div class="legend"><span><i style="background:#c8503f"></i>수수료</span><span><i style="background:#c9a227"></i>원가</span>' +
          '<span><i style="background:#8e8e8e"></i>고정비</span><span><i style="background:#1c6b4d"></i>남는 돈</span></div>' +
        '<details><summary>수수료 내역 보기</summary><dl class="brk">' + brk + '</dl>' +
          '<p class="note">' + esc(res.fixedBasis) + '</p>' +
          ch.notes.map(function (n) { return '<p class="note">' + n + '</p>'; }).join('') +
        '</details>' +
      '</article>';
  }

  var ctxNow = { cost: 0 };

  function render() {
    var ctx = readCtx();
    ctxNow = ctx;
    var chs = channels(ctx);
    var res = chs.map(function (c) { return evaluate(c, ctx); });

    var market = res.filter(function (r) { return r.ch.group === 'market'; });
    var delivery = res.filter(function (r) { return r.ch.group === 'delivery'; });

    [['cardsMarket', market], ['cardsDelivery', delivery]].forEach(function (pair) {
      var host = $(pair[0]);
      var list = pair[1];
      var max = Math.max.apply(null, list.map(function (r) { return r.net; }));
      host.innerHTML = list.map(function (r) { return renderCard(r, r.net === max && max > 0); }).join('');
    });

    /* 요약 */
    var bestM = market.reduce(function (a, b) { return b.net > a.net ? b : a; }, market[0]);
    var worstM = market.reduce(function (a, b) { return b.net < a.net ? b : a; }, market[0]);
    var v = $('verdict');
    if (bestM && ctx.price > 0) {
      v.innerHTML = '<p class="big">이 상품을 ' + won(ctx.price) + '원에 팔면 — 온라인 마켓에서 가장 많이 남는 곳</p>' +
        '<p class="name"><b>' + esc(bestM.ch.name) + '</b><span class="cur">' + esc(bestM.ch.mode) + '</span></p>' +
        '<p class="amt">' + won(bestM.net) + '원</p>' +
        '<p class="fine">가장 적은 ' + esc(worstM.ch.name) + '보다 <b>' + won(bestM.net - worstM.net) + '원</b> 더 남습니다.</p>';
    } else {
      v.innerHTML = '<p class="big">판매가를 넣으면 여기에 요약이 나옵니다.</p>';
    }

    var q = $('quick');
    if (q) {
      var rows = [
        ['수수료', won(bestM.feeTotal) + '원'],
        ['원가', won(ctx.cost) + '원'],
        ['마진율', bestM.rate.toFixed(1) + '%']
      ];
      q.innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('');
    }
    $('quickNote').textContent = '배달·포장은 주문 구조가 달라 아래에서 따로 비교합니다.';

    /* 역산 */
    var tb = $('targetTbl').querySelector('tbody');
    tb.innerHTML = res.map(function (r) {
      var need = solvePrice(r.ch, ctx);
      if (need === null) {
        return '<tr><td class="ch">' + esc(r.ch.name) + '</td><td colspan="3">이 구조로는 목표액을 만들 수 없습니다(수수료율 100% 이상).</td></tr>';
      }
      var lines = r.ch.fees(need).filter(function (l) { return l[1] !== 0; });
      var fee = lines.reduce(function (s, l) { return s + l[1]; }, 0);
      var fx = (r.ch.fixed().amount + ctx.fixed) / (ctx.units > 0 ? ctx.units : 1);
      var net = need + (r.ch.group === 'market' ? ctx.ship : 0) - fee - r.ch.deliveryCost - ctx.cost - fx;
      var diff = need - ctx.price;
      return '<tr><td class="ch">' + esc(r.ch.name) + '<br><span class="micro">' + esc(r.ch.mode) + '</span></td>' +
        '<td class="up">' + won(need) + '원</td>' +
        '<td>−' + won(fee) + '원</td>' +
        '<td>' + won(net) + '원' + (Math.abs(diff) >= 100 ? '<br><span class="micro">지금보다 ' + won(Math.abs(diff)) + '원 ' + (diff > 0 ? '높게' : '낮게') + '</span>' : '') + '</td></tr>';
    }).join('');

    /* 손익분기 */
    var bb = $('beTbl').querySelector('tbody');
    bb.innerHTML = res.map(function (r) {
      var need = r.contrib > 0 && r.fixed > 0 ? Math.ceil(r.fixed / r.contrib) : null;
      var beTxt = r.fixed <= 0 ? '고정비 없음' : (need === null ? '<span class="down">손실 구조</span>' : '<span class="up">' + won(need) + '건</span>');
      return '<tr><td class="ch">' + esc(r.ch.name) + '</td>' +
        '<td>' + won(r.contrib) + '원</td>' +
        '<td>' + won(r.fixed) + '원</td>' +
        '<td>' + beTxt + '</td></tr>';
    }).join('');
    $('beNote').textContent = '이번 달 ' + won(ctx.units) + '건을 판다고 가정했습니다. 건당 남는 돈에 고정비를 넣지 않은 값이고, 고정비를 건당으로 나눈 몫은 위 카드에 반영돼 있습니다. 고정비가 0이면 손익분기는 따질 필요가 없습니다.';

    /* 요율 출처 */
    var sb = $('srcTbl').querySelector('tbody');
    sb.innerHTML = SOURCES.map(function (s) {
      var links = s.links.map(function (l) {
        return '<a href="' + esc(l[0]) + '" target="_blank" rel="noopener">' + esc(l[1]) + '</a>';
      }).join(' · ');
      return '<tr><td class="ch">' + esc(s.p) + '</td><td>' + esc(s.item) + '</td><td>' + esc(s.rate) + '</td>' +
        '<td>' + esc(s.vat) + '</td><td>' + links + '</td><td>' + CONFIRMED + '</td></tr>';
    }).join('');
  }

  /* ───────── 초기화 ───────── */
  function fillSelect(id, items, value, labelFn, valueFn) {
    var el = $(id);
    labelFn = labelFn || function (it) { return it.label; };
    el.innerHTML = items.map(function (it) {
      var v = valueFn ? valueFn(it) : it.key;
      return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(labelFn(it)) + '</option>';
    }).join('');
  }

  function bindMoney() {
    ['price', 'cost', 'ship', 'dfee', 'agent', 'units', 'fixed', 'goal'].forEach(function (id) {
      var el = $(id);
      el.addEventListener('input', function () {
        var digits = el.value.replace(/[^0-9]/g, '');
        if (digits.length > 12) digits = digits.slice(0, 12);
        el.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
        render();
      });
    });
  }

  function fmtMoney(id) {
    var el = $(id);
    var digits = el.value.replace(/[^0-9]/g, '');
    el.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
  }

  function init() {
    ['price', 'cost', 'ship', 'dfee', 'agent', 'units', 'fixed', 'goal'].forEach(fmtMoney);
    fillSelect('coupgCat', COUPANG_CATS, defaults.coupgCat);
    fillSelect('ssGrade', SS_GRADES, defaults.ssGrade);
    fillSelect('tier', TIERS, defaults.tier);
    $('ssType').value = defaults.ssType;
    $('st11').value = defaults.st11;

    /* 쿠팡 직접 입력 칸 */
    var wrap = document.createElement('label');
    wrap.className = 'fld';
    wrap.id = 'fldCustom';
    wrap.hidden = true;
    wrap.innerHTML = '<span class="lb">쿠팡 수수료율 직접 입력 <span class="tag">부가세 별도</span></span>' +
      '<span class="money"><input id="coupgCustom" inputmode="decimal" value="8" step="0.1"><i>%</i></span>' +
      '<small class="hint">Wing 상품 등록 화면에 뜬 요율을 그대로 넣으세요.</small>';
    $('coupgCat').closest('.fld').after(wrap);

    $('coupgCat').addEventListener('change', function () {
      $('fldCustom').hidden = $('coupgCat').value !== 'custom';
      render();
    });
    $('coupgCustom').addEventListener('input', render);

    $('ssGrade').addEventListener('change', render);
    $('ssType').addEventListener('change', render);
    $('tier').addEventListener('change', function () {
      var t = TIERS.filter(function (x) { return x.key === $('tier').value; })[0];
      if (t) { $('dfee').value = t.delivery.toLocaleString('ko-KR'); }
      render();
    });
    $('st11').addEventListener('input', function () { st11Touched = true; render(); });

    bindMoney();

    $('btnReset').addEventListener('click', function () {
      $('price').value = defaults.price.toLocaleString('ko-KR');
      $('cost').value = defaults.cost.toLocaleString('ko-KR');
      $('ship').value = String(defaults.ship);
      $('dfee').value = defaults.dfee.toLocaleString('ko-KR');
      $('agent').value = defaults.agent.toLocaleString('ko-KR');
      $('units').value = defaults.units.toLocaleString('ko-KR');
      $('fixed').value = String(defaults.fixed);
      $('goal').value = defaults.goal.toLocaleString('ko-KR');
      $('coupgCat').value = defaults.coupgCat;
      $('ssGrade').value = defaults.ssGrade;
      $('tier').value = defaults.tier;
      $('ssType').value = defaults.ssType;
      $('st11').value = defaults.st11;
      st11Touched = false;
      $('fldCustom').hidden = true;
      render();
    });

    $('btnSample').addEventListener('click', function () {
      $('price').value = '29,900';
      $('cost').value = '11,000';
      $('dfee').value = '3,400';
      $('agent').value = '3,000';
      $('units').value = '120';
      $('fixed').value = '300,000';
      $('goal').value = '7,000';
      $('coupgCat').value = 'life';
      $('ssGrade').value = 's2';
      $('tier').value = 't1';
      $('ssType').value = '3';
      st11Touched = true;
      $('st11').value = '10';
      $('fldCustom').hidden = true;
      render();
    });

    $('btnPrint').addEventListener('click', function () { window.print(); });

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.__seller = { readCtx: readCtx, evaluate: evaluate, solvePrice: solvePrice, channels: channels, render: render };
})();
