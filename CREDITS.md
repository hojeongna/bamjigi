# CREDITS — 「밤지기」

이야기, 캐릭터(보리, 아이, 먹물 뱀), 모델, 그림, 음악, 효과음은 이 작품을 위해 코드로 새로 만들었습니다.
이미지·영상·음악 생성 모델과 외부 이미지·음원 파일은 쓰지 않았습니다.

## 1. sunshower (MIT)

- 출처: https://github.com/0xCodez/sunshower (commit 01e1eed)
- 저작권: Copyright (c) 2026 Beyond Dev
- 가져와 고쳐 쓴 부분
  - `film/src/engine.js`: 렌더 패스 구조와 렌더 타깃 구성, 이방성 쿠와하라 칠 패스, 잉크 선 패스, 기본 색보정 순서(노출 숄더, 감마, 채도, 리프트/게인, 비네트, 그레인)
  - `film/src/common.js`: hash12 / vnoise 계열 노이즈 함수
- 쓰지 않은 부분: 로봇 디자인(원 라이선스의 대상 밖), 새를 비롯한 캐릭터, 이야기, 장면, 영상, 음악

원문 `LICENSE` 전체:

```
MIT License

Copyright (c) 2026 Beyond Dev

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---
This license covers the source code. The robot is a fan tribute to the AV-98
Ingram from Patlabor (© HEADGEAR / Sunrise); that design and its markings are
not covered by this license. three.js in vendor/ is MIT, see vendor/THREE-LICENSE.
```

## 2. three.js r170 (MIT)

- `film/vendor/` 의 three.module.js, RoundedBoxGeometry.js

```
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## 3. 글꼴

영상 속 글자는 렌더하는 Mac에 설치된 글꼴(Nanum Myeongjo, Nanum Pen Script, Apple SD Gothic Neo 등)로 그렸습니다.
글꼴 파일은 이 폴더에 담지 않았습니다. 제목 「밤지기」는 글꼴이 아니라 획 좌표를 직접 정의해 그렸습니다.
