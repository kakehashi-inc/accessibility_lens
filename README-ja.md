# Accessibility Lens

[English](README.md)

## システム概要

Accessibility Lens は、デスクトップ上の指定した矩形範囲へ、色覚特性や弱視を想定した視覚条件をリアルタイムに重ねて確認するアクセシビリティ検証用ユーティリティです。Webサイト、デスクトップアプリ、デザイン、文書、プレゼンテーションなど、画面に表示できる内容を対象アプリ自体へ変更を加えず確認できます。開発者だけでなく、デザイナー、アクセシビリティ担当者、品質管理担当者も利用対象です。

シミュレーション範囲は1つです。左上の移動、右上の設定、右下のサイズ変更だけが本アプリの操作に使われ、その他の範囲では背後のアプリをそのまま操作できます。設定画面はシミュレーション範囲の右側に並び、開閉時も対象範囲へ重なりません。

色覚、弱視、視野はそれぞれ独立して選択でき、必要に応じて組み合わせられます。「なし」を選んだカテゴリには変換を適用しません。各カテゴリには共有しやすい名前付き設定があり、数値を変更すると現在値を引き継いだカスタム設定になります。各選択肢には、対象集団を明示した割合や関連疾患の割合など、影響規模を判断するための参考情報を表示します。

本アプリはアクセシビリティ確認用です。医療診断、視力検査、または個人の見え方の完全な再現を目的としません。

## 主な機能

- 1型・2型・3型の2色覚と異常3色覚、全色盲・1色覚等の色覚シミュレーション
- 軽度・中等度・重度の視力低下、コントラスト低下、グレア、白内障を想定した弱視設定
- 視野狭窄、周辺視野低下、中心視野低下、暗点の視野設定
- 色覚・弱視・視野の組み合わせ
- 色覚・弱視・視野の名前付き設定とカスタム調整
- 各選択肢内の発生規模参考値
- 日本語、英語、システム既定言語の切り替えと保存
- 背後のアプリを操作できるマウス透過
- 複数モニター間の移動、サイズ変更、最大化・復元、最小化

## 対応OS

- Windows 11 x64
- macOS 12.3以降
  - Intel x86_64
  - Apple Silicon arm64
  - native engineはUniversal 2 binaryを生成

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

開発モードではmainのTypeScript watch、Vite renderer、Electronが起動します。DevToolsはテンプレートの既存動作に従って利用できます。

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

native buildはElectron buildから独立しています。native sourceを変更した場合は、対象OSでbinaryも更新します。

macOSではGoと、Universal binary生成用のXcode Command Line Tools（`lipo`）が必要です。C/C++やObjective-Cの
コンパイル、`cgo`は使用しません。

```bash
yarn native:build:mac
```

`darwin-arm64`、`darwin-amd64`、`darwin-universal` の各 `accessibility_lens_native` を生成します。

Windows nativeのビルドにはGoが必要です。Visual Studio Build Tools、Windows SDK、`cl.exe`は使用しません。
Windows Graphics Capture、D3D11、HLSL compilerはGo ModulesのbindingからWindows APIを直接呼び出します。

```powershell
yarn native:build:win
```

`accessibility_lens_native.exe` を生成します。

### Electron buildと配布

```bash
yarn build
yarn dist:mac
yarn dist:win
```

macOS配布物にはUniversal nativeとMetal shaderだけを、Windows配布物にはWindows x64 sidecarとHLSL shaderだけを含めます。Electron生成物の `dist/`、`release/`、installer、DMG、ZIP等はGit管理しません。native source、shader、build script、完成済みnative binaryはGit管理します。

配布物は対象OS上で生成します。`dist:win`はWindowsで実行し、Windows用 `.exe`だけを同梱します。Windowsの
`.exe`はPOSIXの実行permissionに依存しません。`dist:mac`はmacOSで実行し、build時に`755`へ設定したmacOS
nativeだけを同梱・署名します。将来の`dist:linux`もLinux上で実行し、Linux native実装後にLinux用binaryだけを
`755`で同梱します。

将来用の `yarn dist:linux` と `yarn release:linux` は保持していますが、Linux native実装が完成するまで正式配布には使用しません。

### macOS署名・公証

署名・公証付き配布には、electron-builderが使用するApple資格情報を設定してください。

```bash
export APPLE_ID="your-apple-id@example.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="XXXXXXXXXX"
yarn dist:mac
```

### GitHub draft release

`release:win` と `release:mac` は、`electron-builder.yml` に設定された同一versionのGitHub draft releaseへ成果物をアップロードします。実行前に適切な権限を持つ `GH_TOKEN` を設定し、対象OSでrelease gateを完了してください。

## プロジェクト構造

```text
AGENTS.md
Documents/                    # 詳細仕様のsystem of recordと設計判断
native/
  cmd/                        # Go sidecar entry point
  internal/                   # 共通engine、protocol、Go製OS adapter
  shaders/                    # HLSL / Metal shader
  scripts/                    # 独立native build
  bin/                        # Git管理する完成済みnative binary
src/
  main/                       # Electron lifecycle、windows、IPC、services
  preload/                    # context-isolated API
  renderer/                   # React、MUI、Zustand、i18n
  shared/                     # 型、設定、geometry、protocol、reference data
build/                        # packaging resourcesとmacOS entitlements
public/                       # icons/assets
scripts/                      # release helperと一時調査script
```

作業前に [AGENTS.md](AGENTS.md) と関連する `Documents/` を参照してください。詳細な設計、製品仕様、native interface、capture pipeline、シミュレーション根拠、reference data、localization、build/release、testingは `Documents/` を正とします。

## 現在の検証状況

このワークスペースでは、TypeScript/ESLint、34件のVitest、Go tests、Electron source build、macOS x86_64/arm64/Universal native build、Windows amd64 Go sidecar cross-buildを確認しています。Windows用成果物はC++ DLLを含まないPE32+ x64 executableとして再生成しました。macOS sidecarのGo製ScreenCaptureKit/Metal実装について、権限許可後のnative frame flowも確認しています。900×640物理pixelの領域でcapture約56.2fps、presentation約54.4fps、native平均latency約2.0msでした。

macOS実機のElectron統合状態では、設定ドロップダウンから色覚条件を選択してnative presentation surfaceが表示されること、そのsurfaceがSimulationWindowの移動・サイズ変更へ追従すること、Settingsの右スナップ、および表示面中央のmouse-throughを確認しました。shader出力のpixel正当性、最大化・最小化・終了iconの一連操作、複数モニターは未確認です。

`dist:mac`ではx64/arm64のDMG・ZIPを生成し、両appでUniversal nativeの`755`、x86_64/arm64両slice、Developer ID署名を確認しました。packaged arm64 appは同梱nativeを起動し、終了後にprocessを残しませんでした。公証資格情報が未設定だったためnotarizationは未実施です。

次は対象OS実機での確認が必要です。

- Windows 11実機でのGo製WGC/D3D11/HLSL実行
- 最大化/復元、最小化/復帰、終了iconの一連操作
- mixed DPI/Retina、monitor hot-plug、複数refresh rate
- HLSL/Metal reference-image比較
- 4K/Retinaを含むFPS、latency、drop、CPU/GPU、memory測定
- macOS notarizationと公証後のGatekeeper確認、Windows installer実行

実機未確認事項を確認済みとは扱いません。再現可能な手順と最新の区分は [Documents/testing.md](Documents/testing.md) を参照してください。

## ライセンス

[MIT](LICENSE)
