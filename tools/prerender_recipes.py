#!/usr/bin/env python3
"""assets/data.js의 레시피를 index.html 안에 정적 HTML로 미리 렌더링한다.

검색엔진·AI 크롤러가 자바스크립트를 실행하지 않아도 레시피 제목·설명·프롬프트
본문을 읽을 수 있게 하는 것이 목적이다. 브라우저에서는 app.js가 같은 카드에
이벤트(복사·펼치기·필터·검색)를 붙이므로 화면 동작은 그대로 유지된다.

사용:
    python3 tools/prerender_recipes.py          # index.html 갱신
    python3 tools/prerender_recipes.py --check   # 갱신이 필요한지만 확인(CI용)

data.js를 고친 뒤 반드시 다시 실행한다.
"""
from __future__ import annotations

import argparse
import html
import json
import pathlib
import re
import sys

import quickjs

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_JS = ROOT / "assets" / "data.js"
INDEX = ROOT / "index.html"

START = "<!-- prerender:recipes:start -->"
END = "<!-- prerender:recipes:end -->"

CAT_LABEL = {
    "blog": "블로그·콘텐츠",
    "life": "생활·행정",
    "money": "쇼핑·재테크",
    "auto": "자동화·루틴",
}


def load_data() -> dict:
    """data.js를 QuickJS로 실행해 window.PICKLE_* 값을 꺼낸다(JS 원본 그대로 사용)."""
    ctx = quickjs.Context()
    ctx.eval("var window = {};")
    ctx.eval(DATA_JS.read_text(encoding="utf-8"))
    recipes = json.loads(ctx.eval("JSON.stringify(window.PICKLE_RECIPES)"))
    cats = json.loads(ctx.eval("JSON.stringify(window.PICKLE_CATEGORIES)"))
    return {"recipes": recipes, "categories": cats}


def e(s) -> str:
    """HTML 텍스트/속성 공통 이스케이프 (app.js의 esc와 같은 규칙)."""
    return (str(s)
            .replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;").replace("'", "&#39;"))


def attr(s) -> str:
    """속성값용: 줄바꿈을 문자 참조로 바꿔 한 줄 속성으로 만든다."""
    return e(s).replace("\r\n", "\n").replace("\n", "&#10;").replace("\r", "&#10;")


def card_html(r: dict, indent: str = "      ") -> str:
    cat = r.get("cat", "")
    tags = "".join(f"<span>{e(t)}</span>" for t in r.get("tags") or [])
    out = [
        f'{indent}<article class="card" id="recipe-{e(r.get("id", ""))}">',
        f'{indent}  <div class="card-top">',
        f'{indent}    <span class="tag cat-{e(cat)}">{e(CAT_LABEL.get(cat, "레시피"))}</span>',
    ]
    if r.get("best"):
        out.append(f'{indent}    <span class="tag badge-best">추천</span>')
    out += [
        f'{indent}    <span class="meta">{e(r.get("difficulty", ""))} · 약 {e(r.get("minutes", ""))}분</span>',
        f'{indent}  </div>',
        f'{indent}  <h3>{e(r.get("title", ""))}</h3>',
        f'{indent}  <p class="summary">{e(r.get("summary", ""))}</p>',
        f'{indent}  <div class="prompt">{e(r.get("prompt", ""))}</div>',
        f'{indent}  <div class="tags">{tags}</div>',
        f'{indent}  <div class="card-foot">',
        f'{indent}    <button type="button" class="expand-btn" aria-expanded="false">프롬프트 전체 보기</button>',
        f'{indent}    <button type="button" class="btn btn-primary btn-sm copy-btn" data-copy="{attr(r.get("prompt", ""))}">프롬프트 복사</button>',
        f'{indent}  </div>',
        f'{indent}</article>',
    ]
    return "\n".join(out)


def build_block(data: dict) -> str:
    cards = "\n".join(card_html(r) for r in data["recipes"])
    return f"{START}\n{cards}\n      {END}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="index.html이 최신인지만 확인")
    args = ap.parse_args()

    data = load_data()
    block = build_block(data)
    src = INDEX.read_text(encoding="utf-8")

    if START in src and END in src:
        new = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _m: block, src, flags=re.S)
    else:
        # 마커가 없으면 빈 grid 안에 마커와 함께 넣는다.
        m = re.search(r'(<div class="grid" id="recipe-grid")([^>]*)>\s*</div>', src)
        if not m:
            print("index.html에서 #recipe-grid를 찾지 못했습니다.", file=sys.stderr)
            return 1
        opening = f'{m.group(1)}{m.group(2)} data-prerendered="true">'
        new = src[:m.start()] + opening + "\n      " + block + "\n    </div>" + src[m.end():]
        # 카드 수 표시도 실제 값으로
        new = re.sub(r'(<span class="count-pill" id="recipe-count">)[^<]*(</span>)',
                     lambda mm: mm.group(1) + f'{len(data["recipes"])}개 레시피' + mm.group(2), new)

    if args.check:
        if new != src:
            print("index.html의 정적 레시피가 data.js와 다릅니다. tools/prerender_recipes.py를 실행하세요.", file=sys.stderr)
            return 1
        print("정적 레시피 최신 상태")
        return 0

    if new != src:
        INDEX.write_text(new, encoding="utf-8")
        print(f"index.html 갱신: 레시피 {len(data['recipes'])}개 정적 렌더")
    else:
        print("변경 없음")
    return 0


if __name__ == "__main__":
    sys.exit(main())
