/* seller. — 국내 셀러 수수료 계산기
   요율 출처: 각 사 공식 공개 안내, 2026-12-15 확인.
   서버 호출·저장 없음. 모든 계산은 이 파일 안에서 끝난다. */

(function () {
  'use strict';

  var VAT = 1.1;                 // 부가세 별도 표기 → 실제 차감
  var CONFIRMED = '2026-12-15';

  /* ── 쿠팡 카테고리(대분류 기본 수수료, 부가세 별도) ──
     출처: 쿠팡 마켓플레이스 카테고리별 판매 수수료 표 (표 기준일 2019-11-25, 2026-12-15 현재 게시) */
  var COUPANG_CATS = [
    { key: 'ce',      label: '가전·디지털 (기본 7.8%)',     rate: 7.8,  big: true },
    { key: 'life',    label: '생활용품 (기본 7.8%)',        rate: 7.8 },
    { key: 'beauty',  label: '뷰티 (기본 9.6%)',            rate: 9.6 },
    { key: 'baby',    label: '출산·유아 (기본 10%)',        rate: 10 },
    { key: 'car',     label: '자동차용품 (기본 10%)',       rate: 10 },
    { key: 'fashion', label: '패션 (기본 10.5%)',           rate: 10.5 },
    { key: 'food',    label: '식품 (기본 10.6%)',           rate: 10.6 },
    { key: 'furn',    label: '가구·홈인테리어 (기본 10.8%)', rate: 10.8 },
    { key: 'book',    label: '도서·음반 (기본 10.8%)',      rate: 10.8 },
    { key: 'stat',    label: '문구·사무용품 (기본 10.8%)',  rate: 10.8 },
    { key: 'sports',  label: '스포츠·레저 (기본 10.8%)',    rate: 10.8 },
    { key: 'toy',     label: '완구·취미 (기본 10.8%)',      rate: 10.8 },
    { key: 'kitchen', label: '주방용품 (기본 10.8%)',       rate: 10.8 },
    { key: 'pet',     label: '반려·애완용품 (기본 10.8%)',  rate: 10.8 },
    { key: 'custom',  label: '직접 입력 (소분류 요율)',     rate: 8 }
  ];

  /* ── 스마트스토어 Npay 수수료(부가세 포함, 2025-10-01 결제분부터) ──
     출처: 스마트스토어 고객센터 [정산관리] 매출 규모에 따른 Npay 수수료 기준 */
  var SS_GRADES = [
    { key: 'tiny', label: '영세 1.947%',  rate: 1.947 },
    { key: 's1',   label: '중소1 2.563%', rate: 2.563 },
    { key: 's2',   label: '중소2 2.728%', rate: 2.728 },
    { key: 's3',   label: '중소3 3.003%', rate: 3.003 },
    { key: 'gen',  label: '일반 3.630%',  rate: 3.630 }
  ];

  /* ── 배민·쿠팡이츠 상생 요금제 (부가세 별도, 2025-02-26 ~ 2028-02-25) ──
     배달비 기본값은 구간별 범위의 상한(지역 할인 전) */
  var TIERS = [
    { key: 't1', label: '1구간 · 상위 35% 이내(신규) · 7.8%', fee: 7.8, delivery: 3400 },
    { key: 't2', label: '2구간 · 35% 초과~50% · 6.8%',         fee: 6.8, delivery: 3100 },
    { key: 't3', label: '3구간 · 50% 초과~80% · 6.8%',         fee: 6.8, delivery: 2900 },
    { key: 't4', label: '4구간 · 80% 초과~100% · 2.0%',        fee: 2.0, delivery: 2900 }
  ];

  /* ── 결제정산수수료(배민) / 결제대행(쿠팡이츠 3%) — 부가세 별도 ──
     배민: 2026-08-14 거래분부터 영세 1.40 / 중소1 2.00 / 중소2 2.15 / 중소3 2.40 / 일반 3.00 */
  var PG_GRADES = [
    { key: 'gen',  label: '일반 3.00%',  rate: 3.00 },
    { key: 'tiny', label: '영세 1.40%',  rate: 1.40 },
    { key: 's1',   label: '중소1 2.00%', rate: 2.00 },
    { key: 's2',   label: '중소2 2.15%', rate: 2.15 },
    { key: 's3',   label: '중소3 2.40%', rate: 2.40 }
  ];

  var SOURCES = [
    { p: '쿠팡', item: '판매수수료', rate: '카테고리별 4~10.9% (표 기준일 2019-11-25, 2026-12-15 현재 게시)', vat: '별도', links: [
      ['https://marketplace.coupang.com/information-center/almyeon-alsurog-deo-joheun-kupang-susuryo-2', '쿠팡 수수료 안내'],
      ['https://cloud.mkt.coupang.com/Fee-Table', '카테고리별 표']] },
    { p: '쿠팡', item: '배송비 수수료', rate: '배송비의 3%', vat: '별도', links: [
      ['https://helpseller.coupangcorp.com/hc/ko/articles/360023048413', 'Wing 도움말(판매자 로그인)']] },
    { p: '쿠팡', item: '판매자서비스이용료', rate: '월 55,000원 (배송비 제외 월 매출 100만원 이상, 가전·컴퓨터·디지털 500만원)', vat: '포함', links: [
      ['https://marketplace.coupang.com/information-center/almyeon-alsurog-deo-joheun-kupang-susuryo-2', '쿠팡 수수료 안내']] },
    { p: '스마트스토어', item: 'Npay 수수료', rate: '영세 1.947% ~ 일반 3.630% (2025-10-01 결제분부터)', vat: '포함', links: [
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
    { p: '배달의민족', item: '결제정산수수료', rate: '일반 3.00% / 영세 1.40% / 중소 2.00~2.40% (2026-08-14 거래분부터)', vat: '별도', links: [
      ['https://ceo.baemin.com/guide/14644', '2026 하반기 우대수수료 안내'],
      ['https://ceo.baemin.com/guide/14476', '결제정산수수료 공시']] },
    { p: '배달의민족', item: '사장님 부담 배달비', rate: '건당 1,900~3,400원 (구간별, 지역 할인 전)', vat: '별도', links: [
      ['https://ceo.baemin.com/guide/13419', '상생 요금제 배달비']] },
    { p: '쿠팡이츠', item: '중개이용료', rate: '7.8% (상생 요금제 2.0~7.8%)', vat: '별도', links: [
      ['https://partners.coupangeats.com/onboarding/', '쿠팡이츠 입점 안내']] },
    { p: '쿠팡이츠', item: '결제대행사 수수료', rate: '주문금액의 3% (영세·중소 가맹점 우대 적용·차액 환급)', vat: '별도', links: [
      ['https://store.coupangeats.com/merchant/app/fee', '서비스 이용요금']] },
    { p: '쿠팡이츠', item: '포장 중개이용료', rate: '6.8% (2026-04-01부터, 전통시장·매출 하위 20% 매장은 2027-03까지 면제)', vat: '별도', links: [
      ['https://news.coupang.com/archives/59590/', '쿠팡 뉴스룸']] }
  ];

  /* ── helpers ── */
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function pct(n, base) { return base > 0 ? (n / base * 100) : 0; }
  function num(el, fb) { var v = parseInt(String(el.value).replace(/[^0-9-]/g, ''), 10); return isNaN(v) ? (fb || 0) : v; }
  function fnum(el, fb) { var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, '')); return isNaN(v) ? (fb || 0) : v; }
  function ceil100(n) { return Math.ceil(n / 100) * 100; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var $ = function (id) { return document.getElementById(id); };
  function pick(list, key) { return list.filter(function (x) { return x.key === key; })[0] || list[0]; }

  var defaults = { price: 30000, cost: 12000, ship: 0, dfeeBaemin: 3400, dfeeEats: 3400, agent: 3000,
                   units: 100, fixed: 0, goal: 5000, coupgCat: 'life', ssGrade: 'gen', ssType: '3',
                   st11: '13', st11Vat: 'in', tierBaemin: 't1', tierEats: 't1', pg: 'gen', eatsFree: false };
  var st11Touched = false;

  /* ── 상태 ── */
  function readCtx() {
    var cat = pick(COUPANG_CATS, $('coupgCat').value);
    var catRate = cat.key === 'custom' ? fnum($('coupgCustom'), 8) : cat.rate;
    return {
      price: num($('price')), cost: num($('cost')), ship: num($('ship')),
      dfeeBaemin: num($('dfeeBaemin')), dfeeEats: num($('dfeeEats')), agent: num($('agent')),
      units: Math.max(0, num($('units'))), fixed: num($('fixed')), goal: num($('goal')),
      catRate: catRate, catBig: !!cat.big,
      grade: pick(SS_GRADES, $('ssGrade').value), ssSale: fnum($('ssType'), 3),
      st11: fnum($('st11'), 13), st11Vat: $('st11Vat').value, st11Flag: !$('st11Confirmed').checked,
      tip: num($('tip')), eatsPg: fnum($('eatsPg'), 3),
      tierBaemin: pick(TIERS, $('tierBaemin').value), tierEats: pick(TIERS, $('tierEats').value),
      pg: pick(PG_GRADES, $('pg').value), eatsFree: $('eatsFree').checked
    };
  }

  /* ── 채널 ──
     rate  : 판매가에 곱하는 요율(실차감, 소수)
     shipRate: 배송비에 곱하는 요율
     deliveryCost: 채널이 정한 사장님 부담(배달비·대행료)
     fixed(): 플랫폼 고정 이용료(가격·건수에 따라 조건부) */
  function channels(ctx) {
    var p = ctx.price;
    var pb = Math.round(ctx.dfeeBaemin * VAT);
    var pe = Math.round(ctx.dfeeEats * VAT);
    var pg = ctx.pg.rate;
    var epg = ctx.eatsPg;

    return [
      {
        id: 'coupang', group: 'market', name: '쿠팡', mode: '판매자배송 · 카테고리 수수료',
        rate: ctx.catRate * VAT / 100, shipRate: 0.03 * VAT, deliveryCost: 0,
        fees: function (price) {
          return [
            ['판매수수료 ' + ctx.catRate + '% + 부가세', Math.round(price * ctx.catRate * VAT / 100)],
            ['배송비 수수료 3% + 부가세', ctx.ship > 0 ? Math.round(ctx.ship * 0.03 * VAT) : 0]
          ];
        },
        need: ctx.catBig ? 5000000 : 1000000,
        fixedAt: function (units, price) {
          var sales = units * price;
          return sales >= this.need ? 55000 : 0;
        },
        fixedBasis: function (amount, units, price) {
          var sales = units * price;
          return amount > 0
            ? '판매자서비스이용료 55,000원 — 배송비 제외 월 매출 ' + won(sales) + '원 ≥ 기준 ' + won(this.need) + '원'
            : '판매자서비스이용료 없음 — 배송비 제외 월 매출 ' + won(sales) + '원 < 기준 ' + won(this.need) + '원';
        },
        notes: ['요율은 부가세 별도 공개라 실제 차감은 ×1.1입니다.', '수수료는 할인·쿠폰이 적용된 최종 결제금액 기준입니다.'],
        flags: []
      },
      {
        id: 'smartstore', group: 'market', name: '스마트스토어', mode: ctx.grade.label + ' · 판매수수료 ' + ctx.ssSale + '%',
        rate: (ctx.grade.rate + ctx.ssSale) / 100, shipRate: ctx.grade.rate / 100, deliveryCost: 0,
        fees: function (price) {
          return [
            ['Npay 수수료 ' + ctx.grade.rate + '%', Math.round(price * ctx.grade.rate / 100)],
            ['판매수수료 ' + ctx.ssSale + '%', Math.round(price * ctx.ssSale / 100)],
            ['배송비 Npay ' + ctx.grade.rate + '%', ctx.ship > 0 ? Math.round(ctx.ship * ctx.grade.rate / 100) : 0]
          ];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '스마트스토어는 개설·등록·월 이용료가 없습니다.'; },
        notes: ['Npay 수수료와 판매수수료 모두 부가세 포함 금액으로 계산했습니다.', 'Npay는 상품금액과 배송비에, 판매수수료는 상품금액에만 붙습니다(스마트스토어 고객센터 수수료 종류 표).'],
        flags: []
      },
      {
        id: 'eleven', group: 'market', name: '11번가', mode: '카테고리 수수료 ' + ctx.st11 + '% (직접 입력)',
        rate: ctx.st11 * (ctx.st11Vat === 'in' ? 1 : VAT) / 100, shipRate: 0, deliveryCost: 0,
        fees: function (price) {
          return [['판매수수료 ' + ctx.st11 + '%' + (ctx.st11Vat === 'in' ? '' : ' + 부가세'),
                   Math.round(price * ctx.st11 * (ctx.st11Vat === 'in' ? 1 : VAT) / 100)]];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '서버이용료 등은 조건이 확인되지 않아 넣지 않았습니다.'; },
        notes: ['11번가는 카테고리별 요율표가 셀러오피스 로그인 뒤에만 있습니다. 공개 자료 기준 7~13%(도서 15%)입니다.',
                '전월 구매확정액 500만원 이상이면 서버이용료(월 7만원대)가 붙는다는 안내가 있으나, 공식 화면으로 확인하지 못해 계산에 넣지 않았습니다. 큰 매출이면 11번가가 실제보다 유리하게 보일 수 있습니다.'],
        flags: ctx.st11Flag ? ['요율 확인 필요'] : [],
        rankable: !ctx.st11Flag
      },

      {
        id: 'baemin_delivery', group: 'delivery', sub: 'delivery', name: '배민배달', mode: '배민 라이더 배달 · ' + ctx.tierBaemin.label,
        rate: (ctx.tierBaemin.fee + pg) * VAT / 100, shipRate: 0, deliveryCost: pb,
        fees: function (price) {
          return [
            ['중개이용료 ' + ctx.tierBaemin.fee + '% + 부가세', Math.round(price * ctx.tierBaemin.fee * VAT / 100)],
            ['결제정산수수료 ' + pg + '% + 부가세', Math.round(price * pg * VAT / 100)]
          ];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '배민은 월 고정 이용료를 공개하지 않습니다(광고비는 월 고정비 칸에).'; },
        notes: ['사장님 부담 배달비 ' + won(ctx.dfeeBaemin) + '원 + 부가세 = ' + won(pb) + '원을 비용으로 뺐습니다.',
                '결제정산수수료는 중개이용료와 별도로 차감됩니다(카드·간편결제 처리 비용).',
                '고객이 내는 배달팁은 매출에 잡히지 않습니다.'],
        flags: []
      },
      {
        id: 'baemin_store', group: 'delivery', sub: 'delivery', name: '가게배달', mode: '직접 배달 · 대행사 · 6.8%',
        rate: (6.8 + pg) * VAT / 100, shipRate: 0, deliveryCost: ctx.agent, tipRevenue: ctx.tip,
        fees: function (price) {
          return [
            ['중개이용료 6.8% + 부가세', Math.round(price * 6.8 * VAT / 100)],
            ['결제정산수수료 ' + pg + '% + 부가세', Math.round(price * pg * VAT / 100)]
          ];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '월 고정 이용료 없음.'; },
        notes: ['대행료 ' + won(ctx.agent) + '원(기본값은 가정치, 부가세 포함 여부는 업체마다 다름)을 비용으로 뺐습니다. 직접 배달이면 0으로 바꾸세요.',
                '가게배달은 고객이 내는 배달팁을 사장님이 직접 정하고, 그 돈은 매출로 잡힙니다 — 위 ‘고객 부담 배달팁’에 넣은 금액을 수입에 더했습니다.'],
        flags: []
      },
      {
        id: 'baemin_pickup', group: 'delivery', sub: 'pickup', name: '배민 픽업', mode: '포장 주문 · 6.8%',
        rate: (6.8 + pg) * VAT / 100, shipRate: 0, deliveryCost: 0,
        fees: function (price) {
          return [
            ['중개이용료 6.8% + 부가세', Math.round(price * 6.8 * VAT / 100)],
            ['결제정산수수료 ' + pg + '% + 부가세', Math.round(price * pg * VAT / 100)]
          ];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '월 고정 이용료 없음.'; },
        notes: ['배달비가 없는 대신 손님이 직접 가지러 옵니다.', '메뉴 구성·가격은 배달과 같게 운영해야 합니다(플랫폼 정책).'],
        flags: []
      },
      {
        id: 'eats_delivery', group: 'delivery', sub: 'delivery', name: '쿠팡이츠 배달', mode: '쿠팡이츠 배달 · ' + ctx.tierEats.label,
        rate: (ctx.tierEats.fee + epg) * VAT / 100, shipRate: 0, deliveryCost: pe,
        fees: function (price) {
          return [
            ['중개이용료 ' + ctx.tierEats.fee + '% + 부가세', Math.round(price * ctx.tierEats.fee * VAT / 100)],
            ['결제대행사 수수료 ' + epg + '% + 부가세', Math.round(price * epg * VAT / 100)]
          ];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '월 고정 이용료는 공개되어 있지 않습니다.'; },
        notes: ['쿠팡이츠는 결제대행사 수수료(기본 3%, 별도)가 중개이용료와 따로 붙습니다. 영세·중소 가맹점은 우대 요율이 적용되고 차액이 환급되니, 실제 적용 요율을 확인해 입력하세요.',
                '정산은 1구간 요율로 먼저 되고, 월 마감 뒤 실제 구간과의 차액을 환급합니다.',
                '주문금액은 할인 전 판매가 기준이며, 사장님 부담 배달비 ' + won(pe) + '원을 비용으로 뺐습니다.'],
        flags: []
      },
      {
        id: 'eats_pickup', group: 'delivery', sub: 'pickup', name: '쿠팡이츠 포장', mode: '포장 주문 · ' + (ctx.eatsFree ? '전통시장·영세 면제 적용' : '6.8%'),
        rate: ((ctx.eatsFree ? 0 : 6.8) + epg) * VAT / 100, shipRate: 0, deliveryCost: 0,
        fees: function (price) {
          return [
            [(ctx.eatsFree ? '중개이용료 면제(프로모션)' : '중개이용료 6.8% + 부가세'),
             ctx.eatsFree ? 0 : Math.round(price * 6.8 * VAT / 100)],
            ['결제대행사 수수료 ' + epg + '% + 부가세', Math.round(price * epg * VAT / 100)]
          ];
        },
        need: 0,
        fixedAt: function () { return 0; },
        fixedBasis: function () { return '월 고정 이용료 없음.'; },
        notes: ['포장 중개이용료 6.8%는 2026-04-01부터 적용됐습니다.',
                '전통시장·매출 하위 20% 매장은 2027년 3월까지 면제 프로모션 대상입니다(조건은 매장별 확인 필요).'],
        flags: []
      }
    ];
  }

  /* ── 한 채널 계산 ── */
  function evaluate(ch, ctx) {
    var p = ctx.price;
    var gross = p + (ch.group === 'market' ? ctx.ship : 0) + (ch.tipRevenue || 0);
    var lines = ch.fees(p).filter(function (l) { return l[1] !== 0; });
    var feeTotal = lines.reduce(function (s, l) { return s + l[1]; }, 0);
    var platformFixed = ch.fixedAt(ctx.units, p);
    var fixedTotal = platformFixed + ctx.fixed;
    var fixedPer = ctx.units > 0 ? fixedTotal / ctx.units : 0;
    var net = gross - feeTotal - ch.deliveryCost - ctx.cost - fixedPer;
    var contrib = gross - feeTotal - ch.deliveryCost - ctx.cost;
    return {
      ch: ch, gross: gross, lines: lines, feeTotal: feeTotal, platformFixed: platformFixed,
      fixed: fixedTotal, fixedBasis: ch.fixedBasis(platformFixed, ctx.units, p),
      deliveryCost: ch.deliveryCost, net: net, contrib: contrib, fixedPer: fixedPer,
      rate: pct(net, gross), rankable: ch.rankable !== false
    };
  }

  /* ── 역산: 목표 실수령을 만드는 판매가 (플랫폼 고정비 조건은 가격에 따라 달라지므로 반복 계산) ── */
  function solvePrice(ch, ctx) {
    var goal = ctx.goal, cost = ctx.cost, units = ctx.units;
    var shipRevenue = ch.group === 'market' ? ctx.ship * (1 - (ch.shipRate || 0)) : (ch.tipRevenue || 0);
    var denom = 1 - (ch.rate || 0);
    if (!(denom > 0.01)) return null;

    function netAt(price) {
      var gross = price + (ch.group === 'market' ? ctx.ship : 0) + (ch.tipRevenue || 0);
      var fee = ch.fees(price).reduce(function (s, l) { return s + l[1]; }, 0);
      var fixedPer = units > 0 ? (ch.fixedAt(units, price) + ctx.fixed) / units : 0;
      return gross - fee - ch.deliveryCost - cost - fixedPer;
    }
    function solveWith(platformFixed) {
      var fixedPer = units > 0 ? (platformFixed + ctx.fixed) / units : 0;
      var p = (goal + cost + ch.deliveryCost + fixedPer - shipRevenue) / denom;
      return isFinite(p) && p >= 0 ? ceil100(p) : null;
    }

    // (1) 플랫폼 이용료가 붙지 않는 경우와 붙는 경우의 판매가를 각각 구하고,
    //     실제 그 가격에서 목표를 만족하는 더 낮은 쪽을 고른다(경계값 오차 방지).
    var cands = [];
    var pNo = solveWith(0);
    if (pNo !== null) cands.push(pNo);
    if (ch.need) {
      var pYes = solveWith(55000);   // 쿠팡 판매자서비스이용료가 붙는 경우
      if (pYes !== null) cands.push(pYes);
    }
    if (!cands.length) return null;
    cands.sort(function (a, b) { return a - b; });
    for (var i = 0; i < cands.length; i++) {
      if (netAt(cands[i]) >= goal - 1) return cands[i];
    }
    return cands[cands.length - 1];
  }

  /* ── 손익분기: 판매량이 임계점을 넘으면 플랫폼 고정비가 붙는 구조까지 반영 ── */
  function breakEven(res, ctx) {
    if (res.contrib <= 0) return { units: null, why: 'loss' };
    var monthly = ctx.fixed;
    var first = Math.max(1, Math.ceil(monthly / res.contrib));   // 플랫폼 이용료가 붙지 않는다고 볼 때의 손익분기
    var out = { units: first, why: res.fixed > 0 ? 'ok' : 'none' };
    if (res.ch.need && ctx.price > 0) {
      var thresholdUnits = Math.ceil(res.ch.need / ctx.price);
      var fee = res.ch.fixedAt(thresholdUnits, ctx.price);
      if (fee > 0 && thresholdUnits > first) {
        var recover = Math.ceil((monthly + fee) / res.contrib);
        if (recover > thresholdUnits) {
          out.gap = [thresholdUnits, recover - 1];
          out.recover = recover;
          out.first = first;
        }
      }
      if (res.platformFixed > 0) {
        out.units = Math.max(first, Math.ceil((monthly + res.platformFixed) / res.contrib));
      }
    }
    return out;
  }

  var ctxNow = null;

  /* ── 렌더: 카드 ── */
  function renderCard(res, best) {
    var ch = res.ch, ctx = ctxNow;
    var base = res.gross || 1;
    var feeW = Math.max(0, Math.min(100, pct(res.feeTotal, base)));
    var costW = Math.max(0, Math.min(100 - feeW, pct(ctx.cost, base)));
    var delW = Math.max(0, Math.min(100 - feeW - costW, pct(res.deliveryCost, base)));
    var fixW = Math.max(0, Math.min(100 - feeW - costW - delW, pct(res.fixedPer, base)));
    var netW = Math.max(0, 100 - feeW - costW - delW - fixW);
    var good = res.net > 0;

    var brk = res.lines.map(function (l) {
      return '<div><dt>' + esc(l[0]) + '</dt><dd>−' + won(l[1]) + '원</dd></div>';
    }).join('');
    if (res.deliveryCost > 0) brk += '<div><dt>사장님 부담 배달비·대행료</dt><dd>−' + won(res.deliveryCost) + '원</dd></div>';
    brk += '<div><dt>상품 원가</dt><dd>−' + won(ctx.cost) + '원</dd></div>';
    if (res.fixedPer > 0) brk += '<div><dt>고정비 나눈 몫</dt><dd>−' + won(res.fixedPer) + '원</dd></div>';
    brk += '<div><dt>예상 이익(세전)</dt><dd>' + won(res.net) + '원</dd></div>';

    var flags = (ch.flags || []).map(function (f) { return '<span class="badge warn">' + esc(f) + '</span>'; }).join('');
    var bestLabel = ch.sub === 'delivery' ? '배달 중 최고' : (ch.sub === 'pickup' ? '포장 중 최고' : '마켓 중 최고');

    return '' +
      '<article class="card' + (best ? ' best' : '') + '">' +
        '<div class="card-h"><h3>' + esc(ch.name) + '</h3>' +
          (best ? '<span class="badge best">' + bestLabel + '</span>' : '') + flags +
        '</div>' +
        '<p class="mode">' + esc(ch.mode) + '</p>' +
        '<p class="net' + (good ? '' : ' neg') + '">' + won(res.net) + '<small>원</small></p>' +
        '<p class="margin">예상 판매이익 <b>' + res.rate.toFixed(1) + '%</b> <span class="hint-inline">(총수입 대비)</span> · 수수료 ' + won(res.feeTotal) + '원' +
          (res.fixedPer > 0 ? ' · 고정비 몫 ' + won(res.fixedPer) + '원' : '') + '</p>' +
        '<div class="bar" role="img" aria-label="총수입 ' + won(res.gross) + '원 중 수수료 ' + feeW.toFixed(0) + '%, 원가 ' + costW.toFixed(0) + '%, 배달비 ' + delW.toFixed(0) + '%, 고정비 ' + fixW.toFixed(0) + '%, 남는 돈 ' + netW.toFixed(0) + '%">' +
          '<span class="b-fee" style="width:' + feeW.toFixed(1) + '%"></span>' +
          '<span class="b-cost" style="width:' + costW.toFixed(1) + '%"></span>' +
          '<span class="b-del" style="width:' + delW.toFixed(1) + '%"></span>' +
          '<span class="b-fix" style="width:' + fixW.toFixed(1) + '%"></span>' +
          '<span class="b-net" style="width:' + netW.toFixed(1) + '%"></span>' +
        '</div>' +
        '<div class="legend"><span><i style="background:#D2735C"></i>수수료</span><span><i style="background:#D8AE5C"></i>원가</span>' +
          (res.deliveryCost > 0 ? '<span><i style="background:#8C93C9"></i>배달비</span>' : '') +
          '<span><i style="background:#A6B0AA"></i>고정비</span><span><i style="background:#1A7554"></i>남는 돈</span></div>' +
        '<details><summary>수수료 내역 보기</summary><dl class="brk">' + brk + '</dl>' +
          '<p class="note">' + esc(res.fixedBasis) + '</p>' +
          ch.notes.map(function (n) { return '<p class="note">' + n + '</p>'; }).join('') +
        '</details>' +
      '</article>';
  }

  /* ── 렌더 전체 ── */
  function render() {
    var ctx = readCtx();
    ctxNow = ctx;
    var res = channels(ctx).map(function (c) { return evaluate(c, ctx); });

    var market = res.filter(function (r) { return r.ch.group === 'market'; });
    var delivery = res.filter(function (r) { return r.ch.group === 'delivery'; });

    [['cardsMarket', market], ['cardsDelivery', delivery]].forEach(function (pair) {
      var list = pair[1];
      var groups = {};
      list.forEach(function (r) {
        var g = r.ch.sub || 'all';
        (groups[g] = groups[g] || []).push(r);
      });
      var winners = [];
      Object.keys(groups).forEach(function (g) {
        var pool = groups[g].filter(function (r) { return r.rankable; });
        if (!pool.length) return;
        var max = Math.max.apply(null, pool.map(function (r) { return r.net; }));
        if (max <= 0) return;
        var first = pool.filter(function (r) { return r.net === max; })[0];
        winners.push(first);
      });
      $(pair[0]).innerHTML = list.map(function (r) {
        return renderCard(r, winners.indexOf(r) !== -1);
      }).join('');
    });

    /* 요약 */
    var poolM = market.filter(function (r) { return r.rankable; });
    var bestM = poolM.reduce(function (a, b) { return b.net > a.net ? b : a; }, poolM[0]);
    var worstM = poolM.reduce(function (a, b) { return b.net < a.net ? b : a; }, poolM[0]);
    if (bestM && ctx.price > 0 && bestM.net <= 0) {
      $('verdict').innerHTML =
        '<p class="big">' + won(ctx.price) + '원에 팔면 —</p>' +
        '<p class="name"><b>모든 채널에서 손실</b></p>' +
        '<p class="amt neg">' + won(bestM.net) + '원</p>' +
        '<p class="fine">가장 나은 ' + esc(bestM.ch.name) + '도 원가·수수료를 못 건집니다. 판매가를 올리거나 원가를 낮춰야 합니다.</p>';
    } else if (bestM && ctx.price > 0) {
      $('verdict').innerHTML =
        '<p class="big">' + won(ctx.price) + '원에 팔면 — 온라인 마켓 중 예상 이익이 가장 큰 곳</p>' +
        '<p class="name"><b>' + esc(bestM.ch.name) + '</b><span class="cur">' + esc(bestM.ch.mode) + '</span></p>' +
        '<p class="amt">' + won(bestM.net) + '원</p>' +
        '<p class="fine">' + esc(worstM.ch.name) + '보다 <b>' + won(bestM.net - worstM.net) + '원</b> 더 남습니다. ' +
        '11번가 요율을 확인하기 전에는 순위에서 빼고 비교합니다.</p>';
    } else {
      $('verdict').innerHTML = '<p class="big">판매가를 넣으면 여기에 요약이 나옵니다.</p>';
    }
    if (bestM) {
      $('quick').innerHTML = [['수수료', won(bestM.feeTotal) + '원'], ['원가', won(ctx.cost) + '원'],
        ['예상 이익', won(bestM.net) + '원'], ['총수입 대비', bestM.rate.toFixed(1) + '%']]
        .map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('');
    }
    $('quickNote').textContent = '배달·포장은 주문 구조가 달라 아래에서 따로 비교합니다.';

    /* 역산 */
    var tb = $('targetTbl').querySelector('tbody');
    tb.innerHTML = res.map(function (r) {
      var need = solvePrice(r.ch, ctx);
      if (need === null) {
        return '<tr><td class="ch">' + esc(r.ch.name) + '</td><td colspan="3">이 구조로는 목표액을 만들 수 없습니다(수수료율이 너무 높음).</td></tr>';
      }
      var fee = r.ch.fees(need).reduce(function (s, l) { return s + l[1]; }, 0);
      var fx = (r.ch.fixedAt(ctx.units, need) + ctx.fixed) / (ctx.units > 0 ? ctx.units : 1);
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
      var be = breakEven(r, ctx);
      var cell;
      if (be.why === 'loss') cell = '<span class="down">달성 불가(건당 적자)</span>';
      else if (be.why === 'none') cell = '고정비 없음';
      else cell = '<span class="up">' + won(be.units) + '건</span>';
      if (be.gap) cell = '<span class="up">' + won(be.recover) + '건 이상</span><br><span class="micro">' + won(be.first) + '~' + won(be.gap[0] - 1) + '건은 이용료 미부과로 흑자, ' + won(be.gap[0]) + '~' + won(be.gap[1]) + '건은 적자</span>';
      return '<tr><td class="ch">' + esc(r.ch.name) + '</td>' +
        '<td' + (r.contrib > 0 ? '' : ' class="down"') + '>' + won(r.contrib) + '원</td>' +
        '<td>' + won(r.fixed) + '원</td>' +
        '<td>' + cell + '</td></tr>';
    }).join('');

    var cumNote = '';
    var cp = res.filter(function (r) { return r.ch.id === 'coupang'; })[0];
    if (cp && cp.platformFixed === 0 && ctx.units > 0) {
      var needUnits = Math.ceil(cp.ch.need / ctx.price);
      cumNote = ' 쿠팡 판매자서비스이용료(월 55,000원)는 배송비 제외 월 매출 ' + won(cp.ch.need) + '원 이상일 때만 붙습니다 — 이 가격이면 월 ' + won(needUnits) + '건부터입니다.';
    }

    var cumNote = '';
    var cp = res.filter(function (r) { return r.ch.id === 'coupang'; })[0];
    if (cp && ctx.units > 0 && ctx.price > 0) {
      var needUnits = Math.ceil(cp.ch.need / ctx.price);
      cumNote = cp.platformFixed > 0
        ? ' 쿠팡 판매자서비스이용료(월 55,000원)는 배송비 제외 월 매출 ' + won(cp.ch.need) + '원 이상일 때만 붙습니다(이 가격이면 월 ' + won(needUnits) + '건부터). 그보다 적게 팔면 이용료가 붙지 않아, 표의 쿠팡 건수는 보수적인 값입니다.'
        : ' 쿠팡 판매자서비스이용료는 배송비 제외 월 매출 ' + won(cp.ch.need) + '원 이상일 때만 붙습니다 — 이 가격이면 월 ' + won(needUnits) + '건부터입니다.';
    }
    $('beNote').textContent = '이번 달 ' + won(ctx.units) + '건을 판다고 가정했습니다. 월 고정비는 모든 채널에 똑같이 넣었고, 플랫폼 고정 이용료는 지금 판매량 기준으로 반영했습니다.' + cumNote;

    /* 출처 */
    $('srcTbl').querySelector('tbody').innerHTML = SOURCES.map(function (s) {
      var links = s.links.map(function (l) {
        return '<a href="' + esc(l[0]) + '" target="_blank" rel="noopener">' + esc(l[1]) + '</a>';
      }).join(' · ');
      return '<tr><td class="ch">' + esc(s.p) + '</td><td>' + esc(s.item) + '</td><td>' + esc(s.rate) + '</td>' +
        '<td>' + esc(s.vat) + '</td><td>' + links + '</td><td>' + CONFIRMED + '</td></tr>';
    }).join('');
  }

  /* ── 초기화 ── */
  function fillSelect(id, items, value) {
    $(id).innerHTML = items.map(function (it) {
      return '<option value="' + esc(it.key) + '"' + (it.key === value ? ' selected' : '') + '>' + esc(it.label) + '</option>';
    }).join('');
  }
  function fmtMoney(id) {
    var el = $(id);
    var digits = el.value.replace(/[^0-9]/g, '');
    el.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
  }

  function init() {
    ['price', 'cost', 'ship', 'dfeeBaemin', 'dfeeEats', 'agent', 'units', 'fixed', 'goal'].forEach(fmtMoney);
    fillSelect('coupgCat', COUPANG_CATS, defaults.coupgCat);
    fillSelect('ssGrade', SS_GRADES, defaults.ssGrade);
    fillSelect('tierBaemin', TIERS, defaults.tierBaemin);
    fillSelect('tierEats', TIERS, defaults.tierEats);
    fillSelect('pg', PG_GRADES, defaults.pg);
    $('ssType').value = defaults.ssType;
    $('st11').value = defaults.st11;
    $('st11Vat').value = defaults.st11Vat;
    $('eatsPg').value = '3';
    $('tip').value = '0';
    $('eatsFree').checked = defaults.eatsFree;

    /* 쿠팡 직접 입력 칸 */
    var wrap = document.createElement('label');
    wrap.className = 'fld';
    wrap.id = 'fldCustom';
    wrap.hidden = true;
    wrap.innerHTML = '<span class="lb">쿠팡 수수료율 직접 입력 <span class="tag">부가세 별도</span></span>' +
      '<span class="money"><input id="coupgCustom" inputmode="decimal" value="8"><i>%</i></span>' +
      '<small class="hint">Wing 상품 등록 화면에 뜬 요율을 그대로 넣으세요.</small>';
    $('coupgCat').closest('.fld').after(wrap);

    $('coupgCat').addEventListener('change', function () {
      $('fldCustom').hidden = $('coupgCat').value !== 'custom';
      render();
    });
    $('coupgCustom').addEventListener('input', render);
    ['ssGrade', 'ssType', 'pg'].forEach(function (id) { $(id).addEventListener('change', render); });
    $('st11Vat').addEventListener('change', function () { $('st11Confirmed').checked = false; render(); });
    $('tip').addEventListener('input', render);
    $('eatsPg').addEventListener('input', render);
    $('eatsFree').addEventListener('change', render);
    $('st11Confirmed').addEventListener('change', render);
    $('tierBaemin').addEventListener('change', function () {
      var t = pick(TIERS, $('tierBaemin').value);
      $('dfeeBaemin').value = t.delivery.toLocaleString('ko-KR');
      render();
    });
    $('tierEats').addEventListener('change', function () {
      var t = pick(TIERS, $('tierEats').value);
      $('dfeeEats').value = t.delivery.toLocaleString('ko-KR');
      render();
    });
    $('st11').addEventListener('input', function () { st11Touched = true; $('st11Confirmed').checked = false; render(); });

    ['price', 'cost', 'ship', 'dfeeBaemin', 'dfeeEats', 'agent', 'units', 'fixed', 'goal'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        var digits = $(id).value.replace(/[^0-9]/g, '');
        if (digits.length > 12) digits = digits.slice(0, 12);
        $(id).value = digits ? Number(digits).toLocaleString('ko-KR') : '';
        render();
      });
    });

    $('btnReset').addEventListener('click', function () {
      $('price').value = defaults.price.toLocaleString('ko-KR');
      $('cost').value = defaults.cost.toLocaleString('ko-KR');
      $('ship').value = '0';
      $('dfeeBaemin').value = defaults.dfeeBaemin.toLocaleString('ko-KR');
      $('dfeeEats').value = defaults.dfeeEats.toLocaleString('ko-KR');
      $('agent').value = defaults.agent.toLocaleString('ko-KR');
      $('units').value = defaults.units.toLocaleString('ko-KR');
      $('fixed').value = '0';
      $('goal').value = defaults.goal.toLocaleString('ko-KR');
      $('coupgCat').value = defaults.coupgCat;
      $('ssGrade').value = defaults.ssGrade;
      $('tierBaemin').value = defaults.tierBaemin;
      $('tierEats').value = defaults.tierEats;
      $('pg').value = defaults.pg;
      $('ssType').value = defaults.ssType;
      $('st11').value = defaults.st11;
      $('st11Vat').value = defaults.st11Vat;
      $('eatsFree').checked = false;
      st11Touched = false;
      $('st11Confirmed').checked = false;
      $('eatsPg').value = '3';
      $('tip').value = '0';
      $('fldCustom').hidden = true;
      render();
    });

    $('btnSample').addEventListener('click', function () {
      $('price').value = '29,900';
      $('cost').value = '11,000';
      $('ship').value = '0';
      $('dfeeBaemin').value = '3,400';
      $('dfeeEats').value = '3,400';
      $('agent').value = '3,000';
      $('units').value = '120';
      $('fixed').value = '300,000';
      $('goal').value = '7,000';
      $('coupgCat').value = 'life';
      $('ssGrade').value = 's2';
      $('tierBaemin').value = 't1';
      $('tierEats').value = 't1';
      $('pg').value = 'gen';
      $('ssType').value = '3';
      st11Touched = true;
      $('st11').value = '10';
      $('st11Vat').value = 'in';
      $('eatsPg').value = '3';
      $('tip').value = '0';
      $('fldCustom').hidden = true;
      render();
    });

    $('btnPrint').addEventListener('click', function () { window.print(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__seller = { readCtx: readCtx, evaluate: evaluate, solvePrice: solvePrice, breakEven: breakEven, channels: channels, render: render };
})();
