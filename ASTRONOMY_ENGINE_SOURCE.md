# 月・惑星表示の天体暦計算

Orbit Roomでは、JavaScript版の**Astronomy Engine**を用いて、月および太陽系主要惑星の見かけ位置をブラウザ内で計算する。公式資料では、このライブラリは太陽・月・惑星の位置を扱い、地上観測者に対する地平座標、赤道座標、黄道座標などの座標変換に対応すると説明されている。[1]

公開リポジトリはMIT Licenseであり、JavaScriptのブラウザ向け実装と型定義を提供している。[1] [2] Orbit Roomでは、観測者の緯度・経度・日時から、月・水星・金星・火星・木星・土星・天王星・海王星の位置を計算し、恒星と同じ天球上へ配置する。

この表示は鑑賞用の天球として十分な精度を意図する。ライブラリの公式説明は、主要な天体位置の計算精度をNOVASに対しておおむね±1角分と案内している。[1]

## 参照

[1]: https://github.com/cosinekitty/astronomy "Astronomy Engine — GitHub"
[2]: https://github.com/cosinekitty/astronomy/blob/master/source/js/astronomy.ts "Astronomy Engine JavaScript source and MIT License"
