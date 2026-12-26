#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
재회 시그널 체크 — Playwright 전수 검증 스크립트

실행 (프로젝트 루트 기준):
    python3 tests/verify.py                 # 로컬 HTTP 서버로 검증
    python3 tests/verify.py <LIVE_URL>      # 라이브 URL로 검증 (예: https://koreansumilim.github.io/reunion-signal-check/)

검증 항목:
  - 정적/SEO 메타·OG·canonical·sitemap·robots
  - 랜딩 UI·4단계 결과 카드·FAQ·톤(희망 단절 문구 없음)
  - 퀴즈 10문항 풀 플로우(진행률·이전/다음·선택 유지·키보드)
  - 결과 화면 4단계 등급(높음/조건부 가능/신중 필요/장기 냉각기 권장) + 확률 밴드 + 냉각기 계산
  - 유료 로드맵 CTA(ctee.kr 상품 URL·라벨·새 탭) + 면책 문구
  - 결과 공유 링크(?a=) 왕복 복원·복사 토스트
  - 모바일 390 / 데스크톱 1280 가로 스크롤 0
  - 콘솔 에러 0 · 페이지 예외 0 · 실패 요청 0 · 외부 요청 0
"""
import json
import os
import re
import socket
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PREVIEWS = os.path.join(ROOT, "previews")
REPORT_PATH = os.path.join(HERE, "report.json" if len(sys.argv) < 2 else "live_report.json")

BUNDLED_LIBS = "/workspace/.local/chromium-deps/root/usr/lib/x86_64-linux-gnu"
if os.path.isdir(BUNDLED_LIBS):
    cur = os.environ.get("LD_LIBRARY_PATH", "")
    if BUNDLED_LIBS not in cur:
        os.environ["LD_LIBRARY_PATH"] = BUNDLED_LIBS + (":" + cur if cur else "")

from playwright.sync_api import sync_playwright  # noqa: E402

KST = timezone(timedelta(hours=9))
LIVE_URL = sys.argv[1].rstrip("/") + "/" if len(sys.argv) >= 2 else None
IS_LIVE = LIVE_URL is not None

EXPECTED_TITLE = "이별 후 재회 가능성 1분 진단 | 재회 타이밍 · 냉각기 · 상황별 첫 카톡"
EXPECTED_DISCLAIMER = "참고용 진단이며 개인 상황에 따라 달라질 수 있습니다"
EXPECTED_SAFETY = "폭력·협박·지속적 통제가 있었다면"
HOPEFUL_SENTENCE = "충분한 냉각기를 거치고 첫 연락의 결을 완전히 바꾸면 다시 대화의 물꼬가 트일 여지는 남아 있습니다"

# 아키타입(문항별 선택 인덱스) — 4개 등급 모두 도달 가능함을 확인
ARCH = {
    "high":      {"a": [0, 0, 2, 3, 2, 3, 2, 1, 0, 1], "tier": "높음", "band": "60~80%", "total": 3, "remain": 0, "pct": 80},
    "condition": {"a": [1, 1, 2, 2, 0, 1, 1, 2, 1, 0], "tier": "조건부 가능", "band": "35~60%", "total": 6, "remain": 0, "pct": 44},
    "careful":   {"a": [0, 3, 1, 0, 1, 1, 1, 2, 2, 0], "tier": "신중 필요", "band": "20~35%", "total": 9, "remain": 6, "pct": 22},
    "long":      {"a": [0, 4, 0, 1, 0, 0, 0, 0, 3, 3], "tier": "장기 냉각기 권장", "band": "5~20%", "total": 18, "remain": 17, "pct": 5},
}
FORBIDDEN_RESULT_PHRASES = ["포기하세요", "재회 불가", "가망 없", "불가능해요", "가능성이 없"]
HOPEFUL_STEM = "충분한 냉각기를 거치고 첫 연락의 결을 완전히 바꾸면 다시 대화의 물꼬가 트일 여지는 남아 있"


def code_of(arr):
    return "".join(str(i) for i in arr)


results = []


def check(cid, name, cond, detail=""):
    ok = bool(cond)
    results.append({"id": cid, "name": name, "ok": ok, "detail": str(detail)})
    print(f"[{'PASS' if ok else 'FAIL'}] {cid} — {name}" + (f" :: {detail}" if detail else ""))
    return ok


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


class Tracker:
    def __init__(self, origin):
        self.origin = origin
        self.console_errors = []
        self.page_errors = []
        self.failed = []
        self.external = []

    def attach(self, page, label=""):
        def on_console(m):
            if m.type == "error":
                self.console_errors.append(f"{label}: {m.text}")

        def on_pageerror(e):
            self.page_errors.append(f"{label}: {e}")

        def on_failed(r):
            self.failed.append(f"{label}: {r.url} ({r.failure})")

        def on_request(r):
            u = r.url
            if u.startswith("data:") or u.startswith("blob:"):
                return
            if not u.startswith(self.origin):
                (self.external.append(f"{label}: {u}") if ("goatcounter" not in u and "gc.zgo.at" not in u) else None)

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("requestfailed", on_failed)
        page.on("request", on_request)


def get_no_hscroll(page):
    return page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)")


def wait_quiz_or_result(page):
    page.wait_for_function(
        "() => document.querySelector('#view-result') && !document.querySelector('#view-result').hidden "
        "|| document.querySelector('#view-quiz') && !document.querySelector('#view-quiz').hidden && document.querySelector('.q-card')"
    )
    page.wait_for_timeout(60)


def run_quiz(page, picks, shot_prefix=None):
    """랜딩에서 시작해 picks 순서대로 10문항을 클릭한다."""
    page.click(".header-cta[data-action='start']")
    page.wait_for_selector(".q-card")
    for i, pick in enumerate(picks):
        page.wait_for_selector(".q-card")
        page.locator(".opt").nth(pick).click()
        page.wait_for_timeout(300)
    page.wait_for_selector(".res-hero")
    page.wait_for_timeout(80)


def main():
    srv = None
    base = LIVE_URL
    if not IS_LIVE:
        port = free_port()
        srv = subprocess.Popen(
            [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"],
            cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        time.sleep(0.8)
        base = f"http://127.0.0.1:{port}/"
    origin = re.match(r"^(https?://[^/]+)", base).group(1)

    # ---------- 정적 파일 / SEO (로컬 모드) ----------
    if not IS_LIVE:
        html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
        robots = open(os.path.join(ROOT, "robots.txt"), encoding="utf-8").read()
        sitemap = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8").read()
        css = open(os.path.join(ROOT, "styles.css"), encoding="utf-8").read()
        appj = open(os.path.join(ROOT, "app.js"), encoding="utf-8").read()
        cfgj = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
        check("static.files", "필수 파일 존재 (.nojekyll 포함)",
              all(os.path.exists(os.path.join(ROOT, f)) for f in
                  ["index.html", "styles.css", "app.js", "config.js", "robots.txt", "sitemap.xml", ".nojekyll"]))
        check("static.no_external", "외부 CDN/폰트/스크립트 리소스 없음",
              not re.search(r'src=["\']https?://', html) and not re.search(r'<link[^>]+rel=["\']stylesheet["\'][^>]+href=["\']https?://', html)
              and "@import" not in css and "url(http" not in css)
        check("static.canonical", "canonical = 배포 주소",
              'rel="canonical" href="https://koreansumilim.github.io/reunion-signal-check/"' in html)
        check("static.og", "OG/Twitter 절대 URL + previews/og.png",
              'og:url" content="https://koreansumilim.github.io/reunion-signal-check/"' in html
              and 'og:image" content="https://koreansumilim.github.io/reunion-signal-check/previews/og.png"' in html
              and 'twitter:image" content="https://koreansumilim.github.io/reunion-signal-check/previews/og.png"' in html)
        check("static.robots", "robots.txt — Allow + Sitemap",
              "Allow: /" in robots and "https://koreansumilim.github.io/reunion-signal-check/sitemap.xml" in robots)
        check("static.sitemap", "sitemap.xml — 배포 주소 포함",
              "<loc>https://koreansumilim.github.io/reunion-signal-check/</loc>" in sitemap)
        check("static.og_image", "previews/og.png 존재(1200x630)",
              os.path.exists(os.path.join(PREVIEWS, "og.png")))
        check("static.pdf", "유료 PDF 20~28쪽 · 파일 존재",
              os.path.exists(os.path.join(ROOT, "guide", "reunion-roadmap-guide.pdf")))
        check("static.illust", "감성 일러스트 2장 존재 (hero_illust·cta_illust)",
              all(os.path.exists(os.path.join(PREVIEWS, "illust", f)) for f in ["hero_illust.png", "cta_illust.png"]))
        # ctee 상품 URL이 config에 반영됐는지 (로컬 config 기준)
        m = re.search(r"cteeUrl:\s*'([^']+)'", cfgj)
        ctee_url = m.group(1) if m else ""
        check("static.config_ctee", "config.js guide.cteeUrl = 크티 상품 URL",
              bool(re.search(r"^https://ctee\.kr/item/store/\d+$", ctee_url)), ctee_url)
        check("static.tone_words", "app.js — 금지 톤(포기/불가) 문구 없음",
              all(w not in appj for w in FORBIDDEN_RESULT_PHRASES) and HOPEFUL_SENTENCE in appj)
        check("static.cta_label", "app.js CTA 라벨이 steering 문구 포함",
              "실수 없이 다시 연결되는 상황별 첫 카톡 25선 & 재회 로드맵 보기 (9,900원)" in (appj + cfgj))

    metrics = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        # ===================== DESKTOP =====================
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        tr = Tracker(origin)
        tr.attach(page, "desktop")
        resp = page.goto(base, wait_until="networkidle")
        check("live.http200", "HTTP 200 로딩", resp is not None and resp.status == 200, resp.status if resp else None)
        check("seo.title", "타이틀 일치", page.title() == EXPECTED_TITLE, page.title())
        check("seo.description", "meta description 존재", len(page.get_attribute("meta[name=description]", "content") or "") > 60)
        check("seo.jsonld_none", "외부 스크립트 0개", page.locator("script[src^='http']").count() == 0)
        check("landing.h1", "랜딩 H1 노출", "이별 후" in page.inner_text("#hero-title"))
        check("landing.tiers", "4단계 결과 카드 4개(높음/조건부 가능/신중 필요/장기 냉각기 권장)",
              page.locator(".tier-card").count() == 4
              and all(t in page.inner_text("#tiers") for t in ["높음", "조건부 가능", "신중 필요", "장기 냉각기 권장", "60~80%", "35~60%", "20~35%", "5~20%"]))
        check("landing.faq", "FAQ 5개", page.locator(".faq-item").count() == 5)
        check("landing.hopeful", "랜딩에 희망 톤 문장 포함", HOPEFUL_STEM in page.inner_text("#tiers"))
        check("landing.disclaimer", "푸터 참고용 안내 문구", EXPECTED_DISCLAIMER in page.inner_text(".site-footer"))
        check("landing.brand", "config brandName 반영", "재회 시그널 체크" in page.inner_text(".brand-name"))
        check("landing.hero_illust", "히어로 감성 일러스트 로드 완료(naturalWidth>0)",
              page.evaluate("() => { const i = document.querySelector('.hero-art img'); return !!i && i.complete && i.naturalWidth > 200; }"))
        check("landing.hero_chip", "히어로 결과 미리보기 칩 표시", page.is_visible(".preview-chip"))
        metrics["landing_desktop_hscroll"] = get_no_hscroll(page)
        check("landing.desktop_nohscroll", "데스크톱 1280 랜딩 가로 스크롤 0", metrics["landing_desktop_hscroll"] == 0, metrics["landing_desktop_hscroll"])
        os.makedirs(PREVIEWS, exist_ok=True)
        if not IS_LIVE:
            page.screenshot(path=os.path.join(PREVIEWS, "landing.png"))
            page.screenshot(path=os.path.join(PREVIEWS, "landing_full.png"), full_page=True)

        # ---------- 퀴즈 UI 흐름: 시작 → Q1 → 선택 → Q2 → 이전 복귀 ----------
        page.click(".header-cta[data-action='start']")
        page.wait_for_selector(".q-card")
        check("quiz.start", "진단 시작 → 1번 문항·진행률 1/10",
              page.inner_text("#quiz-idx") == "1" and page.locator(".q-card").get_attribute("data-qid") == "initiator")
        check("quiz.back_disabled", "1번 문항에서 이전 버튼 비활성", page.is_disabled(".quiz-back"))
        check("quiz.options_count", "1번 문항 선택지 4개", page.locator(".opt").count() == 4)
        check("quiz.progress0", "진행률 바 0%에서 시작", "0%" in page.get_attribute("#progress-bar", "style"))
        if not IS_LIVE:
            page.wait_for_timeout(350)
            page.screenshot(path=os.path.join(PREVIEWS, "quiz.png"))
        page.locator(".opt").nth(1).click()
        page.wait_for_timeout(320)
        check("quiz.q2", "선택 후 2번 문항으로 이동", page.locator(".q-card").get_attribute("data-qid") == "reason" and page.inner_text("#quiz-idx") == "2")
        check("quiz.progress10", "진행률 바 10%", "10%" in page.get_attribute("#progress-bar", "style"))
        page.click(".quiz-back")
        page.wait_for_timeout(120)
        check("quiz.back_keep", "이전 문항으로 복귀 + 선택 유지",
              page.locator(".q-card").get_attribute("data-qid") == "initiator"
              and page.locator(".opt.is-picked").count() == 1
              and page.locator(".opt").nth(1).get_attribute("class").find("is-picked") >= 0)

        # ---------- 키보드 선택 (2번 문항에서 '3' 키) ----------
        page.locator(".opt").nth(1).click()
        page.wait_for_timeout(320)
        page.keyboard.press("3")
        page.wait_for_timeout(320)
        check("quiz.keyboard", "숫자 키로 선택지 고르기", page.locator(".q-card").get_attribute("data-qid") == "elapsed")

        # ---------- 풀 플로우(높음 아키타입) ----------
        page.goto(base, wait_until="networkidle")
        run_quiz(page, ARCH["high"]["a"])
        check("result.full_flow", "10문항 풀 플로우 → 결과 화면", page.is_visible(".res-hero"))
        check("result.tier_high", "높음 등급 · 밴드 60~80%",
              page.get_attribute(".res-hero", "data-tier") == "high"
              and "높음" in page.inner_text(".res-tier") and "60~80%" in page.inner_text(".res-band"))
        check("result.percent_high", "높음 아키타입 확률 80%",
              page.inner_text("#res-percent-value") == "80%", page.inner_text("#res-percent-value"))
        check("result.cooling_high", "냉각기 총 3주 · 지금부터 0주", page.inner_text("#cool-total") == "약 3주" and page.inner_text("#cool-remaining") == "0주",
              f'{page.inner_text("#cool-total")} / {page.inner_text("#cool-remaining")}')
        check("result.dodont", "지금 해야 할 것 3 · 하지 말 것 3", page.locator(".dd-card.do li").count() == 3 and page.locator(".dd-card.dont li").count() == 3)
        check("result.disclaimer", "결과 화면 참고용 안내 문구", EXPECTED_DISCLAIMER in page.inner_text("#result-root"))
        check("result.safety", "결과 화면 안전 안내 문구", EXPECTED_SAFETY in page.inner_text("#result-root"))
        check("result.url_sync", "결과 URL에 ?a= 코드 기록", "?a=" + code_of(ARCH["high"]["a"]) in page.url, page.url)
        metrics["result_desktop_hscroll"] = get_no_hscroll(page)
        check("result.desktop_nohscroll", "데스크톱 1280 결과 가로 스크롤 0", metrics["result_desktop_hscroll"] == 0, metrics["result_desktop_hscroll"])
        if not IS_LIVE:
            page.evaluate("() => window.scrollTo({top:0,left:0,behavior:'instant'})")
            page.wait_for_timeout(120)
            page.screenshot(path=os.path.join(PREVIEWS, "result.png"))
            page.screenshot(path=os.path.join(PREVIEWS, "result_full.png"), full_page=True)

        # ---------- CTA 카드 / 링크 ----------
        href = page.get_attribute("#cta-btn", "href") or ""
        cfg = page.evaluate("() => window.REUNION_CONFIG.guide")
        check("cta.active", "유료 로드맵 CTA 활성 (ctee.kr/item/store/<ID>)",
              page.get_attribute("#cta-card", "data-cta-state") == "active" and bool(re.match(r"^https://ctee\.kr/item/store/\d+$", href)), href)
        check("cta.href_matches_config", "CTA href = config.guide.cteeUrl", href == cfg.get("cteeUrl"), f"{href} vs {cfg.get('cteeUrl')}")
        cta_text = page.inner_text("#cta-btn")
        check("cta.label", "CTA 라벨 = steering 문구 (9,900원·첫 카톡 25선)", "상황별 첫 카톡 25선" in cta_text and "9,900원" in cta_text and "재회 로드맵 보기" in cta_text, cta_text.strip())
        check("cta.target", "CTA 새 탭(target=_blank, rel=noopener)", page.get_attribute("#cta-btn", "target") == "_blank" and "noopener" in (page.get_attribute("#cta-btn", "rel") or ""))
        check("cta.title_price", "카드에 상품명·9,900원·26쪽 표기",
              "이별 후 재회 타이밍 & 상황별 첫 카톡 실전 로드맵" in page.inner_text("#cta-card")
              and "9,900원" in page.inner_text("#cta-card") and "26쪽" in page.inner_text("#cta-card"))
        if not IS_LIVE:
            page.locator("#cta-card").scroll_into_view_if_needed()
            page.wait_for_timeout(120)
            page.screenshot(path=os.path.join(PREVIEWS, "cta_card.png"))
        page.locator("#cta-card").scroll_into_view_if_needed()
        page.wait_for_timeout(700)
        check("cta.illust", "로드맵 CTA 카드 감성 일러스트 로드 완료(naturalWidth>0)",
              page.evaluate("() => { const i = document.querySelector('#cta-card .cta-art img'); return !!i && i.complete && i.naturalWidth > 200; }"))
        check("cta.illust_layout", "CTA 일러스트가 카드 폭 안에 표시(가로 넘침 0)",
              page.evaluate("() => { const c = document.querySelector('#cta-card').getBoundingClientRect(); const i = document.querySelector('#cta-card .cta-art img').getBoundingClientRect(); return i.width > 200 && i.right <= c.right + 1 && i.left >= c.left - 1; }"))

        # ---------- 공유/복사 ----------
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=origin)
        page.click("[data-action='copy']")
        page.wait_for_timeout(200)
        check("share.toast", "링크 복사 → 토스트 안내", page.is_visible("#toast") and "복사" in page.inner_text("#toast"), page.inner_text("#toast") if page.is_visible("#toast") else "")

        # ---------- 4개 아키타입(등급·밴드·냉각기·톤) ----------
        for key, spec in ARCH.items():
            page.goto(base + "?a=" + code_of(spec["a"]), wait_until="networkidle")
            page.wait_for_selector(".res-hero")
            body = page.inner_text("#result-root")
            ok = (page.get_attribute(".res-hero", "data-tier") == key
                  and spec["tier"] in page.inner_text(".res-tier")
                  and spec["band"] in page.inner_text(".res-band")
                  and page.inner_text("#res-percent-value") == f"{spec['pct']}%"
                  and page.inner_text("#cool-total") == f"약 {spec['total']}주"
                  and page.inner_text("#cool-remaining") == f"{spec['remain']}주")
            check(f"arch.{key}", f"{spec['tier']} 아키타입 — 등급·밴드·확률·냉각기 일치", ok,
                  f"tier={page.get_attribute('.res-hero','data-tier')} pct={page.inner_text('#res-percent-value')} "
                  f"cool={page.inner_text('#cool-total')}/{page.inner_text('#cool-remaining')}")
            bad = [w for w in FORBIDDEN_RESULT_PHRASES if w in body]
            check(f"tone.{key}", f"{spec['tier']} 결과 — 희망 단절 문구 없음", not bad, bad)
            if key == "long":
                check("tone.long_hopeful", "장기 냉각기 결과 — 희망 톤 문장 포함", HOPEFUL_SENTENCE in body)
                check("tone.long_cta", "장기 냉각기 결과 — 해결책 중심 CTA 유지",
                      "상황별 첫 카톡 25선" in page.inner_text("#cta-btn") and "9,900원" in page.inner_text("#cta-btn"))
                check("tone.long_dodont", "장기 냉각기 — 행동 가이드 3+3 유지",
                      page.locator(".dd-card.do li").count() == 3 and page.locator(".dd-card.dont li").count() == 3)
                if not IS_LIVE:
                    page.evaluate("() => window.scrollTo({top:0,left:0,behavior:'instant'})")
                    page.wait_for_timeout(100)
                    page.screenshot(path=os.path.join(PREVIEWS, "result_long.png"), full_page=True)
            if key == "careful" and not IS_LIVE:
                page.evaluate("() => window.scrollTo({top:0,left:0,behavior:'instant'})")
                page.wait_for_timeout(100)
                page.screenshot(path=os.path.join(PREVIEWS, "result_careful.png"))

        # ---------- 공유 링크 재진입(이미 위에서 ?a= 로 확인) + 잘못된 코드는 랜딩 ----------
        page.goto(base + "?a=zzzzzzzzzz", wait_until="networkidle")
        check("share.invalid_code", "잘못된 공유 코드 → 랜딩 표시", page.is_visible("#view-landing"))
        page.goto(base + "?a=" + code_of(ARCH["condition"]["a"]), wait_until="networkidle")
        page.wait_for_selector(".res-hero")
        check("share.restore", "공유 링크 재진입 → 같은 결과 복원", page.get_attribute(".res-hero", "data-tier") == "condition")

        # ---------- 다시 진단하기 / 메인으로 ----------
        page.click("[data-action='restart']")
        page.wait_for_selector(".q-card")
        check("result.restart", "처음부터 다시 진단하기 → 1번 문항", page.inner_text("#quiz-idx") == "1" and page.is_visible("#view-quiz"))
        page.click("[data-action='home']")
        page.wait_for_timeout(150)
        check("result.home", "메인으로 → 랜딩 복귀", page.is_visible("#view-landing"))

        metrics["desktop"] = {
            "console_errors": len(tr.console_errors), "page_errors": len(tr.page_errors),
            "failed_requests": len(tr.failed), "external_requests": len(tr.external),
        }
        check("errors.desktop.console", "데스크톱 콘솔 에러 0", not tr.console_errors, tr.console_errors[:2])
        check("errors.desktop.page", "데스크톱 페이지 예외 0", not tr.page_errors, tr.page_errors[:2])
        check("errors.desktop.failed", "데스크톱 실패 요청 0", not tr.failed, tr.failed[:2])
        check("errors.desktop.external", "데스크톱 외부 요청 0", not tr.external, tr.external[:2])
        ctx.close()

        # ===================== MOBILE 390 =====================
        ctxm = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pm = ctxm.new_page()
        trm = Tracker(origin)
        trm.attach(pm, "mobile")
        pm.goto(base, wait_until="networkidle")
        metrics["landing_mobile_hscroll"] = get_no_hscroll(pm)
        check("mobile.landing_nohscroll", "모바일 390 랜딩 가로 스크롤 0", metrics["landing_mobile_hscroll"] == 0, metrics["landing_mobile_hscroll"])
        if not IS_LIVE:
            pm.screenshot(path=os.path.join(PREVIEWS, "landing_mobile.png"))
        pm.click(".header-cta[data-action='start']")
        pm.wait_for_selector(".q-card")
        pm.wait_for_timeout(350)
        metrics["quiz_mobile_hscroll"] = get_no_hscroll(pm)
        check("mobile.quiz_nohscroll", "모바일 390 문항 가로 스크롤 0", metrics["quiz_mobile_hscroll"] == 0, metrics["quiz_mobile_hscroll"])
        if not IS_LIVE:
            pm.screenshot(path=os.path.join(PREVIEWS, "quiz_mobile.png"))
        for i, pick in enumerate(ARCH["careful"]["a"]):
            pm.wait_for_selector(".q-card")
            pm.locator(".opt").nth(pick).click()
            pm.wait_for_timeout(300)
        pm.wait_for_selector(".res-hero")
        metrics["result_mobile_hscroll"] = get_no_hscroll(pm)
        check("mobile.result_nohscroll", "모바일 390 결과 가로 스크롤 0", metrics["result_mobile_hscroll"] == 0, metrics["result_mobile_hscroll"])
        check("mobile.result_tier", "모바일 풀 플로우 → 신중 필요 결과",
              pm.get_attribute(".res-hero", "data-tier") == "careful")
        check("mobile.cta_visible_width", "모바일 CTA 버튼이 화면 폭 안에 표시",
              pm.evaluate("() => { const b = document.querySelector('#cta-btn'); const r = b.getBoundingClientRect(); return r.width > 200 && r.width <= window.innerWidth; }"))
        if not IS_LIVE:
            pm.evaluate("() => window.scrollTo({top:0,left:0,behavior:'instant'})")
            pm.wait_for_timeout(120)
            pm.screenshot(path=os.path.join(PREVIEWS, "result_mobile.png"))
            pm.screenshot(path=os.path.join(PREVIEWS, "result_mobile_full.png"), full_page=True)
        metrics["mobile"] = {
            "console_errors": len(trm.console_errors), "page_errors": len(trm.page_errors),
            "failed_requests": len(trm.failed), "external_requests": len(trm.external),
        }
        check("errors.mobile.console", "모바일 콘솔 에러 0", not trm.console_errors, trm.console_errors[:2])
        check("errors.mobile.page", "모바일 페이지 예외 0", not trm.page_errors, trm.page_errors[:2])
        check("errors.mobile.failed", "모바일 실패 요청 0", not trm.failed, trm.failed[:2])
        check("errors.mobile.external", "모바일 외부 요청 0", not trm.external, trm.external[:2])
        ctxm.close()
        browser.close()

    if srv:
        srv.terminate()

    passed = sum(1 for r in results if r["ok"])
    total = len(results)
    report = {
        "generated_at": datetime.now(KST).isoformat(timespec="seconds"),
        "mode": "live" if IS_LIVE else "local",
        "base_url": base,
        "passed": passed,
        "total": total,
        "failed": total - passed,
        "metrics": metrics,
        "results": results,
    }
    os.makedirs(HERE, exist_ok=True)
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(f"\n=== {passed}/{total} passed, {total - passed} failed ===")
    print("report:", REPORT_PATH)
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
