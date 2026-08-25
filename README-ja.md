# Accessibility Lens

[English](README.md)

## システム概要

Accessibility Lens は、デスクトップ上の指定した矩形範囲へ、色覚特性や弱視を想定した視覚条件をリアルタイムに重ねて確認するアクセシビリティ検証用ユーティリティです。Webサイト、デスクトップアプリ、デザイン、文書、プレゼンテーションなど、画面に表示できる内容を対象アプリ自体へ変更を加えず確認できます。開発者だけでなく、デザイナー、アクセシビリティ担当者、品質管理担当者も利用対象です。

シミュレーション範囲は1つです。左上の移動、右上の設定、左右下端のサイズ変更だけが本アプリの操作に使われ、
その他の範囲では背後のアプリをそのまま操作できます。設定画面はシミュレーション範囲の右側に並び、開閉時も
対象範囲へ重なりません。

色覚、弱視、視野はそれぞれ独立して選択でき、必要に応じて組み合わせられます。「なし」を選んだカテゴリには変換を適用しません。色覚は定義済み条件から選択し、異常3色覚だけ強度を調整できます。弱視と視野には共有しやすい名前付き設定があり、数値を変更すると現在値を引き継いだカスタム設定になります。各選択肢には、対象集団を明示した割合や関連疾患の割合など、影響規模を判断するための参考情報を表示します。

本アプリはアクセシビリティ確認用です。医療診断、視力検査、または個人の見え方の完全な再現を目的としません。

## 主な機能

- 1型・2型・3型の2色覚と異常3色覚、全色盲・1色覚等の色覚シミュレーション
- 軽度・中等度・重度の視力低下、コントラスト低下、グレア、白内障、緑内障、加齢黄斑変性、網膜色素変性を想定した弱視設定
- 視野狭窄、周辺視野低下、中心視野低下、暗点の視野設定
- 色覚・弱視・視野の組み合わせ
- 色覚の定義済み条件と、弱視・視野の名前付き設定／カスタム調整
- 各選択肢内の発生規模参考値
- 日本語、英語、システム既定言語の切り替えと保存
- 背後のアプリを操作できるマウス透過
- 複数モニター間の移動、サイズ変更、最大化・復元、最小化

## 対応OS

- Windows 11 x64
- macOS 12.3以降
  - Intel x86_64
  - Apple Silicon arm64
  - アプリと同じarchitectureのnative engineを生成

Linuxは将来対応です。テンプレートに存在したLinux packaging/release設定は将来のため保持していますが、Linux native engineは未実装であり、現時点の対応OSには含みません。

## 開発環境

### 名称と保存先

- 表示名: `Accessibility Lens`
- 設定ディレクトリ、実行ファイル、native名: `accessibility_lens`
- package/repository等のハイフン形式: `accessibility-lens`
- 設定保存先: `~/.accessibility_lens/settings.json`
- 配布ファイル: `accessibility_lens-<version>-<os>-<arch>.<ext>`

### 共通要件

- Node.js 22以上
- Yarn 4
- Go（Go Modules）
- Git

```bash
git clone <repository-url>
cd accessibility_lens
yarn install
yarn dev
```

開発モードではmainのTypeScript watch、Vite renderer、Electronが起動します。

開発時のDevTools:

- DevToolsはデタッチ表示で自動的に開きます
- `F12`または`Ctrl+Shift+I`（macOSは`Cmd+Option+I`）でトグル可能

### 品質確認

通常の変更後は次を実行します。フルpackagingはrelease時に行います。

```bash
yarn lint
yarn eslint src --max-warnings=0
yarn test
yarn native:test
```

`yarn format` は `src/**/*.{ts,tsx,js,css,json}` をPrettierで整形します。

### native build

native buildはElectron buildから独立しています。C/C++、Objective-C、`cgo`、PowerShell、`lipo`は使用せず、
Goのcross compileと共通Node.jsスクリプトだけでWindows/macOS用binaryを任意の開発OSから生成できます。

```bash
yarn native:build
yarn native:build:mac
yarn native:build:win
```

`native:build`は、`darwin-x64`、`darwin-arm64`の各`accessibility_lens_native`と、`win32-x64`の
`accessibility_lens_native.exe`をまとめて生成します。個別コマンドでは対象OSのbinaryだけを生成します。
Windows arm64は、WinRT Go moduleのarm64正式対応版が公開された後に追加します。Linux nativeはcapture/GPU
adapterが未実装のため、現時点では動作しないダミーbinaryを生成しません。

### Electron buildと配布

```bash
yarn build
yarn dist:mac
yarn dist:win
```

macOSとWindowsの各配布物には、Electronと同じarchitectureのnative sidecar 1本とplatform用shaderだけを含めます。
Electron生成物の `dist/`、`release/`、installer、DMG、ZIP等はGit管理しません。native source、shader、build
script、完成済みnative binaryはGit管理します。

配布物は対象OS上で生成します。`dist:win`はWindowsで実行し、Windows用 `.exe`だけを同梱します。Windowsの
`.exe`はPOSIXの実行permissionに依存しません。`dist:mac`はmacOSで実行し、build時に`755`へ設定したmacOS
nativeだけを同梱・署名します。将来の`dist:linux`もLinux上で実行し、Linux native実装後にLinux用binaryだけを
`755`で同梱します。

将来用の `yarn dist:linux` と `yarn release:linux` は保持していますが、Linux native実装が完成するまで正式配布には使用しません。

### GitHub への直接リリース (自動アップデート用)

`electron-builder.yml` の `publish:` に設定したGitHubリポジトリに、ビルド成果物と `latest*.yml`（自動アップデート用メタデータ）を直接アップロードするコマンドです。`releaseType: draft` 設定のため、各コマンドはGitHub上の **同一バージョンのドラフトリリースに集約** されます。全プラットフォームが揃ってからGitHub UIで「Publish release」を押すとユーザーへ配信されます。

- Windows: `yarn release:win`
- macOS: `yarn release:mac`
- Linux: `yarn release:linux`

実行前にGitHub Personal Access Token（`public_repo` スコープ）を環境変数 `GH_TOKEN` に設定してください。

```bash
export GH_TOKEN="ghp_xxxxxxxxxxxxxxxxxxxx"
```

複数台で各プラットフォームをビルドする場合は、`package.json` の `version` を全マシンで一致させた上で、各マシンで該当する `release:*` を順に実行してください。

### macOS 事前準備: 署名・公証用の環境変数

macOS向けに署名・公証付きビルドを行う場合は、`yarn dist:mac` の実行前に以下の環境変数を設定してください。

```bash
export APPLE_ID="your-apple-id@example.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="XXXXXXXXXX"
```

### Windows 事前準備: 開発者モード

Windowsで署名なしのローカルビルド・配布物を実行、テストする場合は、OSの開発者モードを有効にしてください。

1. 設定 → プライバシーとセキュリティ → 開発者向け
2. 「開発者モード」をオンにする
3. OSを再起動

### Windows用アイコンの作成

```bash
magick public/icon.png -define icon:auto-resize=256,128,96,64,48,32,24,16 public/icon.ico
```

## ライセンス

[MIT](LICENSE)
