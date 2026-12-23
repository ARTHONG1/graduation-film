# 졸업 필름

**열기: https://arthong1.github.io/graduation-film/**

사진과 글을 넣으면 필름 카메라 느낌의 졸업 영상이 됩니다. 첫 화면에서 가로와 세로 중 하나를 고릅니다.

| | 화면 | 길이 | 저장 |
|---|---|---|---|
| [가로](https://arthong1.github.io/graduation-film/wide/) | 1920×1080, 교실 화면과 TV | 1분 7초 | MP4, PPT, HTML |
| [세로](https://arthong1.github.io/graduation-film/tall/) | 1080×1920, 휴대폰과 쇼츠 | 55초 | MP4, HTML |

- 장면, 예시 사진, 글자, 소리를 모두 코드로 만듭니다. 사진·글꼴·소리 파일이 들어 있지 않습니다.
- 사진은 여러 장을 고르거나 폴더째 넣을 수 있습니다. 폴더는 하위 폴더까지 찾아 이름순으로 넣고, 모두 60장까지 들어갑니다.
- 사진과 음악은 브라우저 안에서만 처리합니다. 서버로 보내지 않습니다.
- PC의 최신 크롬을 권합니다.

## 고치기

```
npm install
npm run build
```

`src/`를 고치고 빌드하면 아래 파일이 새로 만들어집니다.

- `index.html`: 가로·세로를 고르는 첫 화면
- `wide/index.html`과 `졸업필름.html`: 가로판(같은 파일)
- `tall/index.html`과 `졸업필름_세로.html`: 세로판(같은 파일)
- `licenses.txt`

두 판은 소스를 함께 쓰고, 빌드할 때 `TALL` 값으로 갈라집니다. 장면은 가로가 `src/scenes.js`, 세로가 `src/scenes-tall.js`입니다. 검사 도구는 기본으로 가로판을 보고, `FILE=졸업필름_세로.html`을 붙이면 세로판을 봅니다.

사용한 라이브러리의 라이선스는 [licenses.txt](licenses.txt)에 있습니다.
