"""游戏探索浏览器验收；uv run --with playwright python scripts/check_dashboard_browser.py。"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


def open_discovery(page: Page) -> None:
    """通过主导航返回常驻搜索框和发现列表。"""
    page.locator("#tabAnalysis").click()
    page.wait_for_function("location.hash === '#explore'")
    expect(page.locator("#discoveryGames")).to_be_visible()


def lookup_game(page: Page, value: str, appid: int) -> None:
    """从统一搜索框打开游戏，并等待真实详情完成。"""

    page.locator("#exploreInput").fill(value)
    page.locator("#exploreSearchBtn").click()
    expect(page.locator(".game-story-header")).to_be_visible(timeout=30000)
    expect(page.locator(".game-story-header .explore-eyebrow")).to_contain_text(
        str(appid)
    )


def check_overflow(page: Page) -> None:
    """检查视口内没有整页横向溢出。"""
    assert not page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"), (
        "horizontal overflow"
    )


def check_home(page: Page, url: str) -> None:
    """复用首页本次总览响应，核对采集规模、标签口径和窄屏布局。"""
    page.emulate_media(color_scheme="dark", reduced_motion="no-preference")
    with page.expect_response("**/api/overview") as pending:
        page.goto(url + "/#explore", wait_until="networkidle")
    response = pending.value
    assert response.ok, response.status
    counts = response.json()["counts"]
    welcome = page.get_by_role("dialog", name="鲍鹏老师，您好！")
    expect(welcome).to_be_visible()
    expect(welcome).to_contain_text("欢迎您查看我们小组的课程作业成果。")
    enter = welcome.get_by_role("button", name="进入成就星图")
    expect(enter).to_be_focused()
    expect(enter).to_be_in_viewport(ratio=1)
    enter.click()
    expect(welcome).to_be_hidden()
    launch = page.get_by_role("button", name="进入驾驶舱")
    expect(launch).to_be_in_viewport(ratio=1)
    expect(page.locator("#arcadeBtn")).to_contain_text("星舰突击")
    mute = page.get_by_role("button", name="全局静音")
    expect(mute).to_be_in_viewport(ratio=1)
    expect(mute).to_have_attribute("aria-pressed", "false")
    mute.click()
    expect(mute).to_have_attribute("aria-pressed", "true")
    toggle = page.get_by_role("switch", name="夜间模式")
    root = page.locator("html")
    expect(root).to_have_attribute("data-theme", "light")
    expect(toggle).to_have_attribute("aria-checked", "false")
    toggle.click(position={"x": 12, "y": 15})
    expect(root).to_have_attribute("data-theme", "dark")
    assert toggle.evaluate("""el => {
        const style = document.documentElement.style;
        const x = parseFloat(style.getPropertyValue('--ox'));
        const y = parseFloat(style.getPropertyValue('--oy'));
        const far = Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y));
        const box = el.getBoundingClientRect();
        return Math.abs(x-box.left-12)<4 && Math.abs(y-box.top-15)<4 &&
               parseFloat(style.getPropertyValue('--radius')) >= far;
    }""")
    expect(page.locator(".theme-halo")).to_have_count(0)
    check_overflow(page)
    page.reload(wait_until="networkidle")
    expect(page.locator("#welcome")).to_be_hidden()
    expect(mute).to_have_attribute("aria-pressed", "true")
    assert not page.evaluate("""performance.getEntriesByType('resource')
        .some(r => r.name.endsWith('.mp3'))""")
    with page.expect_response("**/assets/console-*.mp3") as sound:
        mute.press("Space")
    assert sound.value.ok and sound.value.headers["content-type"].startswith(
        "audio/mpeg"
    )
    expect(mute).to_have_attribute("aria-pressed", "false")
    expect(root).to_have_attribute("data-theme", "dark")
    expect(toggle).to_have_attribute("aria-checked", "true")
    page.emulate_media(reduced_motion="reduce")
    toggle.press("Space")
    expect(root).to_have_attribute("data-theme", "light")
    assert not page.locator(".theme-halo").count()
    page.emulate_media(reduced_motion="no-preference")
    expect(launch).to_be_in_viewport(ratio=1)

    def check_numbers(section: str, *fields: str) -> None:
        for field in fields:
            node = page.locator(f'{section} [data-count="{field}"]')
            expect(node).to_be_visible()
            expect(node).to_have_text(f"{counts[field]:,}")

    check_numbers(".stats", "games", "achievements", "game_tags")
    check_numbers(
        ".collection dl",
        "fetch_tasks",
        "ingest_log",
        "store_search_games",
        "steam_appdetails",
        "steamspy_games",
        "rawg_games",
    )
    expect(page.locator("#captureTime")).to_contain_text("单位为条")
    details = page.locator(".collection details")
    summary = details.locator("summary")
    expect(summary).to_have_text("统计口径与标签明细")
    queue = details.locator('a[href="#queue"]')
    expect(queue).to_be_hidden()
    check_overflow(page)
    summary.click()
    expect(queue).to_be_visible()
    expect(details).to_contain_text("同一游戏可出现在多个来源中")
    expect(details).to_contain_text("SteamSpy")
    check_numbers(".collection details", "tag_relations", "distinct_tags")
    check_overflow(page)
    viewport = page.viewport_size
    if viewport and viewport["width"] <= 390:
        page.set_viewport_size({"width": 568, "height": 320})
        page.evaluate("window.scrollTo(0, 0)")
        expect(launch).to_be_in_viewport(ratio=1)
        for width in (viewport["width"], 320):
            page.set_viewport_size({**viewport, "width": width})
            check_overflow(page)
            # 页面可能使用 overflow-x: clip，单看根节点宽度会漏掉被裁切的数字。
            clipped = page.locator(
                ".stats a, .collection, .collection dl div"
            ).evaluate_all(
                """nodes => nodes.filter(node => {
                  const box = node.getBoundingClientRect();
                  return box.left < -1 || box.right > innerWidth + 1 ||
                         node.scrollWidth > node.clientWidth + 1;
                }).map(node => node.innerText)"""
            )
            assert not clipped, (width, clipped)
        page.set_viewport_size(viewport)
    summary.click()
    expect(queue).to_be_hidden()
    page.evaluate("window.scrollTo(0,0)")


def main() -> None:
    """验收真实搜索、随机、发现、详情、旧链接与错误状态。"""
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8601")
    parser.add_argument("--output", default="/tmp/achievement-dashboard-screenshots")
    args = parser.parse_args()
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    results: list[dict[str, object]] = []
    with sync_playwright() as tool:
        browser = tool.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context()
        response = context.request.get(args.url + "/api/explore?mode=popular")
        assert response.ok, response.text()
        popular = response.json()["games"]
        assert popular and all(g["reviews"] > 0 for g in popular)
        for _ in range(5):
            random = context.request.get(args.url + "/api/explore?mode=random")
            assert random.ok and len(random.json()["games"]) == 1
        assert context.request.post(args.url + "/api/game/crawl").status == 404
        # 首次进入时减少动态效果应直接显示白金奖杯，欢迎弹窗仍使用星形奖杯。
        preview = context.new_page()
        preview.emulate_media(reduced_motion="reduce")
        preview.goto(args.url + "/#overview", wait_until="domcontentloaded")
        poster = preview.locator("#orbit .poster")
        expect(poster).to_be_visible()
        preview.wait_for_function(
            "document.querySelector('#orbit .poster').naturalWidth > 0"
        )
        assert "/assets/platinum-" in poster.get_attribute("src")
        assert "/assets/trophy-" in preview.locator("#welcome img").get_attribute("src")
        expect(preview.locator("#welcome")).to_be_hidden()
        preview.close()
        for label, width, height in (("desktop", 1440, 1000), ("mobile", 390, 844)):
            page = context.new_page()
            page.set_viewport_size({"width": width, "height": height})
            # 验证总览与探索在词云 CDN 不可达时仍正常工作。
            page.route("https://cdn.jsdelivr.net/**", lambda route: route.abort())
            page.on("pageerror", lambda error: errors.append(str(error)))
            check_home(page, args.url)
            expect(page.locator("#discoveryGames .explore-game").first).to_be_visible(
                timeout=30000
            )
            assert page.locator("#tabGame").count() == 0
            assert "前500" not in page.locator("#viewAnalysis").inner_text()
            assert (
                page.locator("#discoveryGames .game-card-cover").count()
                == page.locator("#discoveryGames .explore-game").count()
            )
            page.wait_for_function(
                "document.querySelector('#discoveryGames .game-cover img')?.naturalWidth > 0"
            )
            check_overflow(page)
            page.screenshot(path=str(output / f"{label}-explore.png"), full_page=True)

            grid = page.locator("#discoveryGames")
            page.locator("#exploreTabDiscover").evaluate("e => e.scrollIntoView()")
            grid.evaluate("el => window.originalCards = Array.from(el.children)")
            page.locator("#discoveryMetric").select_option("ach_count")
            assert grid.evaluate("""el => {
                const counts = Array.from(el.querySelectorAll('.game-card-numbers > :last-child strong'),
                    e => Number(e.textContent.replaceAll(',', '')));
                return originalCards.every(node => node.parentNode === el)
                    && counts.length === originalCards.length
                    && counts.every((value,i) => !i || value <= counts[i-1]);
            }""")
            expect(grid).to_have_attribute("data-metric", "ach_count")
            expect(
                grid.locator(".game-card-numbers > :last-child").first
            ).to_be_visible()
            check_overflow(page)
            for mode in ("free", "achievements", "popular"):
                page.locator(f'[data-discovery="{mode}"]').click()
                expect(grid).to_have_attribute("aria-busy", "false", timeout=30000)
                expect(grid).to_have_attribute(
                    "data-metric", "ach_count" if mode == "achievements" else "reviews"
                )
                expect(
                    page.locator("#discoveryGames .explore-game").first
                ).to_be_visible(timeout=30000)

            page.locator("#exploreInput").fill("Hollow Knight")
            page.locator("#exploreSearchBtn").click()
            expect(
                page.locator('#searchResults .game-card-cover[data-game="367520"]')
            ).to_be_visible(timeout=30000)
            # 记录浏览器实际收到的入场顺序，避免依赖截图时机。
            page.evaluate("""() => {
                const animate = Element.prototype.animate;
                window.arrivals = [];
                window.details = [];
                window.coverReturns = [];
                const start = document.startViewTransition.bind(document);
                document.startViewTransition = update => {
                    const transition = start(update);
                    transition.ready.then(() => {
                        const target = document.querySelector('.returning-game [data-moving-cover]');
                        if (target && document.getAnimations().some(a =>
                            a.effect.pseudoElement === '::view-transition-group(game-art)')) {
                            coverReturns.push(target.dataset.game);
                        }
                    }, () => {});
                    return transition;
                };
                Element.prototype.animate = function(frames, opts) {
                    if (opts?.id === 'assemble') arrivals.push(opts.delay);
                    if (opts?.id === 'detail') details.push(opts.delay);
                    if (opts?.id === 'return-cover') coverReturns.push(document.activeElement.dataset.game);
                    return animate.call(this, frames, opts);
                };
            }""")
            cover = page.locator('#searchResults .game-card-cover[data-game="367520"]')
            cover.scroll_into_view_if_needed()
            list_position = page.evaluate("scrollY")
            cover.click()
            expect(page.locator(".game-story-header")).to_be_visible(timeout=30000)
            expect(page.locator(".game-story-header .explore-eyebrow")).to_contain_text(
                "367520"
            )
            delays = page.evaluate("details")
            assert len(delays) >= 4 and sorted(set(delays)) == delays
            page.wait_for_function("""() => !document.documentElement.classList.contains('opening-game')
                && !document.getAnimations().some(a => a.id === 'detail')""")
            expect(page.locator(".tag-votes")).to_be_visible()
            expect(page.locator(".game-story-cover")).to_have_attribute(
                "href", "https://store.steampowered.com/app/367520/"
            )
            page.wait_for_function(
                "document.querySelector('.game-story-cover img')?.naturalWidth > 0"
            )
            check_overflow(page)
            page.screenshot(
                path=str(output / f"{label}-game-cover.png"), full_page=True
            )
            # 断图仅显示游戏名占位，封面位置不塌陷，其他数据保持可读。
            page.route(
                "https://cdn.akamai.steamstatic.com/**", lambda route: route.abort()
            )
            story_cover = page.locator(".game-story-cover")
            original_src = story_cover.locator("img").get_attribute("src")
            original_height = story_cover.bounding_box()["height"]
            story_cover.locator("img").evaluate(
                "img => { img.src += '?unavailable=1'; }"
            )
            expect(story_cover).to_have_class(
                "game-cover game-story-cover cover-missing"
            )
            expect(story_cover.locator("span")).to_be_visible()
            assert abs(story_cover.bounding_box()["height"] - original_height) < 1
            check_overflow(page)
            page.unroute("https://cdn.akamai.steamstatic.com/**")
            story_cover.locator("img").evaluate(
                "(img, src) => { img.hidden = false; img.src = src; img.closest('.game-cover').classList.remove('cover-missing'); }",
                original_src,
            )
            assert not page.locator("#achCard").evaluate("node => node.open")
            page.locator("#achCard summary").click()
            expect(page.locator("#achBody tr").first).to_be_visible()
            assert page.locator("#achBody .api").count() == 0
            assert page.locator("#achBody tr").count() <= 50
            page.locator("#achNext").click()
            expect(page.locator("#achievementPageNote")).to_contain_text("第 2 / 2 页")
            first_name = page.locator("#achBody .disp").first.inner_text()
            page.locator("#achievementSearch").fill(first_name)
            expect(page.locator("#achievementPageNote")).to_contain_text("第 1 / 1 页")
            assert all(
                first_name.lower() in name.lower()
                for name in page.locator("#achBody .disp").all_inner_texts()
            )
            page.locator("#achievementSearch").fill("")
            assert not page.locator("#resultCard").evaluate("node => node.open")
            page.locator("#resultCard summary").click()
            expect(page.locator("#gmeta")).to_contain_text("最近抓取")
            check_overflow(page)
            page.screenshot(path=str(output / f"{label}-game.png"), full_page=True)

            if label == "mobile":
                page.go_back(wait_until="commit")
            else:
                page.locator(".return-games").click()
            expect(cover).to_be_focused()
            page.wait_for_function("""() => coverReturns.length && !document.querySelector('[data-moving-cover]')
                && !document.getAnimations().some(a => a.id === 'return-cover')""")
            assert page.evaluate("coverReturns") == ["367520"]
            assert abs(page.evaluate("scrollY") - list_position) <= 1
            expect(cover).to_be_in_viewport()
            if label == "desktop":
                lookup_game(page, "664290", 664290)
                page.locator("#achCard summary").click()
                assert page.locator("#achBody tr").count() == 50
                expect(page.locator("#achievementPageNote")).to_contain_text("220 页")

            lookup_game(page, "367520", 367520)
            open_discovery(page)
            with page.expect_response("**/api/explore?mode=random"):
                page.locator("#randomGame").click()
            page.wait_for_function("!document.getElementById('randomGame').disabled")
            expect(page.locator(".game-story-header")).to_be_visible(timeout=30000)
            assert page.url.split("#")[-1].startswith("explore/game/")
            for tab, view in (
                ("tabQueue", "viewQueue"),
                ("tabCloud", "viewCloud"),
                ("tabAnalysis", "viewAnalysis"),
            ):
                page.evaluate("arrivals.length = 0")
                page.locator("#" + tab).click()
                expect(page.locator("#" + view)).to_be_visible()
                delays = page.evaluate("arrivals")
                assert len(delays) >= 2 and sorted(set(delays)) == delays
                check_overflow(page)
                if tab == "tabCloud":
                    expect(page.locator("#tabCloud")).to_have_text("数据全景")
                    expect(page.locator(".overview-section")).to_have_count(
                        5, timeout=30000
                    )
                    assert page.locator("#cloudCanvas").count() == 0
                    assert page.locator("#tagCanvas").count() == 1
                    assert (
                        "玩家都在做哪类游戏"
                        not in page.locator("#viewCloud").inner_text()
                    )
                    check_overflow(page)
                    page.evaluate("window.scrollTo(0,0)")
                    page.screenshot(
                        path=str(output / f"{label}-overview.png"), full_page=True
                    )
            page.goto(args.url + "/#cloud", wait_until="domcontentloaded")
            page.wait_for_function("location.hash === '#overview'")
            expect(page.locator(".overview-section")).to_have_count(5, timeout=30000)
            page.goto(args.url + "/#analysis/states", wait_until="networkidle")
            page.wait_for_function("location.hash === '#explore'")
            assert page.locator("#gameStory").is_hidden()
            page.goto(args.url + "/#game", wait_until="networkidle")
            page.wait_for_function("location.hash === '#explore'")
            results.append(
                {
                    "viewport": label,
                    "search": True,
                    "overview": True,
                    "collection": True,
                    "overflow": False,
                }
            )
            page.close()

        page = context.new_page()
        page.route("https://cdn.jsdelivr.net/**", lambda route: route.abort())
        page.on("pageerror", lambda error: errors.append(str(error)))
        check_home(page, args.url)
        page.route(
            "**/api/game?appid=999999999",
            lambda route: route.fulfill(
                status=404,
                content_type="application/json",
                body='{"error":"not found"}',
            ),
        )
        page.route(
            "**/api/explore?appid=999999999",
            lambda route: route.fulfill(
                status=404,
                content_type="application/json",
                body='{"error":"not found"}',
            ),
        )

        page.locator("#exploreInput").fill("999999999")
        page.locator("#exploreSearchBtn").click()
        expect(page.locator("#gameStory")).to_contain_text("尚未收录", timeout=30000)
        assert (
            page.locator("#achCard").is_hidden()
            and page.locator("#infoCard").is_hidden()
        )
        lookup_game(page, "367520", 367520)
        page.route(
            "**/api/explore?mode=free",
            lambda route: route.fulfill(
                status=503,
                content_type="application/json",
                body='{"error":"unavailable"}',
            ),
        )
        open_discovery(page)
        page.locator('[data-discovery="free"]').click()
        expect(page.locator('[data-retry="discovery"]')).to_be_visible()
        page.unroute("**/api/explore?mode=free")
        page.locator('[data-retry="discovery"]').click()
        expect(page.locator("#discoveryGames .explore-game").first).to_be_visible(
            timeout=30000
        )
        # 映射待核对时，不把内部名或可能错配的展示名用于正式展示。
        base = context.request.get(args.url + "/api/game?appid=367520").json()
        extra = context.request.get(args.url + "/api/explore?appid=367520").json()
        extra["mapping_unresolved"] = True
        extra["shared"] = []
        page.route(
            "**/api/game?appid=367520",
            lambda route: route.fulfill(
                content_type="application/json", body=json.dumps(base)
            ),
        )
        page.route(
            "**/api/explore?appid=367520",
            lambda route: route.fulfill(
                content_type="application/json", body=json.dumps(extra)
            ),
        )
        # 新会话避免复用本页上一次查询的映射状态。
        page.goto(args.url + "/#explore/game/367520")
        page.reload(wait_until="networkidle")
        expect(page.locator("#gameStory")).to_contain_text("成就名称映射待核对")
        assert page.locator(".achievement-tile").count() == 0
        page.locator("#achCard summary").click()
        expect(page.locator("#achBody .disp").first).to_have_text("名称待核对")
        page.unroute("**/api/explore?appid=367520")
        page.route(
            "**/api/explore?appid=367520",
            lambda route: route.fulfill(
                status=503,
                content_type="application/json",
                body='{"error":"unavailable"}',
            ),
        )
        page.reload(wait_until="networkidle")
        expect(page.locator(".game-story-header")).to_be_visible()
        expect(page.locator("#gameStory")).to_contain_text("部分附加信息读取失败")
        assert page.locator(".achievement-tile").count() == 0
        # 总览失败可以重试；词云失败不影响统计内容。
        page.route(
            "**/api/overview",
            lambda route: route.fulfill(
                status=503,
                content_type="application/json",
                body='{"error":"unavailable"}',
            ),
        )
        # 首页已预取总览。先离开当前文档，避免切换哈希时命中前端五分钟缓存。
        page.goto("about:blank")
        page.goto(args.url + "/#overview", wait_until="domcontentloaded")
        expect(page.locator("#overviewRetry")).to_be_visible()
        page.unroute("**/api/overview")
        page.locator("#overviewRetry").click()
        expect(page.locator(".overview-section")).to_have_count(5, timeout=30000)
        page.close()
        assert not errors, errors
        browser.close()
    print(
        json.dumps(
            {
                "checks": results,
                "screenshots": str(output),
                "page_errors": errors,
                "write_api": 404,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
