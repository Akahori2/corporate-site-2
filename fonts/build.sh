#!/bin/sh
# サイトの文章を変えたら実行し、使う文字だけのフォントを作り直す。
# 足りない文字があっても、端末の標準フォントで表示される。
# 必要なもの: pip install fonttools brotli
set -e
cd "$(dirname "$0")"
source_url=https://raw.githubusercontent.com/google/fonts/main/ofl/zenkakugothicnew
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for weight in Medium Black; do
  curl -sfL -o "$tmp/$weight.ttf" "$source_url/ZenKakuGothicNew-$weight.ttf"
  # 英数字、記号、かな、カナは全部入れ、漢字は使っているものだけ入れる
  cat ../*.html | pyftsubset "$tmp/$weight.ttf" \
    --text-file=/dev/stdin \
    --unicodes=U+0020-007E,U+00A9,U+2013-2026,U+3000-3011,U+3041-3096,U+30A1-30FC,U+FF01-FF5E \
    --layout-features=palt,kern \
    --flavor=woff2 \
    --output-file="zen-kaku-gothic-new-$(echo $weight | tr 'A-Z' 'a-z').woff2"
done
