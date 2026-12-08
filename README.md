# 밤지기 (Bamjigi)

늙은 누렁이 보리가 잠든 아이의 악몽과 밤새 싸우는 88초 애니 단편입니다.
이미지·영상·음악 생성 모델도, 외부 그림이나 음원 파일도 쓰지 않았습니다. 화면은 three.js로, 음악과 효과음은 numpy로 만들었습니다.

An 88-second animated short rendered entirely from code (three.js for picture, numpy for sound). No image, video or music generation models.

**[▶ 영상 받기 (1920×1080, 약 134MB)](https://github.com/hojeongna/bamjigi/releases/download/film/bamjigi.mp4)**

> 번쩍임 주의: 18.3초, 37.3·38.4·39.5초, 44.7초, 55.9~56.5초에 화면이 강하게 깜빡입니다.

![장면 모음](media/thumbnails.jpg)

## 직접 만들어 보기

**[PROMPT.md](PROMPT.md)** 한 장을 통째로 복사해(파일 화면의 복사 버튼) Claude Code 같은 코딩 에이전트에 붙여 넣으면 됩니다.

## 어떻게 만들었나

sonnet nex (5.6)

## 직접 렌더하기

macOS(Apple GPU), Python 3(numpy, scipy, Pillow, Playwright), ffmpeg가 필요합니다.
글자는 Mac의 Nanum Myeongjo, Nanum Pen Script, Apple SD Gothic Neo 글꼴로 그립니다.
확인한 환경은 Apple M4, Python 3.14.5, ffmpeg 8.0.1, Playwright 1.58.0입니다.

```bash
pip install numpy scipy pillow playwright
python3 -m playwright install chromium

python3 tools/render.py                                       # 전체 렌더 + 소리 합성 (M4에서 약 7분)
python3 tools/snap.py .tmp/s --sheet look.jpg 18.4 44.7 56.0  # 원하는 초의 스틸만
```

## 폴더

- `film/` 장면 코드(`src/`), 타임라인, three.js
- `tools/` 렌더, 소리 합성, 검사 스크립트

## 라이선스

[MIT](LICENSE)입니다.
렌더 패스 일부는 [sunshower](https://github.com/0xCodez/sunshower)(MIT)에서 가져와 고쳤고, [three.js](https://threejs.org)(MIT)를 씁니다. 자세한 내용은 [CREDITS.md](CREDITS.md)에 있습니다.
