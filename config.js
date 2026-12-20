/* ==========================================================================
   이별 후 재회 가능성 1분 진단 — 사이트 설정
   --------------------------------------------------------------------------
   이 파일만 수정하면 사이트에 바로 반영됩니다. (빌드 과정 없음)

   1) 유료 로드맵 연결
      - guide.cteeUrl 에 크티 상품 URL(https://ctee.kr/item/store/<ID>)을 넣으면
        결과 화면의 로드맵 CTA 버튼이 해당 상품으로 연결됩니다.
      - 비어 있거나 http(s) 주소가 아니면 guide.fallbackUrl(KJI 출판 플레이스)로
        연결되고 버튼 라벨은 "준비 중" 안내로 유지됩니다.

   2) 배포 후 siteUrl 에는 실제 주소
      (https://koreansumilim.github.io/reunion-signal-check/)를 넣어 주세요.
      비워 두면 공유 링크는 현재 접속 주소를 그대로 사용합니다.
   ========================================================================== */

window.REUNION_CONFIG = {
  brandName: '재회 시그널 체크',
  brandSub: '무료 · 1분 · 10문항',
  publisherName: 'KJI 출판',

  /* 배포 주소 (OG/공유 링크용) */
  siteUrl: 'https://koreansumilim.github.io/reunion-signal-check/',

  /* 유료 로드맵 (크티 KJI 출판) */
  guide: {
    title: '이별 후 재회 타이밍 & 상황별 첫 카톡 실전 로드맵',
    priceLabel: '9,900원',
    pageLabel: 'A4 26쪽 PDF',
    /* 크티 상품 등록 후 발급된 URL (예: https://ctee.kr/item/store/000000) */
    cteeUrl: 'https://ctee.kr/item/store/131770',
    /* CTA 버튼 라벨 — 낮은 구간에서도 "지금부터 준비할 수 있는 해결책" 중심으로 */
    ctaLabel: '실수 없이 다시 연결되는 상황별 첫 카톡 25선 & 재회 로드맵 보기 (9,900원)',
    ctaNote: '구매 즉시 PDF 다운로드 · 크티 KJI 출판',
    ctaChips: ['이별 사유 5유형 진단표', '냉각기 기간 계산법', '상황별 첫 카톡 25선', '만능 조립 공식', '2·3·4턴 후속 대화', '최악의 멘트 12선', '답장→만남 3단계', '재발 방지 체크리스트'],
    fallbackUrl: 'https://ctee.kr/place/kjibooks',
    fallbackLabel: 'KJI 출판 플레이스 둘러보기'
  },

  /* 하단 안내 문구 */
  disclaimer: '참고용 진단이며 개인 상황에 따라 달라질 수 있습니다',
  safetyNote: '폭력·협박·지속적 통제가 있었다면 이 진단을 멈추고 안전 확보와 전문 상담(112 · 여성긴급전화 1366 · 정신건강 위기상담 1577-0199)을 먼저 받아 주세요.'
};
