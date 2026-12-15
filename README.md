# seller. — 국내 셀러 수수료 계산기

국내 셀러·배달 사장님이 **"같은 물건을 어디서 팔면 얼마 남나"**를 세 칸(판매가·원가·쿠팡 카테고리)으로 확인하는 정적 웹앱입니다.
플랫폼 수수료는 각 사가 공개한 안내만 사용하고, 요율마다 출처 링크와 확인일을 페이지에 표기합니다.

- 라이브: https://seller.pickteller.com/
- 저장소: 이 저장소 (main / root, GitHub Pages)

## 무엇을 계산하나

| 묶음 | 채널 | 기준 |
|---|---|---|
| 온라인 마켓 | 쿠팡(판매자배송), 스마트스토어, 11번가 | 상품 1건 |
| 배달·포장 | 배민배달, 가게배달, 배민 픽업, 쿠팡이츠 배달, 쿠팡이츠 포장 | 주문 1건 |

1. **실수령액 비교** — 수수료 항목을 줄 단위로 빼고, 원가·고정비 몫까지 반영한 금액
2. **목표 실수령 역산** — "원가 빼고 N원 남기려면 얼마에 팔아야 하나"를 채널별로 100원 올림 계산
3. **손익분기** — 월 고정비(플랫폼 이용료 + 사용자 입력 광고비)를 건지려면 몇 건을 팔아야 하는지

## 요율 (2026-12-15 확인)

| 플랫폼 | 항목 | 요율 | 부가세 | 출처 |
|---|---|---|---|---|
| 쿠팡 | 판매수수료 | 카테고리별 4~10.9% | 별도 (실차감 ×1.1) | [쿠팡 수수료 안내](https://marketplace.coupang.com/information-center/almyeon-alsurog-deo-joheun-kupang-susuryo-2) · [카테고리별 표](https://cloud.mkt.coupang.com/Fee-Table) |
| 쿠팡 | 배송비 수수료 | 배송비의 3% | 별도 | [Wing 판매자 도움말](https://helpseller.coupangcorp.com/hc/ko/articles/360023048413) |
| 쿠팡 | 판매자서비스이용료 | 월 55,000원 (배송비 제외 월 매출 100만원 이상, 가전·컴퓨터·디지털 500만원) | 포함 | 쿠팡 수수료 안내 |
| 스마트스토어 | Npay 수수료 | 영세 1.947% ~ 일반 3.630% | 포함 | [Npay 수수료 기준](https://help.sell.smartstore.naver.com/faq/content.help?faqId=5004) |
| 스마트스토어 | 판매수수료 | 표기 2.73% = 정산 3% / 판매자 마케팅 0.91% = 1% | 표기 별도·정산 포함 | [판매수수료 정산 기준](https://help.sell.smartstore.naver.com/faq/content.help?faqId=15759) |
| 11번가 | 판매수수료 | 카테고리별 (공개 자료 7~13%, 도서 15%) | 자료마다 다름 | [11번가 판매자 고객센터](https://cs.11st.co.kr/page/seller) |
| 배달의민족 | 배민배달 중개이용료 | 7.8% (상생 요금제 2.0~7.8%) | 별도 | [배민배달의 이해](https://ceo.baemin.com/guide/12699) |
| 배달의민족 | 가게배달·픽업 중개이용료 | 6.8% | 별도 | [가게배달의 이해](https://ceo.baemin.com/guide/G52001) |
| 배달의민족 | 사장님 부담 배달비 | 1,900~3,400원 (구간별) | 별도 | [상생 요금제 배달비](https://ceo.baemin.com/guide/13419) |
| 쿠팡이츠 | 중개이용료 | 7.8% (상생 요금제 2.0~7.8%) | 별도 | [쿠팡이츠 입점 안내](https://partners.coupangeats.com/onboarding/) |
| 쿠팡이츠 | 결제대행사 수수료 | 주문금액의 3% | 별도 | [서비스 이용요금](https://store.coupangeats.com/merchant/app/fee) |
| 쿠팡이츠 | 포장 중개이용료 | 6.8% (2026-04-01부터) | 별도 | [쿠팡 뉴스룸](https://news.coupang.com/archives/59590/) |

## 원칙

- **추정 금지** — 공개되지 않은 요율은 값을 만들지 않고 "직접 확인" 칸으로 넘깁니다(11번가).
- **부가세 표기 구분** — 별도로 공개된 요율은 ×1.1로 환산해 실제 차감액을 보여 주고, 표기와 실차감을 함께 적습니다.
- **서버 없음** — 정적 HTML/CSS/JS. 입력값 저장·전송·쿠키·분석 도구 0.
- **세무 자문 아님** — 부가세 신고, 소득세, 반품·쿠폰 비용은 계산에 넣지 않으며 화면에 그 사실을 적습니다.

## 구조

```
index.html            한 페이지 (계산기 · 카드 · 역산 · 손익분기 · 출처 · 기준)
assets/app.css        스타일 (모바일 우선, 320px까지)
assets/app.js         요율 데이터 + 계산 + 렌더
robots.txt / sitemap.xml / google0a0da08af174e792.html
```

## 로컬 확인

`index.html`을 그대로 열어도 동작합니다(외부 요청 없음).
요율을 바꿀 때는 `assets/app.js`의 `COUPANG_CATS` · `SS_GRADES` · `TIERS` · `SOURCES`와 `index.html`의 확인일 문구를 함께 고칩니다.

## 만든 곳

Pickteller — https://pickteller.com/ · 무료 도구 모음: [환급시계](https://tax.pickteller.com/) · [1분 서식 자판기](https://forms.pickteller.com/) · [견적 계산기](https://quote.pickteller.com/) · [디지털 상품 정산 계산기](https://payout.pickteller.com/)
