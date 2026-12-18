# BLT Connector

Pioneer Pro DJ Link (CDJ/ミキサー) の情報を、複数のVJマシンへ配信するソフト。
Pro DJ Link上にBeat Link Trigger (BLT) を2台以上立てると既存のリンクが壊れるバグがあるため、
「1端末だけがPro DJ Linkを受信する(Receiver)」「別チャンネルで複数VJへ中継配信する(Sender)」という
役割分割の設計にしている。設計の経緯・決定事項は [docs/architecture.md](docs/architecture.md) を参照。

以前検討していたDocker/Raspberry Pi/Linuxベースの設計は破棄した。参照用に
[docs/archive/old-docker-pi-design/](docs/archive/old-docker-pi-design/) に残している。

実機(CDJ/ミキサー/Raspberry Pi)を使ったテスト手順・SSH接続情報・デプロイ手順は
[docs/testing.md](docs/testing.md) を参照。

## 構成

Gradle(Kotlin DSL)のマルチモジュール構成。2つの配布形態(GUI版/CLI版)は
**Receiver+Sender+Overlayという同じ役割を持つ、二者択一の代替構成**(同じProDJLinkネットワーク上で
同時に動かさないこと。Receiverが複数になり冒頭のバグに逆戻りするため)。

- [core/](core/) — Receiver(beat-linkでPro DJ Linkを受信)・Sender(OSCでVJ機へユニキャスト配信)・Overlay(OBS向けローカルHTTP/WebSocket配信)のロジック本体。JavaFXに非依存。
- [gui/](gui/) — JavaFXによるWin/Mac向けGUI版。`core`に依存。
- [cli/](cli/) — Linux(Raspberry Pi等)向けCLI版 + 組み込みWeb GUI(NIC/OSC配信先設定)。`core`に依存。

## 現状のステータス

- [x] プロジェクト雛形(Gradle + Kotlin + JavaFX + beat-link、core/gui/cliマルチモジュール)
- [x] Receiver: beat-linkでのデバイス検出・メタデータ取得(`core/src/main/kotlin/bltconnector/core/receiver/Receiver.kt`)。タイトル/アーティスト/アルバム/再生位置/実効BPM/Masterフラグ/波形プレビュー/ジャケット取得済み。**実機CDJ-3000/CDJ-2000NXS2/DJM-A9/DJM-900NXS2で動作確認済み**(見つかった不具合と対処は[docs/testing.md](docs/testing.md)参照)
- [x] Sender: OSC送信の実装(`core/src/main/kotlin/bltconnector/core/sender/Sender.kt`)。曲情報(title/artist等)は1秒間隔で差分検知して変化時のみ再送(dbserverのメタデータ応答遅延に対応)、波形プレビューは曲が変わった時のみ送信、単体テストあり。宛先は手動追加のみ、mDNS等の自動検出は未実装
- [x] StreamMixSender: 外部ソフト「StreamMix Display」互換のOSCスキーマ(`/deck/{n}/...`)での配信にも対応([docs/BTL_OSC_Documentation.md](docs/BTL_OSC_Documentation.md)参照)。既存のSenderと併用可能
- [x] OSCメッセージスキーマ確定([docs/architecture.md](docs/architecture.md)参照)
- [x] GUI(JavaFX): Receiver開始 + 宛先追加/削除 + 状態ログ表示(最小限)
- [x] Overlay: ジャケット取得(ArtFinder)+ ローカルHTTP/WebSocketサーバー + OBS向けHTML/CSS/JS(`http://localhost:8090/`をOBSのBrowser Sourceに指定)。VJ向け`/monitor`は実機BLT本体のPlayer Statusウィンドウに寄せたデザイン。**実機CDJでの見た目確認済み**
- [x] Carabiner連携によるMaster BPMブリッジ(`core/src/main/kotlin/bltconnector/core/carabiner/CarabinerBridge.kt`)。
      `org.deepsymmetry:lib-carabiner`がWin/Mac/Linux向けバイナリを同梱・自動起動してくれるので自前でのバイナリ準備は不要。
      実機Raspberry Pi(32bit ARM)でのネイティブバイナリクラッシュ対策として送信間隔のスロットルあり(既知の制約、[docs/testing.md](docs/testing.md)参照)
- [x] CLI版(`cli/`): Receiver + Sender + Overlayをそのまま束ねたLinux向けCLI + 組み込みWeb GUI。
      実機Raspberry Piにsystemdサービスとして常時デプロイして動作確認済み
      (デプロイ手順は[docs/testing.md](docs/testing.md)参照)
- [x] Pro DJ Link用DHCPサーバー(dnsmasq)のWeb UIからの手動ON/OFFと、他のDHCPサーバー検知による自動切り替え(`cli/src/main/kotlin/bltconnector/cli/DhcpService.kt`)
- [x] OPUS-QUAD利用時のメタデータアーカイブ紐付け(`Receiver.attachOpusArchives`)
- [x] XDJ-AZ対応(部分的): beat-linkのフォーク([third_party/beat-link](third_party/beat-link)、サブモジュール)で
      rekordboxプロキシモードを使い、全4デッキのBPM/再生状態/Master/Sync/拍位置を取得。曲名・波形等のメタデータは
      PCのrekordboxからLAN経由で読み込んだ曲のみ取得可能(XDJ-AZに挿したUSBメモリの曲は未対応)
      (詳細は[docs/testing.md](docs/testing.md)の「beat-linkのフォーク」参照)
- [ ] Sender: mDNS等による宛先自動検出
- [ ] GUI/CLIでのCarabiner/Overlay状態表示の充実
- [x] NDI出力(`ndi/`、Windows): PiのOverlay(`/`)をJavaFX WebViewで描画し、アルファ付きNDIソース「BLT Overlay」として送出。
      HTMLを読み込めないResolume等のVJソフト向け。1920x1080/30fpsでの送出・受信を実機確認済み(Mac対応は未)
- [ ] Win/Mac向けjpackageパッケージング
- [ ] onAir(チャンネルオンエア状態)がミキサー機種・配線によっては実際の状態と一致しない問題の根本対処

## 既知の環境固有の問題

- **Windows + 非ASCIIパス**: プロジェクトパスに日本語などの非ASCII文字が含まれると、GradleのTestワーカーの
  クラスローディングが`ClassNotFoundException`で失敗する既知の問題がある。回避策として、ルートの
  [build.gradle.kts](build.gradle.kts)でビルド出力先をOS一時ディレクトリ配下(ASCIIパス)に変更している。

## 開発

beat-linkはフォークをgitサブモジュールとしてソースからビルドしているため、クローン時はサブモジュールも取得すること。

```bash
git clone --recursive <このリポジトリ>   # クローン済みなら: git submodule update --init
./gradlew build            # 全体ビルド・テスト
./gradlew :gui:run         # GUI版を起動
./gradlew :cli:run         # CLI版を起動(カレントディレクトリに blt-connector-cli.json を生成/参照)
./gradlew :cli:installDist # CLI版の実行スクリプト一式を cli/build/install/cli/ に生成(Pi等への配布用)
./gradlew :ndi:run         # OverlayをNDIで送出(Windows、要NDI Runtime/NDI Tools)
./gradlew :ndi:checkNdi    # 送出中のNDIソースを受信して解像度・fpsを確認(動作確認用)
```

JDK 21が必要(Gradle toolchainで自動解決を試みるが、ローカルにJDK 21が無い場合は別途用意すること)。

CLI版の設定画面はデフォルトで `http://localhost:8081/`、Overlayは `http://localhost:8090/`。
設定を保存したらプロセスを再起動して反映する(ホットリロードはしない)。

## NDI出力(Windows)

ResolumeなどHTMLを直接読み込めないVJソフト向けに、PiのOverlayをNDIソースとして送出する。
実行PCに[NDI Tools](https://ndi.video/tools/)(NDI Runtime同梱)をインストールしておくこと。

```bash
./gradlew :ndi:run                                   # 既定: http://192.168.50.1:8090/ を「BLT Overlay」として送出
./gradlew :ndi:run --args="--url=http://192.168.50.1:8090/monitor --name=BLT-Monitor --transparent=false --zoom=2"
```

`./gradlew :ndi:installDist` で生成される `ndi/bin/ndi.bat` を直接起動してもよい(引数は同じ)。
起動するとプレビューウィンドウが開き、閉じると送出も止まる。主なオプション:

| オプション | 既定値 | 説明 |
|---|---|---|
| `--url` | `http://192.168.50.1:8090/` | 描画するページ(VJ用モニター画面なら`/monitor`) |
| `--name` | `BLT Overlay` | NDIソース名 |
| `--width` / `--height` / `--fps` | `1920` / `1080` / `30` | 送出解像度・フレームレート |
| `--transparent` | `true` | 背景を透過してアルファ付きで送出(Resolume側で映像に重ねられる) |
| `--zoom` | `1.0` | ページの拡大率 |
| `--preview-scale` | `0.5` | プレビューウィンドウの表示倍率(送出解像度には影響しない) |
| `--watch-layout` | `true` | Overlayの`/layout`を監視して変更時に自動再読み込み(BLT Overlay以外の外部ページは`false`推奨) |
| `--emoji` | `true` | ページ内の絵文字を[Twemoji](https://github.com/jdecked/twemoji)の画像(jsDelivrから取得)に置き換える。JavaFXのWebViewはカラー絵文字を描画できず白黒・□で崩れるため。オフライン時は元の文字のまま |

### 複数ページの同時送出

`--url`を複数回書くと、1プロセスでページごとに別々のNDIソースとして同時に送出する(ページごとにプレビューウィンドウが開き、
閉じたウィンドウのソースだけ止まる。全部閉じると終了)。`--url`の後ろに書いたオプションはそのページだけに効き、
最初の`--url`より前に書いたオプションは全ページ共通の既定値になる。同じ`--name`が重なった場合は自動で番号が付く。

```bash
./gradlew :ndi:run --args="--url=http://192.168.50.1:8090/ --name=BLT-Overlay --url=https://nico-comment.kominami-nakami.workers.dev/overlay?room=room-493r3y2t0j --name=Nico-Comment --watch-layout=false"
```

ページ数×解像度×fpsの分だけPCの負荷が増えるので、重い場合は`--fps`や解像度を下げること。

Piが起動していない・再起動中でもページの読み込みを5秒おきに再試行する。
Overlayエディタでレイアウトを変更すると3秒以内に自動で再読み込みする(プレビューウィンドウでF5を押すと手動で再読み込み)。
