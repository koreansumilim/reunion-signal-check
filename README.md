# 🌙 재회 시그널 체크 — 이별 후 재회 가능성 1분 진단 (`reunion-signal-check`)

이별 후 재회 가능성을 1분 만에 무료로 진단하는 정적 웹툴과 유료 PDF 로드맵(9,900원)을 함께 패키지한 프로젝트입니다.

| 구분 | 주소·경로 |
|---|---|
| 라이브 웹툴 (GitHub Pages) | https://koreansumilim.github.io/reunion-signal-check/ |
| 유료 로드맵 (크티 KJI 출판) | https://ctee.kr/item/store/131770 — 「이별 후 재회 타이밍 & 상황별 첫 카톡 실전 로드맵」, 9,900원, A4 24쪽 PDF, 생성형 AI 표시 「대부분 AI로 만들었어요」 |
| 유료 PDF 원본(비공개 — 저장소에 올리지 않음) | `projects/reunion-signal-check/guide/reunion-roadmap-guide.pdf` (24쪽, 3,732,768 bytes) |
| GitHub 저장소 | https://github.com/koreansumilim/reunion-signal-check (Public, `main`) |

> ⚠️ `guide/` 폴더(유료 PDF·빌드 소스·원고)는 **유료 상품이므로 GitHub 저장소에 푸시하지 않습니다.** 공개 저장소에는 웹툴(`index.html`, `styles.css`, `app.js`, `config.js`, `robots.txt`, `sitemap.xml`, `.nojekyll`), `previews/`(OG·스크린샷), `tests/`, `README.md`만 올라갑니다.

---

## 1. 무료 1분 진단 웹툴

- 모바일 우선 · 외부 CDN/폰트/스크립트 없음 · 순수 HTML/CSS/JS
- 디자인: **미드나잇 라벤더 × 소프트 아이보리** (달·별 모티프) — 썸마디 등 다른 웹툴과 구분되는 톤
- **감성 일러스트 2장** (`previews/illust/hero_illust.png` 달빛 드는 밤의 창가, `previews/illust/cta_illust.png` 달빛 아래 카페 골목) — `images` CLI로 생성한 무텍스트 일러스트. 히어로(결과 미리보기 칩과 함께)와 결과 화면의 로드맵 CTA 카드 상단에 배치
- 10문항: 이별 통보 주체 · 이별 사유(5유형) · 경과 기간 · 연락/차단 상태 · 마지막 대화 분위기 · 교제 기간 · 이별 후 내 행동 · 상대 근황 · 상대 반응 · 지금 필요한 것

### 결과 화면
1. **재회 가능성 등급 4단계 + 확률 밴드**
   - `높음` 60~80% · `조건부 가능` 35~60% · `신중 필요` 20~35% · `장기 냉각기 권장` 5~20%
   - 지수(5~95) → 등급 밴드 안의 참고 퍼센트로 매핑해 표시 (예: 52% → 조건부 가능 · 35~60% 구간)
2. **권장 냉각기(No Contact) 기간** — 유형 기본 기간 + 가산 요인 − 경과 기간, 유형별 최소 기간(floor) 적용
   - 기본: 충동 2 · 감정 소진 4 · 환경 4 · 가치관 6 · 신뢰 붕괴 10 · 모름 4 (주)
   - 가산: 격한 마무리 +2 · 단호/미련 마무리 +1 · 매달림 +2 · 카톡 차단 +2 · 카톡+SNS 차단 +3 · 교제 1~2년 +1 · 2년 이상 +2 · 상대 새 인연 +2 · 짧은 교제 −1 · 상대가 먼저 연락 −2(신뢰 붕괴 제외)
3. **지금 당장 해야 할 것 3 · 하지 말아야 할 것 3** (등급별 문구)
4. `결과 공유하기`(Web Share API → 미지원 시 링크 복사) · `링크 복사` — 결과는 `?a=` 10자리 코드로 복원
5. **유료 로드맵 CTA 카드** — `config.js`의 `guide.cteeUrl`로 연결, 라벨 `실수 없이 다시 연결되는 상황별 첫 카톡 25선 & 재회 로드맵 보기 (9,900원)`
6. 참고용 안내 `참고용 진단이며 개인 상황에 따라 달라질 수 있습니다` + 안전 안내(112 · 1366 · 1577-0199)

### 톤 원칙 (대표님 피드백 반영)
- 낮은 구간·차단 상황에서도 **절대 “재회 불가 · 포기하세요”처럼 희망을 끊는 문구를 쓰지 않습니다.**
- `장기 냉각기 권장` 결과에는 다음 문장이 항상 포함됩니다:
  > 지금 바로 연락하면 역효과가 날 위험이 크지만, 충분한 냉각기를 거치고 첫 연락의 결을 완전히 바꾸면 다시 대화의 물꼬가 트일 여지는 남아 있습니다.
- 유료 CTA는 모든 등급에서 “지금부터 준비할 수 있는 해결책” 중심 라벨을 유지합니다.

### 설정 (`config.js`)
- `siteUrl`: `https://koreansumilim.github.io/reunion-signal-check/`
- `guide.cteeUrl`: `https://ctee.kr/item/store/131770`
- `guide.ctaLabel`: `실수 없이 다시 연결되는 상황별 첫 카톡 25선 & 재회 로드맵 보기 (9,900원)`
- `guide.cteeUrl`이 `https://ctee.kr/item/store/<ID>` 형식이 아니면 CTA는 `fallbackUrl`(KJI 출판 플레이스)로 연결됩니다.

---

## 2. 유료 로드맵 PDF (`guide/`, 저장소 비공개)

- 제목: **이별 후 재회 타이밍 & 상황별 첫 카톡 실전 로드맵** (KJI 출판, 2026.12 v1.0, A4 24쪽)
- 구성
  - 01 재회 가능성 현실 진단 — 세 가지 전제 · 5유형 개요 · 현실 진단표 · 유형별 심층 진단(위험 신호 4 포함) · 6문항 자가 점검
  - 02 냉각기(No Contact) 설계 — 오해 3가지 · 기간 계산 공식/요인 · 예시 4케이스 · 행동 규칙(해야 할 7 / 하지 말 것 8) · 종료 신호 4게이트
  - 03 상황별 첫 카톡 — 5원칙·시간대 · **상황 A~G 첫 카톡 25선**(해설 포함) · **최악의 멘트 12선**(대안 포함) · 답장 왔을 때 첫 3줄 대응 5케이스
  - 04 3단계 대화법 — Stage 1~3 · Before/After 대화 예시 · 만남 제안 공식 · 거절 대응 · 2-2 규칙 · 30분 룰
  - 05 재발 방지 — 재회 전 체크리스트 10 · 재회 후 30일 점검 · 서로 말해 볼 5가지 질문
  - 부록 — 무료 진단 웹툴 · 도움 받을 곳 · 라이선스 · AI 제작 안내 · 면책

### 빌드 / 미리보기 재생성
```bash
cd projects/reunion-signal-check/guide/build
python3 make_guide.py        # guide/reunion-roadmap-guide.pdf + previews/qa/page_XX.png + pdf_build_report.json
python3 make_previews.py     # previews/thumb_800x600.png · detail_01.png · og.png
```
- `make_guide.py`는 Chromium(Playwright)으로 HTML→PDF 렌더 후 각 `.pg-body` 넘침을 측정합니다. (**현재 24쪽 · 넘침 0 · 3,732,768 bytes**)
- `guide/ctee_description.txt`: 크티 상세 설명 원문
- 크티 업로드 자산: 썸네일 `guide/previews/thumb_800x600.png`, 상세 이미지 `guide/previews/detail_01.png`, 판매 파일 `guide/reunion-roadmap-guide.pdf`

---

## 3. 검증 (`tests/verify.py`)

```bash
cd projects/reunion-signal-check
python3 tests/verify.py                                   # 로컬 (임시 HTTP 서버)
python3 tests/verify.py https://koreansumilim.github.io/reunion-signal-check/   # 라이브
```
- 결과: 로컬 **78/78 통과** (`tests/report.json`), 라이브 **62/62 통과** (`tests/live_report.json`)
- 검증 범위: SEO/OG/canonical/robots/sitemap · 랜딩·4단계 카드·FAQ·희망 톤 · 퀴즈 10문항 풀 플로우(진행률·이전 선택 유지·키보드) · 4개 아키타입 등급/밴드/확률/냉각기 일치 · 희망 단절 문구 부재 · CTA(활성·라벨·새 탭·config 일치) · 면책·안전 문구 · 공유 링크 `?a=` 왕복 · 히어로·CTA 감성 일러스트 로드/레이아웃 · 모바일 390/데스크톱 1280 가로 스크롤 0 · 콘솔 에러 0 · 실패/외부 요청 0

### 배포 절차 (기존 계산기·진단기와 동일)
이 작업 환경의 `gh` 토큰은 무효이므로, 브라우저(`koreansumilim`) 세션으로 임시 fine-grained PAT(저장소 1개 · Contents R/W · Pages R/W · 7일)를 만들어 `vault capture-secret ... --click <ref>`로 **값 노출 없이** 캡처한 뒤, GitHub Git Data API로 푸시하고, 푸시 직후 GitHub Settings에서 토큰을 삭제(401 확인)하고 `vault delete-secret`으로 정리합니다.

---

## 4. 디렉터리 구조
```
projects/reunion-signal-check/
├── index.html · styles.css · app.js · config.js
├── robots.txt · sitemap.xml · .nojekyll
├── previews/                    # og.png, 랜딩·퀴즈·결과 스크린샷
│   └── illust/                  # hero_illust.png · cta_illust.png (감성 일러스트)
├── tests/verify.py · report.json · live_report.json
└── guide/                       # ⚠️ 유료 상품 — GitHub에 올리지 않음
    ├── reunion-roadmap-guide.pdf
    ├── ctee_description.txt
    ├── previews/ (qa/page_01~24.png, thumb_800x600.png, detail_01.png, og.png)
    └── build/ (make_guide.py, guide.css, make_previews.py, pdf_build_report.json)
```
