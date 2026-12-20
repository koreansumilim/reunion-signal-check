/* ==========================================================================
   재회 시그널 체크 — 이별 후 재회 가능성 1분 진단
   순수 바닐라 JS · 외부 요청 없음 · 답변은 브라우저에만 저장
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.REUNION_CONFIG || {};
  var GUIDE = CFG.guide || {};
  var STORAGE_KEY = 'reunion-signal-check-answers-v1';

  /* ------------------------------------------------------------------ *
   *  질문 데이터 (10문항)
   *  - score : 재회 시그널 지수(기본 50)에 더하는 가중치
   *  - reason / elapsed / block / lastTalk / duration / action / status / response / need
   *    : 냉각기 기간 계산과 결과 문구에 쓰이는 속성
   * ------------------------------------------------------------------ */
  var QUESTIONS = [
    {
      id: 'initiator',
      topic: '이별 통보 주체',
      title: '이별을 먼저 말한 건 누구였나요?',
      sub: '마지막 순간에 “헤어지자”는 말을 먼저 꺼낸 쪽을 떠올려 보세요.',
      options: [
        { text: '상대가 일방적으로 통보했어요', hint: '대화 없이 일방적으로 전달받은 경우', score: 8 },
        { text: '서로 어느 정도 예감한 채 정리했어요', hint: '둘 다 어느 정도 마음의 준비가 있던 경우', score: -2 },
        { text: '내가 먼저 이별을 말했어요', score: -6 },
        { text: '명확한 이별 없이 흐지부지 멀어졌어요', hint: '잠수·연락 단절 등', score: 2 }
      ]
    },
    {
      id: 'reason',
      topic: '이별 사유',
      title: '이별의 가장 큰 이유는 무엇에 가깝나요?',
      sub: '가장 무겁게 느껴지는 원인 하나를 골라 주세요.',
      options: [
        { text: '충동·상황성 이별', hint: '화난 김에 · 바쁜 시기 · 오해 · 술김에', score: 18, reason: 'impulsive' },
        { text: '감정 소진·권태', hint: '반복된 싸움 · 서로 지침 · 설렘 소진', score: 2, reason: 'burnout' },
        { text: '환경·현실 문제', hint: '거리 · 진로 · 집안 · 결혼 시기 · 경제', score: -2, reason: 'environment' },
        { text: '가치관·성격 충돌', hint: '소통 방식 · 생활 습관 · 결혼관·종교·가족관', score: -8, reason: 'values' },
        { text: '신뢰 붕괴', hint: '거짓말 · 숨기는 일 · 바람 · 반복된 약속 위반', score: -18, reason: 'trust' },
        { text: '잘 모르겠어요 / 복합적이에요', score: 0, reason: 'unknown' }
      ]
    },
    {
      id: 'elapsed',
      topic: '이별 후 경과 기간',
      title: '이별한 지 얼마나 지났나요?',
      sub: '마지막으로 두 사람이 이별을 정리한 시점을 기준으로 골라 주세요.',
      options: [
        { text: '1주 미만', score: -5, elapsed: 0.5, elapsedText: '1주 미만' },
        { text: '1주 ~ 1개월', score: 0, elapsed: 2.5, elapsedText: '약 2~3주' },
        { text: '1 ~ 3개월', score: 6, elapsed: 6, elapsedText: '약 1~3개월' },
        { text: '3개월 이상', score: -2, elapsed: 14, elapsedText: '3개월 이상' }
      ]
    },
    {
      id: 'contact',
      topic: '연락·차단 상태',
      title: '지금 연락·차단 상태는 어떤가요?',
      sub: '카카오톡·SNS 차단 여부를 기준으로 골라 주세요.',
      options: [
        { text: '카카오톡이 차단된 상태예요', hint: '차단은 됐지만 다른 채널은 열려 있을 수 있어요', score: -12, block: 'kakao' },
        { text: 'SNS·스토리까지 차단했어요', hint: '인스타·스토리 등도 볼 수 없는 상태', score: -16, block: 'both' },
        { text: '차단은 없는데, 연락하면 답이 없어요', hint: '읽씹이거나 조용한 무응답', score: -4, block: 'silent' },
        { text: '연락은 되고, 가끔 답장이 오기도 해요', score: 8, block: 'open' }
      ]
    },
    {
      id: 'lasttalk',
      topic: '마지막 대화 분위기',
      title: '마지막 대화의 분위기는 어땠나요?',
      sub: '두 사람이 마지막으로 이별을 이야기한 순간을 떠올려 보세요.',
      options: [
        { text: '격하게 싸우고 끝났어요', score: -8, lastTalk: 'fierce' },
        { text: '차분하지만 단호하게 정리했어요', score: -4, lastTalk: 'firm' },
        { text: '눈물이나 미련이 남아 있었어요', score: 10, lastTalk: 'tears' },
        { text: '서로 쿨하게 정리한 느낌이었어요', score: 0, lastTalk: 'cool' },
        { text: '연락 없이 자연스럽게 끝났어요', score: -4, lastTalk: 'ghost' }
      ]
    },
    {
      id: 'duration',
      topic: '교제 기간',
      title: '두 사람이 교제한 기간은?',
      sub: '공식적으로 사귄 기간을 기준으로 골라 주세요.',
      options: [
        { text: '3개월 미만 (썸 포함)', score: -4, duration: 'short' },
        { text: '3개월 ~ 1년', score: 4, duration: 'mid' },
        { text: '1 ~ 2년', score: 6, duration: 'long' },
        { text: '2년 이상', score: 4, duration: 'verylong' }
      ]
    },
    {
      id: 'action',
      topic: '이별 후 나의 행동',
      title: '이별 후, 내가 한 행동에 가장 가까운 것은?',
      sub: '솔직하게 골라 주세요. 결과는 누구에게도 공개되지 않아요.',
      options: [
        { text: '매달렸어요', hint: '장문 메시지 · 새벽 연락 · 반복 연락', score: -14, action: 'chase' },
        { text: '1~2번 가볍게 연락해 봤어요', score: -2, action: 'light' },
        { text: '아무 연락도 하지 않았어요', score: 8, action: 'none' },
        { text: '연락은 안 했지만 SNS만 계속 봐요', score: -4, action: 'lurk' }
      ]
    },
    {
      id: 'status',
      topic: '상대방 근황',
      title: '상대방의 요즘 근황은 어떤가요?',
      sub: '확실하지 않다면 가장 가까운 느낌으로 골라 주세요.',
      options: [
        { text: '새로 만나는 사람이 있는 것 같아요', score: -12, status: 'newperson' },
        { text: '회사·학교·모임 등에서 자주 마주쳐요', score: 2, status: 'often' },
        { text: 'SNS로만 소식을 봐요', score: 0, status: 'sns' },
        { text: '전혀 모르겠어요', hint: '연락이 끊겨서 소식을 모르는 상태', score: 0, status: 'unknown' }
      ]
    },
    {
      id: 'response',
      topic: '이별 후 상대의 반응',
      title: '이별 후 상대의 반응은 어땠나요?',
      sub: '이별 후 상대가 내게 보여 준 반응을 기준으로 골라 주세요.',
      options: [
        { text: '상대가 먼저 연락해 온 적이 있어요', score: 15, response: 'first' },
        { text: '내 연락에 답장은 해 줬어요', score: 6, response: 'reply' },
        { text: '읽고 무응답이었어요', score: -6, response: 'read' },
        { text: '완전히 무응답이거나 차단했어요', score: -10, response: 'none' }
      ]
    },
    {
      id: 'need',
      topic: '지금 필요한 것',
      title: '지금 나에게 가장 필요한 것은 무엇인가요?',
      sub: '결과 화면에서 꼭 챙겨 드릴 한 줄을 고르기 위한 질문이에요.',
      options: [
        { text: '재회할 용기와 타이밍', score: 0, need: 'courage' },
        { text: '감정 정리와 냉각기 동안 할 일', score: 0, need: 'calm' },
        { text: '상황별 첫 카톡 문구', score: 0, need: 'message' },
        { text: '그냥 조금 위로받고 싶어요', score: 0, need: 'comfort' }
      ]
    }
  ];

  var REASONS = {
    impulsive: { label: '충동·상황성 이별', base: 2, floor: 2 },
    burnout: { label: '감정 소진·권태형', base: 4, floor: 4 },
    environment: { label: '환경·현실 문제형', base: 4, floor: 4 },
    values: { label: '가치관·성격 충돌형', base: 6, floor: 6 },
    trust: { label: '신뢰 붕괴형', base: 10, floor: 10 },
    unknown: { label: '복합·잘 모르겠음', base: 4, floor: 4 }
  };

  var TIERS = {
    high: {
      key: 'high',
      label: '높음',
      band: '60~80% 구간',
      headline: '감정이 굳기 전, <em>가벼운 첫 접촉</em>이 통할 여지가 큰 상태예요',
      summary: '지금은 문이 열려 있을 가능성이 큰 구간이에요. 다만 서두르면 오히려 역효과가 날 수 있으니, 계산된 냉각기를 지키고 첫 연락의 결을 가볍게 잡아 보세요.',
      dos: [
        '최소 7일은 먼저 연락하지 않고 감정의 온도를 가라앉히세요.',
        '이별 원인을 3줄로 적고, 같은 상황에서 다르게 행동할 한 가지를 정해 실천하세요.',
        '냉각기가 끝나면 <b>차분한 안부 2문장</b>으로만 가볍게 접촉하세요. (첫 카톡 상황 A·D)'
      ],
      donts: [
        '이별 직후 장문·새벽 카톡으로 사과하거나 이유를 따지지 마세요.',
        '공통 친구로 “잘 지내냐”고 묻거나 상대 SNS를 실시간으로 지켜보지 마세요.',
        '답장이 늦다고 재촉하거나 두 번째 메시지를 연달아 보내지 마세요.'
      ]
    },
    condition: {
      key: 'condition',
      label: '조건부 가능',
      band: '35~60% 구간',
      headline: '가능성은 열려 있지만, <em>달라진 근거</em>가 필요한 구간이에요',
      summary: '이별의 사유와 관계의 온도를 보면 대화의 물꼬가 다시 트일 여지가 있는 구간이에요. 다만 냉각기 동안 반복된 갈등 패턴을 실제로 바꿨는지가 관건이에요. 시간만 보내면 같은 이유로 다시 지칠 수 있어요.',
      dos: [
        '유형별 권장 냉각기(4~6주)를 지키며 먼저 연락하지 마세요.',
        '반복된 갈등 패턴을 3줄로 정리하고, 내가 바꿀 수 있는 것 1개를 지금부터 실천하세요.',
        '“노력할게” 대신 <b>달라진 구체적 사실</b>을 하나 준비해 두세요. (예: 화나면 30분 멈추기)'
      ],
      donts: [
        '“내가 다 바꿀게” 같은 백지위임·장문 사과를 보내지 마세요.',
        '답장이 왔을 때 관계·재회 이야기를 먼저 꺼내지 마세요.',
        '상대가 짧게 답해도 서운함을 티 내거나 연달아 캐묻지 마세요.'
      ]
    },
    careful: {
      key: 'careful',
      label: '신중 필요',
      band: '20~35% 구간',
      headline: '지금은 서두르기보다 <em>준비와 냉각기</em>가 필요한 구간이에요',
      summary: '바로 연락하면 부담으로 읽힐 수 있는 구간이에요. 그렇다고 물꼬가 완전히 닫힌 건 아니에요. 충분한 냉각기를 거치고 첫 연락의 결을 바꾸면 대화를 다시 열 여지는 남아 있으니, 원인을 정리하고 천천히 움직여 보세요.',
      dos: [
        '지금은 연락을 멈추고 6~8주 이상 냉각기를 충분히 가지세요.',
        '구조적 원인(가치관·현실·신뢰)을 3줄로 정리하고, 타협 불가 조건을 먼저 적어 보세요.',
        '냉각기 동안 수면·일상·내 변화를 하나씩 쌓으며 첫 연락의 결을 준비하세요.'
      ],
      donts: [
        '지금 바로 애원·재회 요구·새벽 연락으로 상황을 밀어붙이지 마세요.',
        '상대의 SNS·행동을 감시하거나 공통 친구로 근황을 캐지 마세요.',
        '차단을 우회할 다른 계정으로 연락하지 마세요. 스토킹에 해당할 수 있어요.'
      ]
    },
    long: {
      key: 'long',
      label: '장기 냉각기 권장',
      band: '5~20% 구간',
      headline: '지금은 연락보다 <em>나의 정리</em>가 먼저인 구간이에요',
      summary: '지금 바로 연락하면 역효과가 날 위험이 크지만, 충분한 냉각기를 거치고 첫 연락의 결을 완전히 바꾸면 다시 대화의 물꼬가 트일 여지는 남아 있습니다. 이 기간은 포기가 아니라, 다시 마주쳤을 때 한층 달라져 있기 위한 준비 기간이에요.',
      dos: [
        '지금은 연락을 멈추고 충분한 냉각기(10주 이상)를 길게 가지세요.',
        '내가 통제할 수 있는 것 — 수면·식사·일상·내 변화 — 부터 하나씩 회복하세요.',
        '이 시간을 “다시 마주쳤을 때의 첫 연락의 결”을 바꾸는 준비 기간으로 써 보세요.'
      ],
      donts: [
        '근거 없는 사과·해명·재회 요구를 반복해서 보내지 마세요.',
        '상대의 반응을 확인하려고 우회 계정·공통 친구를 동원하지 마세요.',
        '“이렇게까지 했는데” 같은 죄책감 호소로 상대를 붙잡지 마세요.'
      ]
    }
  };

  var NEED_NOTES = {
    courage: '지금은 많은 용기가 필요하죠. 이 진단은 당신을 재촉하기 위한 것이 아니라, 서두르지 않아도 괜찮다는 걸 확인하기 위한 거예요.',
    calm: '지금은 마음을 정리하고 냉각기를 잘 보내는 게 가장 중요해요. 이 페이지의 “해야 할 것 3” 중 오늘 하나만 실천해 보세요.',
    message: '첫 카톡은 “답장 받기”가 아니라 “문 열어 두기”예요. 짧고 가벼운 두 문장이면 충분해요.',
    comfort: '지금 마음이 많이 지쳐 있을 것 같아요. 어떤 결과가 나오든, 당신의 감정은 충분히 소중하고 괜찮아요.'
  };

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function readCfgText(key, fallback) {
    return (CFG[key] && String(CFG[key]).trim()) || fallback;
  }

  function guideLink() {
    var url = String(GUIDE.cteeUrl || '').trim();
    var valid = /^https?:\/\//i.test(url);
    var live = valid && /ctee\.kr\/item\/store\/\d+/i.test(url);
    if (valid && !live) {
      return { href: url, live: false, label: GUIDE.fallbackLabel || 'KJI 출판 플레이스 둘러보기' };
    }
    if (live) {
      return { href: url, live: true, label: GUIDE.ctaLabel || '상황별 첫 카톡 25선 & 재회 로드맵 보기' };
    }
    return { href: GUIDE.fallbackUrl || 'https://ctee.kr/place/kjibooks', live: false, label: GUIDE.fallbackLabel || 'KJI 출판 플레이스 둘러보기' };
  }

  /* ------------------------------------------------------------------ *
   *  계산
   * ------------------------------------------------------------------ */
  function computeResult(answerIdx) {
    var picks = answerIdx.map(function (oi, qi) { return QUESTIONS[qi].options[oi]; });
    var sum = 0;
    picks.forEach(function (o) { sum += (o.score || 0); });
    var index = clamp(50 + sum, 5, 95);

    var reasonKey = picks[1].reason || 'unknown';
    var reason = REASONS[reasonKey] || REASONS.unknown;

    /* 냉각기: 기본 + 가산 − 감산, 유형별 최소 기간(floor) 적용 */
    var total = reason.base;
    var adds = [];
    function add(label, w) { if (w) { total += w; adds.push({ label: label, w: w }); } }

    var lt = picks[4].lastTalk;
    if (lt === 'fierce') add('격한 마무리', 2);
    else if (lt === 'firm') add('단호한 마무리', 1);
    else if (lt === 'tears') add('미련이 남은 마무리', 1);

    if (picks[6].action === 'chase') add('이별 후 매달림', 2);

    var blk = picks[3].block;
    if (blk === 'kakao') add('카톡 차단', 2);
    else if (blk === 'both') add('카톡·SNS 차단', 3);

    var dur = picks[5].duration;
    if (dur === 'short') add('짧은 교제(3개월 미만)', -1);
    else if (dur === 'long') add('교제 1~2년', 1);
    else if (dur === 'verylong') add('교제 2년 이상', 2);

    if (picks[7].status === 'newperson') add('상대의 새 인연', 2);

    if (picks[8].response === 'first' && reasonKey !== 'trust') add('상대가 먼저 연락', -2);

    total = Math.max(reason.floor, total);
    var elapsed = picks[2].elapsed || 0;
    var elapsedText = picks[2].elapsedText || (elapsed + '주');
    var remaining = Math.max(0, Math.ceil(total - elapsed - 0.5));

    var tierKey = index >= 65 ? 'high' : index >= 45 ? 'condition' : index >= 28 ? 'careful' : 'long';
    var tier = TIERS[tierKey];

    /* 지수 → 등급 밴드 안의 참고 퍼센트 */
    var pct;
    if (tierKey === 'high') pct = 60 + Math.round((index - 65) / 30 * 20);
    else if (tierKey === 'condition') pct = 35 + Math.round((index - 45) / 19 * 25);
    else if (tierKey === 'careful') pct = 20 + Math.round((index - 28) / 16 * 15);
    else pct = 5 + Math.round((Math.max(index, 5) - 5) / 22 * 15);
    pct = clamp(pct, 5, 85);

    var coolNote;
    if (remaining > 0) {
      coolNote = '권장 냉각기 총 ' + total + '주 중, 지금부터 <b>약 ' + remaining + '주</b>를 더 기다려 주세요. 이 기간은 연락을 참는 시간이 아니라, 다시 연락했을 때 이전과 다른 태도를 보여줄 준비를 하는 시간이에요.';
    } else {
      coolNote = '냉각기 하한선(총 ' + total + '주)은 지나왔어요. 다만 바로 재회를 꺼내지 말고, <b>거절을 받아들일 수 있는 마음인지 · 달라진 근거가 있는지 · 가벼운 첫 접촉 명분이 있는지</b>를 확인한 뒤 첫 카톡을 보내 보세요.';
    }
    if (reasonKey === 'trust') {
      coolNote += ' 신뢰 붕괴 유형은 재촉할수록 신뢰가 더 떨어져요. 상대가 문을 열었을 때만, 충분한 시간이 지난 뒤에 연락하세요.';
    }

    return {
      index: index,
      percent: pct,
      tier: tier,
      reason: reason,
      reasonKey: reasonKey,
      totalWeeks: total,
      remainingWeeks: remaining,
      elapsedWeeks: elapsed,
      elapsedText: elapsedText,
      adds: adds,
      coolNote: coolNote,
      needNote: NEED_NOTES[picks[9].need || 'courage'] || NEED_NOTES.courage,
      blocked: blk === 'kakao' || blk === 'both'
    };
  }

  /* ------------------------------------------------------------------ *
   *  DOM
   * ------------------------------------------------------------------ */
  var state = { idx: 0, answers: new Array(QUESTIONS.length).fill(null), lock: false, result: null };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2400);
  }

  function applyConfig() {
    $all('[data-config]').forEach(function (el) {
      var k = el.getAttribute('data-config');
      if (CFG[k]) el.textContent = CFG[k];
    });
    var d = $('#footer-disclaimer');
    if (d && CFG.disclaimer) d.textContent = CFG.disclaimer + '. 이 진단은 심리 상담·의학적 진료·법률 자문이 아닙니다.';
    var s = $('#footer-safety');
    if (s && CFG.safetyNote) s.textContent = CFG.safetyNote;
    document.title = document.title; /* keep */
  }

  function showView(name, opts) {
    opts = opts || {};
    ['landing', 'quiz', 'result'].forEach(function (v) {
      var el = $('#view-' + v);
      if (el) el.hidden = (v !== name);
    });
    document.body.setAttribute('data-view', name);
    if (!opts.keepScroll) {
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
      catch (e) { window.scrollTo(0, 0); }
    }
  }

  function renderQuestion() {
    var q = QUESTIONS[state.idx];
    var picked = state.answers[state.idx];
    var stage = $('#quiz-stage');
    var letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    var optsHtml = q.options.map(function (o, i) {
      var hint = o.hint ? '<span class="opt-hint">' + escapeHtml(o.hint) + '</span>' : '';
      return '<button type="button" class="opt' + (picked === i ? ' is-picked' : '') + '" data-opt="' + i + '">' +
        '<span class="opt-key" aria-hidden="true">' + letters[i] + '</span>' +
        '<span class="opt-text">' + escapeHtml(o.text) + hint + '</span>' +
        '</button>';
    }).join('');
    stage.innerHTML =
      '<div class="q-card" data-qid="' + q.id + '">' +
        '<div class="q-meta">질문 ' + (state.idx + 1) + ' / ' + QUESTIONS.length + ' · ' + escapeHtml(q.topic) + '</div>' +
        '<h2 class="q-title" id="q-title">' + escapeHtml(q.title) + '</h2>' +
        (q.sub ? '<p class="q-sub">' + escapeHtml(q.sub) + '</p>' : '') +
        '<div class="q-options" role="group" aria-labelledby="q-title">' + optsHtml + '</div>' +
        '<p class="q-foot">정답은 없어요. 지금의 상황과 가장 가까운 것을 골라 주세요.</p>' +
      '</div>';

    $('#quiz-idx').textContent = String(state.idx + 1);
    var bar = $('#progress-bar');
    if (bar) bar.style.width = ((state.idx) / QUESTIONS.length * 100) + '%';
    var pr = $('.progress');
    if (pr) pr.setAttribute('aria-valuenow', String(state.idx));
    var backBtn = $('[data-action="back"]');
    if (backBtn) backBtn.disabled = state.idx === 0;
    state.lock = false;
  }

  function startQuiz() {
    state.idx = 0;
    state.answers = new Array(QUESTIONS.length).fill(null);
    state.result = null;
    clearQuery();
    showView('quiz');
    renderQuestion();
  }

  function pickOption(i) {
    if (state.lock) return;
    var q = QUESTIONS[state.idx];
    if (i < 0 || i >= q.options.length) return;
    state.answers[state.idx] = i;
    $all('.opt', $('#quiz-stage')).forEach(function (el) {
      el.classList.toggle('is-picked', Number(el.getAttribute('data-opt')) === i);
    });
    state.lock = true;
    saveAnswers();
    setTimeout(function () {
      if (state.idx < QUESTIONS.length - 1) {
        state.idx += 1;
        renderQuestion();
      } else {
        finishQuiz(true);
      }
    }, 220);
  }

  function finishQuiz(pushUrl) {
    var res = computeResult(state.answers);
    state.result = res;
    renderResult(res);
    showView('result');
    if (pushUrl) {
      var code = encodeAnswers(state.answers);
      try { history.replaceState(null, '', '?a=' + code); } catch (e) {}
    }
  }

  function encodeAnswers(ans) {
    return ans.map(function (i) { return Number(i).toString(36); }).join('');
  }

  function decodeAnswers(code) {
    if (!/^[0-9a-z]{10}$/i.test(code || '')) return null;
    var out = [];
    for (var i = 0; i < 10; i++) {
      var n = parseInt(code.charAt(i), 36);
      if (isNaN(n) || n < 0 || n >= QUESTIONS[i].options.length) return null;
      out.push(n);
    }
    return out;
  }

  function clearQuery() {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }

  function shareUrl() {
    var code = encodeAnswers(state.answers);
    var base = String(CFG.siteUrl || '').trim();
    if (!/^https?:\/\//i.test(base)) base = location.origin + location.pathname;
    return base.replace(/[?#].*$/, '').replace(/\/*$/, '/') + '?a=' + code;
  }

  function renderResult(res) {
    var tier = res.tier;
    var link = guideLink();
    var stars = '<span style="left:10%;top:18%;width:4px;height:4px;opacity:.7"></span>' +
      '<span style="left:30%;top:9%;width:3px;height:3px;opacity:.5"></span>' +
      '<span style="left:56%;top:14%;width:3px;height:3px;opacity:.45"></span>' +
      '<span style="left:78%;top:9%;width:4px;height:4px;opacity:.55"></span>';

    var chips = (GUIDE.ctaChips || []).map(function (c) { return '<span>' + escapeHtml(c) + '</span>'; }).join('');
    var formulaChips = '<span>유형 기본 ' + REASONS[res.reasonKey].base + '주</span>';
    res.adds.forEach(function (a) {
      formulaChips += '<span>' + escapeHtml(a.label) + ' ' + (a.w > 0 ? '+' : '') + a.w + '주</span>';
    });
    formulaChips += '<span>경과: ' + escapeHtml(res.elapsedText) + '</span>';

    var html =
      '<article class="res-hero" data-tier="' + tier.key + '">' +
        '<div class="res-stars" aria-hidden="true">' + stars + '<span class="res-moon"></span></div>' +
        '<div class="res-hero-in">' +
          '<div class="res-kicker">진단 결과 · 재회 시그널 지수</div>' +
          '<div class="res-tier-row">' +
            '<span class="res-tier"><span class="dot" aria-hidden="true"></span>' + escapeHtml(tier.label) + '</span>' +
            '<span class="res-band">가능성 밴드 ' + escapeHtml(tier.band) + '</span>' +
          '</div>' +
          '<h2 class="res-headline">' + tier.headline + '</h2>' +
          '<p class="res-summary">' + escapeHtml(tier.summary) + '</p>' +
          '<div class="res-percent"><b id="res-percent-value">' + res.percent + '%</b><span>참고 확률 · ' + escapeHtml(tier.band) + '</span></div>' +
          '<div class="res-meter" aria-hidden="true"><i style="width:' + res.percent + '%"></i></div>' +
          '<div class="res-meter-labels" aria-hidden="true"><span>5%</span><span>20%</span><span>35%</span><span>60%</span><span>80%</span></div>' +
        '</div>' +
      '</article>' +

      '<article class="res-card" id="cooling-card">' +
        '<div class="res-card-t">NO CONTACT</div>' +
        '<h3>권장 냉각기 — 지금은 이만큼의 시간이 필요해요</h3>' +
        '<p>이별 유형(<b>' + escapeHtml(res.reason.label) + '</b>)을 기준으로, 지금의 상황에 맞는 냉각기 기간을 계산했어요.</p>' +
        '<div class="cool-grid">' +
          '<div class="cool-box main"><div class="lbl">권장 냉각기 총기간</div><div class="val" id="cool-total">약 ' + res.totalWeeks + '주</div><div class="sub">' + escapeHtml(res.reason.label) + ' 기준</div></div>' +
          '<div class="cool-box"><div class="lbl">지금부터 더</div><div class="val" id="cool-remaining">' + (res.remainingWeeks > 0 ? res.remainingWeeks + '주' : '0주') + '</div><div class="sub">' + (res.remainingWeeks > 0 ? '조용히 기다리는 시간' : '하한선 통과 · 게이트 확인') + '</div></div>' +
          '<div class="cool-box"><div class="lbl">이별 후 경과</div><div class="val" style="font-size:19px">' + escapeHtml(res.elapsedText) + '</div><div class="sub">내가 고른 경과 기간</div></div>' +
        '</div>' +
        '<div class="cool-formula" aria-label="계산 요약">' + formulaChips + '</div>' +
        '<p class="cool-note">' + res.coolNote + '</p>' +
      '</article>' +

      '<div class="dd-grid">' +
        '<article class="dd-card do">' +
          '<h3><span class="dd-ico" aria-hidden="true">✓</span>지금 당장 해야 할 것 3</h3>' +
          '<ul>' + tier.dos.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '</article>' +
        '<article class="dd-card dont">' +
          '<h3><span class="dd-ico" aria-hidden="true">✕</span>지금 당장 하지 말아야 할 것 3</h3>' +
          '<ul>' + tier.donts.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '</article>' +
      '</div>' +

      '<div class="need-note"><span class="need-ico" aria-hidden="true">✎</span><span>' + escapeHtml(res.needNote) + '</span></div>' +

      '<article class="res-card" id="share-card">' +
        '<div class="res-card-t">SHARE</div>' +
        '<h3>결과를 저장하거나 공유해 보세요</h3>' +
        '<p>공유 링크에는 내 답변 번호만 담겨요. 나중에 링크를 다시 열면 같은 결과를 볼 수 있어요.</p>' +
        '<div class="share-row" style="margin-top:14px">' +
          '<button type="button" class="share-btn primary" data-action="share">결과 공유하기 <span aria-hidden="true">↗</span></button>' +
          '<button type="button" class="share-btn" data-action="copy">링크 복사</button>' +
        '</div>' +
        '<p class="share-hint">공유 링크는 이 브라우저에만 저장되며, 어디에도 자동 전송되지 않아요.</p>' +
      '</article>' +

      '<article class="cta-card" id="cta-card" data-cta-state="' + (link.live ? 'active' : 'fallback') + '">' +
        '<figure class="cta-art"><img src="previews/illust/cta_illust.png" width="1344" height="756" alt="달빛 아래 따뜻한 불빛이 새어 나오는 조용한 카페 골목" loading="lazy"></figure>' +
        '<span class="cta-moon" aria-hidden="true"></span>' +
        '<div class="cta-in">' +
          '<span class="cta-kicker">KJI 출판 · 재회 로드맵</span>' +
          '<h3 class="cta-title">' + escapeHtml(GUIDE.title || '이별 후 재회 타이밍 & 상황별 첫 카톡 실전 로드맵') + '</h3>' +
          '<p class="cta-desc">지금의 결과에서 한 걸음 더 — 이별 사유 5유형 진단표, 냉각기 계산법, 상황별 첫 카톡 25선, 절대 보내면 안 되는 멘트 12선, 내 상황이 없을 때의 만능 조립 공식과 2·3·4턴 후속 대답, 답장에서 만남으로 이어지는 3단계 대화법, 재회 후 재발 방지 체크리스트까지 <b>' + escapeHtml(GUIDE.pageLabel || 'A4 26쪽 PDF') + '</b>에 담았어요.</p>' +
          '<div class="cta-chips">' + chips + '</div>' +
          '<div class="cta-price-row">' +
            '<span class="cta-price"><span class="l">크티 KJI 출판</span><span class="v">' + escapeHtml(GUIDE.priceLabel || '9,900원') + '</span></span>' +
            '<span class="cta-price-note">' + escapeHtml(GUIDE.ctaNote || '구매 즉시 PDF 다운로드') + (link.live ? '' : ' · 상품 준비 중') + '</span>' +
          '</div>' +
          '<a class="cta-btn" id="cta-btn" href="' + escapeHtml(link.href) + '" target="_blank" rel="noopener" data-cta="roadmap">' +
            '<span>' + escapeHtml(link.label) + '</span><span class="arrow" aria-hidden="true">↗</span>' +
          '</a>' +
          '<p class="cta-under">' + (link.live ? '실수 없이 다시 연결되는 첫 카톡의 결을, 지금부터 미리 준비해 두세요.' : '곧 크티 KJI 출판에서 더 자세한 로드맵으로 찾아뵐게요.') + '</p>' +
        '</div>' +
      '</article>' +

      '<div class="res-foot">' +
        '<button type="button" class="btn btn-outline" data-action="restart">처음부터 다시 진단하기</button>' +
        '<a class="btn btn-outline" href="#top" data-action="home">메인으로</a>' +
      '</div>' +
      '<p class="disclaimer-note"><b>' + escapeHtml(CFG.disclaimer || '참고용 진단이며 개인 상황에 따라 달라질 수 있습니다') + '.</b> ' + escapeHtml(CFG.safetyNote || '') + '</p>';

    $('#result-root').innerHTML = html;
  }

  function saveAnswers() {
    try { sessionStorage.setItem(STORAGE_KEY, encodeAnswers(state.answers)); } catch (e) {}
  }

  /* ------------------------------------------------------------------ *
   *  공유
   * ------------------------------------------------------------------ */
  function shareResult() {
    var url = shareUrl();
    var tier = state.result ? state.result.tier.label : '';
    var title = '이별 후 재회 가능성 1분 진단 — ' + tier;
    var text = '내 재회 시그널 진단 결과: ' + tier + '. 너도 1분 진단 해볼래?';
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function () {});
      return;
    }
    copyText(url);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('결과 링크를 복사했어요'); })
        .catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      toast(ok ? '결과 링크를 복사했어요' : '복사에 실패했어요. 주소를 직접 복사해 주세요.');
    } catch (e) {
      toast('복사에 실패했어요. 주소를 직접 복사해 주세요.');
    }
  }

  /* ------------------------------------------------------------------ *
   *  이벤트
   * ------------------------------------------------------------------ */
  document.addEventListener('click', function (ev) {
    var actionEl = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (actionEl) {
      var action = actionEl.getAttribute('data-action');
      if (action === 'start') { ev.preventDefault(); startQuiz(); return; }
      if (action === 'back') {
        ev.preventDefault();
        if (state.idx > 0 && !state.lock) { state.idx -= 1; renderQuestion(); }
        return;
      }
      if (action === 'home') {
        if (actionEl.tagName === 'A' && actionEl.getAttribute('href') === '#top') { /* let scroll */ }
        clearQuery(); showView('landing'); return;
      }
      if (action === 'restart') { ev.preventDefault(); startQuiz(); return; }
      if (action === 'share') { ev.preventDefault(); shareResult(); return; }
      if (action === 'copy') { ev.preventDefault(); copyText(shareUrl()); return; }
    }
    var optEl = ev.target.closest ? ev.target.closest('[data-opt]') : null;
    if (optEl) {
      ev.preventDefault();
      pickOption(Number(optEl.getAttribute('data-opt')));
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (document.body.getAttribute('data-view') !== 'quiz') return;
    var map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5 };
    if (ev.key in map) pickOption(map[ev.key]);
  });

  /* ------------------------------------------------------------------ *
   *  초기화
   * ------------------------------------------------------------------ */
  function init() {
    applyConfig();
    var params = new URLSearchParams(location.search);
    var code = params.get('a');
    var decoded = decodeAnswers(code);
    if (decoded) {
      state.answers = decoded;
      finishQuiz(false);
      return;
    }
    showView('landing');
  }

  init();
})();
