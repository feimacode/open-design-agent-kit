<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/hero/hero-still.jpg">
<img src="docs/screenshots/hero/hero.gif" alt="Feima Design：いつものコーディングエージェントで、プロレベルのデザインを。4 つの依頼が順に入力され、ポスター、ウェブサイト、旅行計画アプリ、授業スライドが完成します。" width="100%">
</picture>

# Feima Design

[English](README.md) | [简体中文](README.zh-CN.md) | 日本語

**プロレベルのデザインを、普段お使いのコーディングエージェントに直接組み込みます。**

Feima Design は、[Open Design](https://github.com/nexu-io/open-design) のデザインスキル、ブランドデザインシステム、リミックス可能なサンプルを、**GitHub Copilot Chat、Claude Code、Codex、Cursor**、その他 MCP に対応したあらゆるエージェントに提供します。すでに開いているチャットで、ピッチデッキ、ランディングページ、ダッシュボード、モバイルプロトタイプを依頼してください。エージェント自身のモデルが、自身のファイルツールを使って作成します。その際、結果が AI 生成っぽく見えないようにするライブラリがガイドします。

**デスクトップアプリも、デーモンも、追加のアカウント、API キー、モデル設定も不要です。** インストールして依頼すれば、ファイルがリポジトリに現れます。

## 別のアプリより組み込み型が優れている理由

Open Design 自体は、独自のデーモン、プロジェクトデータベース、モデル設定を備えた、ローカルファーストの本格的なデスクトップアプリです。優れたアプリですが、インストールし、起動し続け、設定し、切り替えて使うものがもう 1 つ増えることになります。日々の作業で価値をもたらしているものの大半は、アプリそのものではありません。それは**コンテンツ**です：200 のスキル、114 のデザインテンプレート、198 のブランドデザインシステム、300 を超えるリミックス可能なサンプル、そして 18 のクラフトドキュメント（タイポグラフィ、カラー、アクセシビリティ、「AI スロップ」対策）。Feima Design は、そのコンテンツに独自のフラッグシップ作品 150 点以上を加え、生成ワークフローとともにエージェントに直接組み込みます：

| | Open Design デスクトップアプリ | Feima Design |
|---|---|---|
| **インストール** | デスクトップアプリとバックグラウンドデーモン | VS Code 拡張機能、Claude Code プラグイン、または `npx` コマンドの 1 つだけ |
| **作業する場所** | 別のアプリウィンドウ | すでに開いているエージェントのチャット |
| **モデル** | アプリ内で選択・設定 | エージェントがすでに使っているモデル。2 つ目のキーや請求は不要 |
| **セットアップ** | プロバイダー、キー、プロジェクトをアプリ内で設定 | 設定するものはありません。アクティブなデザインシステムはワークスペースごとに記憶されます。 |
| **出力** | アプリのプロジェクトデータベースに保存 | リポジトリ内のプレーンなファイル：他のコードと同じように差分を確認し、レビューし、コミットできます |
| **本番への移行** | エクスポートして引き渡し | 同じセッション内で、プロトタイプを実際のアプリのコンポーネントに昇格 |

## 何が違うのか

- **各エージェントにネイティブ対応。** ラッパーでも別の UI でもありません。各インテグレーションはエージェント自身の仕組みを使います。Copilot では VS Code の `languageModelTools`、チャットの指示、スラッシュコマンド。Claude Code ではスキルと同梱の MCP サーバーを備えたプラグイン。Codex では `.agents/skills` と MCP です。エージェントが自分でツールを見つけるので、欲しいものを説明するだけです。
- **プロンプトではなく、厳選されたライブラリ。** タスク別のレシピ、ブランドに忠実なデザイントークン、苦労して得たクラフトのルール。それが「ありがちなグラデーションのカードレイアウト」と、デザインされたように見えるものとの違いです。
- **白紙から始めず、リミックスする。** 300 を超える実際にレンダリングされたサンプルと、拡大し続けるコミュニティカタログのどれからでも始められ、モデルがゼロから作り出すのではなく、それを応用します。
- **デフォルトでブランドの一貫性を維持。** デザインシステムを一度選べば（同梱のもの、概要から作り出したもの、自分のものをインポートしたもの）、それ以降のすべての生成でそれが使われます。
- **コードベースに根ざし、コードベースへ向かう。** 生成ではまず実際のコンポーネントを参照します。プロトタイプが完成したら、1 回のツール呼び出しで、慣用的な本番コードとしてアプリに移植できます。
- **すべてがファイル。** 成果物、マニフェスト、コメント、カスタムデザインシステムは、ワークスペース内のプレーンなファイルです。データベースもロックインもなく、エクスポートするものもありません。

利用方法：

- **[VS Code 拡張機能](packages/vscode/README.md)**：GitHub Copilot Chat 向けのネイティブツールに加え、ギャラリー、コメント付きのライブ成果物プレビュー、WYSIWYG 編集と Tweaks パネル、複数画面のコレクションと探索、そして Integrations ビューを提供します。
- **[Claude Code プラグイン](docs/getting-started/claude-code.md)**：`/plugin install feima-design` で、デザインの依頼（SNS 投稿、ポスター、キャンペーン、探索、ドキュメントからのデッキを含む）で発動するスキル、厳選された 27 の `/feima-design:*` コマンド、そして自動登録される MCP サーバーが手に入ります。
- **[Codex CLI](docs/getting-started/codex.md)**：Codex 独自の `.agents/skills` 形式の同じスキルと、MCP サーバー。
- **[1 コマンドでのプロジェクトセットアップ](packages/cli/README.md)**：`npx @feimacode/open-design-agent-kit init` で、Claude Code や Codex をプロジェクトに組み込みます。
- **[MCP サーバー](packages/mcp-server/README.md)**：Cursor やその他の MCP 対応エージェント向けの `npx @feimacode/open-design-agent-kit-mcp`。
- **[`npx skills add`](https://github.com/vercel-labs/skills) 経由であらゆるエージェントに**：`npx skills add https://github.com/feimacode/open-design-agent-kit/tree/main/packages/claude-plugin/skills/feima-design` で、`skills` が対応する 75 以上のエージェント（Cursor、OpenCode、Cline など）のどれにでも同じスキルを追加できます。初めてデザインを依頼したときに MCP サーバーを自分で登録するので、事前に実行するものは何もありません。

**feimacode** の名義で公開しています。VS Code 拡張機能のパブリッシャー ID は `feima` です。

## 作れるものを見る

Feima Design のために作った 150 以上のフラッグシップ作品の一部を、同梱のままレンダリングしたものです。引用は元の依頼文を短くしたものです。クリックすると[オンラインギャラリー](https://gallery.feimacode.com/)で開けます。エージェントにリミックスを頼むこともできます：

<table>
<tr>
<td colspan="2" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/"><img src="docs/screenshots/flagships/posters.jpg" alt="3 枚のポスター：コースロープの間を泳ぐ人を描いた海水プール再開、タイトルが灯台の形になった赤い演劇ポスター、ニットを積み重ねた青い冬のセール" width="100%"/></a><br/>
<sub><b>「海水プールの再開ポスターを、真上から見た構図で。」「灯台が舞台の二人芝居。」「冬のクリアランスを、派手でカラフルに。」</b><br/>イラストや写真を使った印刷用ポスター。PDF でエクスポートできます：<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/">海水プール</a>、<a href="https://gallery.feimacode.com/examples/gallery-poster-theatre/">演劇</a>、<a href="https://gallery.feimacode.com/examples/gallery-poster-seasonal-sale/">冬のセール</a>。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-site-lodge/"><img src="docs/screenshots/flagships/lodge-website.jpg" alt="6 棟のキャビンのウェブサイト：星空の下で明かりのともる木造キャビンと、その下の宿泊日の選択欄" width="100%"/></a><br/>
<sub><b>「星空の下にある 6 棟のキャビンのサイトを。宿泊日を選べるように。」</b><br/>選んだ日付に応じて空いているキャビンと料金を示す、レスポンシブなサイト。</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-app-trip-planner/"><img src="docs/screenshots/flagships/trip-planner-app.jpg" alt="3 台のスマートフォンに表示した旅行計画アプリ：日ごとの行き先、手描き風のルート地図、費用の割り勘" width="100%"/></a><br/>
<sub><b>「友だち 3 人の旅行計画アプリ。日程、地図、誰がいくら払うか。」</b><br/>連動する 3 画面。イラストの地図と、費用を分けるレシート付き。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-dashboard-home-budget/"><img src="docs/screenshots/flagships/budget-dashboard.jpg" alt="支出の円グラフ、今後の請求、貯金目標がある家計ダッシュボード" width="100%"/></a><br/>
<sub><b>「あといくら使えるかがわかる家計ダッシュボード。」</b><br/>一目でわかる残額、円グラフ、次の請求、貯金目標。サンプルデータを使用。</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-deck-lesson-water/"><img src="docs/screenshots/flagships/lesson-deck.jpg" alt="水の循環の授業スライド 4 枚：表紙、図解、全面写真、実験の手順" width="100%"/></a><br/>
<sub><b>「小学 5 年生向けの水の循環の授業。図解と実験つきで。」</b><br/>全 10 枚のうち 4 枚。遊び心のある統一されたスタイル。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-social-story-adopt/"><img src="docs/screenshots/flagships/stories.jpg" alt="犬の保護団体の黄色いストーリーズ 4 枚：Milo、Pip、Bea、そして譲渡会の案内" width="100%"/></a><br/>
<sub><b>「家族を探している 3 匹の犬の Instagram ストーリーズ。」</b><br/>ストーリーズサイズの 4 枚。そのまま画像としてエクスポートできます。</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-pack-tea/"><img src="docs/screenshots/flagships/tea-labels.jpg" alt="プラム、紫、緑の 3 種類の紅茶・ハーブティーのラベル。それぞれに植物のイラスト" width="100%"/></a><br/>
<sub><b>「3 種類のお茶のラベルを、ひとつのシリーズとして。」</b><br/>A7 の印刷用ラベル。植物のイラスト、味わい、淹れ方を記載。</sub>
</td>
</tr>
</table>

自分の作品を作るときは、エージェントが `remix_feima_design_example`（サンプルをコピーして変更）または `prepare_feima_design_brief`（ブリーフを書いてゼロから作成）を使います。どの利用方法でも同じ 2 つのツールです。登場する店や人物は架空のもので、写真の多くは AI で生成しています。画像の出典は各サンプルの `IMAGES.md` にあります。

## 新しく加わったもの：メニュー、フォトブック、ボード、ロゴ

最新のデザインの種類。どれもキット自身のツールで作り、ブラウザプレビューで表示しています：

<table>
<tr>
<td colspan="2" valign="top">
<img src="docs/screenshots/features/menu.png" alt="1 つのメニューファイルから作ったレストランのメニュー：A4 三つ折りの内側、QR コードで開くスマートフォン用メニュー、店内スクリーン用メニューボード" width="100%"/><br/>
<sub><b>「この Square のエクスポートからメニューを。印刷用、QR コードのメニュー、カウンターの画面用に。」</b><br/>1 つの <code>menu.json</code> から 3 つを作り、内容を揃えます。<a href="docs/guides/restaurant-menus.md">レストランのメニュー</a>（英語）を参照。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/features/photo-book.jpg" alt="プレビューで開いた横長のフォトブック。ひまわりの写真の見開き" width="100%"/><br/>
<sub><b>「春の庭の写真でフォトブックを。花ごとに 1 章。」</b><br/>フォルダ、Google フォト、Drive、Dropbox、OneDrive の写真を、検証済みのレイアウトで組み、印刷用にチェックします。<a href="docs/guides/photo-albums.md">フォトアルバム</a>を参照。</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/features/board.png" alt="3 つの色分けされたセクションの付箋、投票数、矢印でつないだ 3 つのラフ画面があるボード" width="100%"/><br/>
<sub><b>「オンボーディングのアイデアをボードでブレストして、グループ分けしてからフローを描いて。」</b><br/>あなたとエージェントが一緒に編集するホワイトボード。画面、デッキ、ブリーフに変換できます。<a href="docs/guides/boards.md">ボード</a>を参照。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/features/logo-pack.png" alt="Luma のロゴ使用ガイド：メイン、縦組み、マーク、単色、反転、ファビコン" width="100%"/><br/>
<sub><b>「照明スタジオ Luma のロゴを、一式そろえてデザインして。」</b><br/>クリーンな SVG ファイル一式。16・32 px と暗い背景でチェック済み。<a href="docs/guides/svg-logos-icons.md">ロゴ、アイコン、SVG</a>を参照。</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/features/library.png" alt="ブラウザプレビューのライブラリ内デザイン一覧：ライブサムネイル、種類、日時、チェック状態" width="100%"/><br/>
<sub><b>「このフォルダにデザインライブラリを作って、全部のデザインを管理して。」</b><br/>各デザインはバージョンを保ち、どのフォルダからでも見つけられます。<a href="docs/guides/libraries.md">ライブラリ</a>を参照。</sub>
</td>
</tr>
</table>

ほかにも：どのデッキもプレゼンター表示付きで発表、プレビューの **View** メニュー（裁ち落としとトンボ付きの用紙、スライド、フィードカード、受信トレイ、モックアップ）、印刷前の校正、PDF・PowerPoint・SVG・画像（Canva のダウンロードや画像生成モデルが作ったポスターを含む）から編集できるデザインへの再構築、ブランドテンプレート、SVG 書き出し。

## はじめに

- **VS Code（GitHub Copilot Chat）：** [Marketplace](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit) から「Feima Design」をインストールしてください。[入門ガイド](docs/getting-started/vscode.md)を参照してください。
- **Claude Code：** `/plugin marketplace add feimacode/open-design-agent-kit` の後、`/plugin install feima-design` を実行します。または、プロジェクトで `npx @feimacode/open-design-agent-kit init --tools claude` を実行します。[入門ガイド](docs/getting-started/claude-code.md)を参照してください。
- **Claude Desktop：** **Customize → Plugins** から同じプラグインをインストールし、Code タブ、またはフォルダを指定した Chat で使用します。必要に応じてデスクトップ拡張機能（[releases](https://github.com/feimacode/open-design-agent-kit/releases/latest) の `open-design-<version>.mcpb`）を追加すると、Node.js なしでのツール利用、Figma トークンの入力フォーム、フォルダなしでの Chat が可能になります。[入門ガイド](docs/getting-started/claude-desktop.md)を参照してください。
- **Web 版の Claude・ChatGPT、スマートフォン：** ホスト型コネクタ `https://open-design.feimacode.com/mcp` を追加します。インストール不要で、デザインはサーバーに保存され、書き出しはダウンロードリンクで返ります。[入門ガイド](docs/getting-started/claude-and-chatgpt-web.md)を参照してください。
- **Codex CLI：** `npx @feimacode/open-design-agent-kit init --tools codex`。[入門ガイド](docs/getting-started/codex.md)を参照してください。
- **あらゆる MCP エージェント（Cursor など）：** `npx -y @feimacode/open-design-agent-kit-mcp` を stdio MCP サーバーとして登録します。[MCP サーバーの README](packages/mcp-server/README.md) を参照してください。
- **[`skills` が対応する 75 以上のエージェント](https://github.com/vercel-labs/skills)のいずれか：** `npx skills add https://github.com/feimacode/open-design-agent-kit/tree/main/packages/claude-plugin/skills/feima-design`（特定のエージェントを直接対象にするには `--agent <name>` を追加）。スキルは初回実行時に MCP サーバーを自動で設定します。
- **スクリプトと CI：** `npx @feimacode/open-design-agent-kit export …`、`check …`、`render-video …`。[CLI ガイド](docs/getting-started/cli.md)を参照してください。

## 普段お使いのツールと連携

エージェントがこれらのサービスの公式 MCP サーバーに接続されている場合、Feima Design のワークフローは、アップロード用のファイルを渡す代わりにそれらを直接使用します：Canva へのインポート、Figma へのデザインのプッシュ、Drive への保存、スケジューラー経由での投稿などです。あなたの許可なしに何かがインストールされることはありません。[他のサービスとの接続](docs/guides/integrations.md)を参照してください。

<!-- integrations:start -->
| インテグレーション | エージェントができること |
|---|---|
| Canva | デザインのインポート、アセットのアップロード、エクスポート、ブランドキットの読み取り |
| Figma | フレームを読み取ってコード化、デザインを編集可能なレイヤーとしてプッシュ、アセットのエクスポートとアップロード |
| Notion | ページの読み取り、ページの作成、ファイルのアップロード |
| Google Drive | ファイルの検索、読み取り、保存 |
| Slack | チャンネルへのメッセージや画像の共有 |
| Buffer | X、LinkedIn、Instagram、Facebook、Threads、Bluesky、Mastodon、TikTok、Pinterest、YouTube への投稿の下書きと予約 |
| Metricool | Instagram、Facebook、LinkedIn、TikTok、YouTube への投稿の予約 |
| X | X 自身のサーバー経由での投稿 |
| Shopify | ストアの商品と説明文の更新 |
<!-- integrations:end -->

## ドキュメント

すべて [`docs/`](docs/README.md) にあります：

- **ガイド：**
  - [デザインを生成する](docs/guides/generate-a-design.md)、[デザインの方向性を探る](docs/guides/explore-directions.md)、[ドキュメントをデッキにする](docs/guides/deck-from-a-document.md)、[コードの図](docs/guides/diagrams.md)、[3D オブジェクト](docs/guides/3d-objects.md)、[エンジニアリングドキュメント](docs/guides/engineering-docs.md)；
  - [デザインシステム](docs/guides/design-systems.md)、[リミックスとギャラリー](docs/guides/remix-and-gallery.md)、[コミュニティのデザイン](docs/guides/community-designs.md)；
  - [プレビュー、コメント、編集](docs/guides/preview-comments-edit.md)、[Figma](docs/guides/figma.md)、[アプリのコードに昇格する](docs/guides/promote-to-app-code.md)、[コンポーネントセットを作る](docs/guides/component-library.md)、[他のサービスと接続する](docs/guides/integrations.md)；
  - [SNS 投稿](docs/guides/social-posts.md)、[HTML メール](docs/guides/html-email.md)、[WeChat、Notion、ニュースレターへの貼り付け](docs/guides/paste-html.md)、[ポスターと印刷物](docs/guides/posters.md)、[作ったものを販売する](docs/guides/sell-what-you-make.md)、[キャンペーンを実施する](docs/guides/campaigns.md)、[YouTube 動画](docs/guides/youtube-video.md)；
  - [画像のエクスポート](docs/guides/export-images.md)、[デッキと PDF のエクスポート](docs/guides/export-decks.md)、[アニメーションのエクスポート](docs/guides/export-animations.md)、[共有と公開](docs/guides/share-and-publish.md)。
- **リファレンス：** [ツール](docs/reference/tools.md)、[プロンプトとコマンド](docs/reference/prompts-and-commands.md)、[CLI](docs/reference/cli.md)、[設定と環境変数](docs/reference/settings-and-env.md)、[成果物マニフェスト](docs/reference/artifact-manifest.md)。
- **ヘルプ：** [トラブルシューティング](docs/troubleshooting.md)。
- **自動化：** [SNS パイプライン](docs/automation/social-pipeline.md)。
- **コントリビュート：** [アーキテクチャ](docs/contributing/architecture.md)、[コンテンツの同期](docs/contributing/content-sync.md)、[スキルやプロンプトの追加](docs/contributing/adding-a-skill-or-prompt.md)、[アップストリームからの移植](docs/contributing/upstream-ports.md)、[リリース](docs/contributing/releasing.md)。

## コミュニティ

- **ギャラリー：** コミュニティのデザインはこのリポジトリの [`community/`](community/) にあり、[オンラインギャラリー](https://gallery.feimacode.com/)で公開されます。良いものができたら、[ぜひ投稿してください](docs/guides/create-for-the-gallery.md#submit-a-design)。
- **質問と作品紹介：** [GitHub Discussions](https://github.com/feimacode/open-design-agent-kit/discussions)。
- **バグと要望：** [Issue を作成](https://github.com/feimacode/open-design-agent-kit/issues/new/choose)してください。
- **コントリビュート：** まずは [CONTRIBUTING.md](CONTRIBUTING.md) と [`good first issue`](https://github.com/feimacode/open-design-agent-kit/labels/good%20first%20issue) ラベルから始めてください。

## 来歴

一部のコードは open-design（Apache-2.0）から改変して使用しています：成果物マニフェストのロジック、プレビューエディターの一部、デッキのエクスポートです。正確な記録については、[アップストリームからの移植](docs/contributing/upstream-ports.md)と [`packages/core/src/vendored/SOURCE.md`](packages/core/src/vendored/SOURCE.md) を参照してください。

## ライセンス

MIT — [LICENSE](LICENSE) を参照してください。スキル/デザインシステム/クラフト/サンプルのコンテンツは [open-design](https://github.com/nexu-io/open-design) から同梱しており、Apache-2.0 でライセンスされています。どのファイルが該当するかについては、上記の[来歴](#来歴)を参照してください。
