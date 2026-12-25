/**
 * Local: the "How to use" dialog (HelpButton.svelte). Kept out of the message
 * catalogue because it is prose, not UI strings; both languages carry the same
 * sections in the same order (helpContent.test.ts).
 *
 * It describes the /edit layout: code | diagram | inspector, the add bar above the
 * diagram, and 新規 / 共有 / 書き出す in the header.
 */
import type { Locale } from '$/i18n/messages';

export interface HelpSection {
  id: string;
  title: string;
  items: string[];
}

export const helpContent: Record<Locale, HelpSection[]> = {
  en: [
    {
      id: 'basics',
      items: [
        'The screen has three columns: the code on the left, the diagram in the middle and the settings panel on the right; the picture follows every change. Add shapes with the add bar above the diagram, and change what you selected (its name, colour, shape, …) in the panel. With nothing selected, the panel shows the whole diagram (theme, direction, title, …).',
        'A plain drag on the empty canvas selects; to move the picture press "Move" at the bottom right (Escape or the button again turns it off), or drag with the middle (wheel) button, or hold Space and drag. Use the wheel or − / + to zoom, and "Fit" to show all of it. The last button turns the background grid on or off.',
        'Your work is kept in this browser. History (the clock in the header) brings back earlier versions: saved and timeline entries, import and export, rename, restore and delete.',
        'The header holds Undo and Redo on the left and New ▾, Share and Export on the right, then How to use, History and the light / dark switch. The button at the top of the code pane or of the settings panel folds it to a thin strip; the button on the strip opens it again. Widths you drag the dividers to are remembered. On a narrow screen such as a phone, the tabs at the bottom switch between the diagram, the code and the settings.'
      ],
      title: 'The basics'
    },
    {
      id: 'start',
      items: [
        'New ▾ → "From a diagram type…": choose a type (each has a one-line description), an optional title and, where the type has one, a direction, and press "Create an empty …" for a small starter, opened in a new tab so the diagram here stays.',
        'New ▾ → "From a sample…": find a sample by category on the left or by searching, select it to see it on the right, and press "Start with this sample" to open it in a new tab. 業務テンプレート holds Japanese business templates (approval flow, swimlanes, gantt, org chart, …), and every diagram type has examples.',
        'Samples marked as fillable offer "Fill in lanes and steps first…": change the lanes, steps, tasks, people, … and add or remove rows before the diagram is drawn (in a new tab).',
        'The add bar adds a lane, node, participant, task, … without writing the syntax.',
        'You can also write in the Code tab of the code pane (with completion). The Config JSON tab holds the diagram’s settings (the mermaid config).'
      ],
      title: 'Starting a diagram'
    },
    {
      id: 'add',
      items: [
        'The add bar changes with the type of diagram. Flowcharts and swimlanes: Process, Decision, Start / end, Lane, Arrow and More ▾ (other shapes, a group, joining two existing shapes). Architecture: group, service and connection. Sequence, state, class, ER, mindmap, gantt, pie, kanban, timeline, C4, block, requirement, journey, XY, quadrant, sankey, git, packet and ZenUML diagrams have buttons of their own.',
        'With a shape selected, what you add is joined to it by an arrow; with nothing selected, it is added on its own. What you just added becomes the selection, so a flow can be built step by step.',
        'Arrow: click the shape it starts from, then the one it goes to (Cancel stops).',
        'Sequence diagrams also take a note over or beside participants, and an empty "if" (alt), "repeat" (loop), "optional" (opt), "in parallel" (par), "critical", "break" or background (rect) block after a chosen message, to fill in the code. Participants can be drawn as any of mermaid’s symbols (person, boundary, control, entity, database, collections, queue) and messages as any of its arrows (reply, asynchronous, lost, both ways, …). State diagrams take a choice, a fork or a join and a note; class relations every mermaid kind (realization, link, lollipop, …) with multiplicities.',
        'Inside objects: attributes and methods of a class (with visibility and type), attributes of an ER entity (type, key, comment), composite states, C4 boundaries around an element, requirements, elements and their relationships, and the first topic of an empty mindmap. Gantt tasks take a status, critical and milestone marks and "after task".'
      ],
      title: 'Adding shapes'
    },
    {
      id: 'edit',
      items: [
        'Click a shape, an arrow or a lane in the picture to select it: the tabs at the top of the settings panel (Whole diagram, Shapes, Arrows, Groups; Participants and Messages for a sequence diagram, Tasks and Sections for a gantt) light up the selected kind and the panel switches to its settings. A tab lists the items of its kind to pick from (Ctrl+click adds one, "Select all" takes them all). Ctrl+click (⌘ on a Mac) on the picture adds a shape or an arrow to the selection or takes it out, a drag from the empty canvas selects everything inside the box (with Ctrl held it adds them), Ctrl+A selects everything. The Whole diagram tab, Escape or a click on the empty canvas clears. Double-click to rename in place over the picture; in a flowchart or swimlane diagram, a double click on the empty canvas (inside a lane, in that lane) adds a shape. Drag a shape into another lane or group to move it there, or beside the shapes in its row to change its place in the order (a quadrant chart’s point takes the coordinates it is dropped at); what the drop will do shows before you let go, and Escape cancels.',
        'While something is selected, the bar above the diagram offers what can be done to it — + Next, + Branch, Colour, Shape, Line, Text, Select the same, Left / Right, Reverse, Arrow from here, Delete, as far as they apply (what does not fit goes under More ▾); Add ▾ still adds shapes. The right-click menu lists the same operations with the same words, and its submenus (colour, shape, line type, …) change the item in place (Rename F2, Delete Del).',
        'With several items selected, the panel shows how many and one row for each value that can be set on all of them (fill, border and text colour, shape, text size, bold, line type, arrowhead, length, lane); where they differ it says "mixed". One change is one undo step. The "Select the same" row (also shown for a single shape or arrow) selects every shape of the same shape, colour or lane, every arrow, or everything downstream of the shape.',
        'Left / Right moves a flowchart shape one place among the shapes drawn beside it, by exchanging two lines of the code; the diagram means the same. Swimlanes do not offer it, because mermaid orders the shapes in a lane itself.',
        'A shape: name, shape (any of the 53 mermaid draws), colour (switch between fill, border and text, then pick the theme colour, one of eight, any colour or a recent one), text size (with bold and reset), icon, lane, ID (changing it renames it everywhere in the diagram), the arrows that touch it (the neighbour’s name selects that shape, the arrow sign selects the arrow), and + Next, + Branch (beside the shape; on a decision, one more way out of it), Arrow and Delete.',
        'An arrow: from and to, label, line type (solid, dotted, thick, invisible), arrowhead (at the end, both ends, none), colour, reverse and delete — and what mermaid allows for its type: a flowchart arrow’s head shape (arrow, circle, cross), length, animation and curve; a message’s end and activation; a class relation’s kind and multiplicities; an ER relationship’s cardinality at each end; an architecture edge’s sides; a C4 relation’s direction.',
        'A lane: name, colour, how many shapes it holds with a button to add one, its own direction (flowchart subgraphs), and delete (keeping or with what is inside). Architecture services: change the icon, or move the service to another group. An icon shape takes a backdrop (square, circle, rounded) and its label above or below; a participant its symbol, a mindmap topic its shape, a class its annotation and type parameter, a kanban card its assignee, ticket and priority, a requirement its kind, id, text, risk and verification, a block its width.',
        'A change that would break the diagram is not made; the panel says so instead.',
        'Diagrams whose parts cannot be clicked (gantt, kanban, pie, …) list them in the settings panel to choose from. Class members, ER attributes, gantt tasks (section, start, predecessor, days, status and marks) and pie values can be changed too; sections, composite states, C4 boundaries and nested blocks can go with or without what is inside.',
        'Table-shaped diagrams (gantt tasks, kanban cards, timeline periods, pie slices, the attributes of an ER entity, …) switch between Diagram, Table and Both above the picture: change a cell and leave it or press Enter, add, delete or move rows, move a card to another column, and paste rows copied from Excel to add them.'
      ],
      title: 'Changing and deleting'
    },
    {
      id: 'layout',
      items: [
        'Direction (Whole diagram in the settings panel): top to bottom, bottom to top, left to right, right to left, or automatic, which picks the one that shows larger.',
        'Layout: Standard, or ELK for compact layouts of large diagrams; under ELK also Placement, Cycles, Order and Merge arrows.',
        'Spacing: compact, normal or wide (ELK ignores it).',
        'Title: shown above flowcharts, swimlanes, sequence, state, class, ER, gantt, pie, timeline and C4 diagrams; mindmaps, kanban, architecture and block diagrams show none. Rows a diagram type cannot use are not shown. Each type also has its own mermaid options in Whole diagram: the line curve and the look (classic, hand-drawn, neo) of flowcharts, numbered messages, a gantt chart’s weekends, today line, axis format and ticks, pie values, a horizontal XY chart, a git graph’s direction, block columns, a mindmap’s layout, sankey and packet settings, timeline colours, and the accessible title and description read by screen readers.'
      ],
      title: 'Layout'
    },
    {
      id: 'colours',
      items: [
        'The Look row of Whole diagram names the current theme; Change… opens twelve designs for the whole diagram (modern, neon, pastel, business, high contrast, …) as cards. The theme you choose goes into shared links and exports.',
        'In the same Change… popover, Standard picks one of mermaid’s nine built-in themes, dark ones included (none by default). Line colour sets the colour of every line, Font the typeface, and Hand-drawn draws the picture as if by hand, exports included.',
        'Lanes, shapes (node, state, class, entity, …) and arrows: select one, then use Colour in the panel. Lanes colours every lane or none at once; Arrows puts every arrow back to its own colour.',
        'Text per shape: bold, font size and text colour; C4 elements take a text colour only.',
        '"+" picks any colour; colours you picked are offered again as recent ones.'
      ],
      title: 'Colours'
    },
    {
      id: 'icons',
      items: [
        'Icons (Whole diagram) → "Find and insert": search by name and click an icon to insert its name at the cursor. With a shape selected, Icon in the panel gives it an icon or removes it.',
        'Don’t know the name? Browse icons by category (servers, network equipment, security, Microsoft 365, AWS / Azure / Google Cloud, …) or a whole pack 200 at a time, and click one to insert it. "Icon packs" imports SVG or Iconify JSON packs.',
        'A green dot marks mermaid’s standard icons (they render anywhere); others need this editor or the same icon packs.',
        'Architecture diagrams use them as service(icon)[Name].',
        'Licences and trademarks of the icon sets: see "Icon licences" in this guide; logos show ™ in the picker.',
        'Asking an AI: "Copy icon briefing" in the AI row of Whole diagram gives it the syntax and real icon names (collect the ones you want in the picker first); names it still invents are counted under unknown icons, with "Replace with suggestions".'
      ],
      title: 'Icons'
    },
    {
      id: 'export',
      items: [
        'Export in the header: with a preview on the left, choose PNG image, SVG, draw.io, Visio, HTML, for Markdown or Copy image, set the file name and save (or copy).',
        'Pasting into PowerPoint, Word or an e-mail: choose the resolution (standard, high, highest) and the background (white, transparent, theme colour); the choice is remembered in this browser. draw.io keeps shapes, arrows and text as separate elements; Visio holds the picture as one image.',
        'Share in the header: the link to edit and the view-only link hold the whole diagram, so whoever opens them sees the same thing; it also makes embed code (an iframe or a web component).'
      ],
      title: 'Export and share'
    },
    {
      id: 'licenses',
      items: [
        'The bundled icon sets and their licences are listed above; the links open each set and its licence text.',
        'These licences cover the artwork. MIT, ISC and Apache-2.0 ask that the notice travels with a copy of the icons; this site carries it in NOTICE and THIRD-PARTY-LICENSES.md. CC0 asks nothing.',
        'A logo or brand icon (™ in the picker) shows a trademark that belongs to its owner, whatever the artwork licence says. Naming a product in an architecture diagram is the use owners generally allow; marketing material needs their brand guidelines.',
        'Icon sets added by whoever hosts this site (vendor packs such as AWS, Azure or Google Cloud, hosted packs) and packs you import follow their own terms, which this editor does not know.'
      ],
      title: 'Icon licences'
    },
    {
      id: 'tips',
      items: [
        'In the code, F2 on a name renames that ID everywhere in the diagram (the line under the code says so too).',
        'Keys on a selected shape (when you are not typing): Enter adds the next node (type its name, Enter again), Tab adds a branch beside it (one more way out of a decision), Delete deletes, F2 renames, the arrow keys move along the arrows, Ctrl+A selects everything, Escape clears.',
        'Flowcharts and swimlanes: Ctrl+C / Ctrl+V copy and paste the selected shapes (with their colours and the arrows between them; into the selected lane, and into another diagram too), Ctrl+D duplicates, Ctrl+X cuts; "Copy look" and "Paste look" in the right-click menu carry a shape\'s form and colours onto others. Point at a shape and drag from one of the two round handles on its edge to another shape to draw an arrow. With an arrow selected, "+ Insert between" puts a new shape in its middle. A box inside a box can be dragged into another box or out, or sent there with "Move to" in the panel.',
        'Selecting something in the picture marks its line in the code, and a click in the code outlines the shape or arrow written there. Ctrl+0 fits the whole picture, Ctrl + and Ctrl − zoom; on a trackpad two fingers move the picture and a pinch zooms. "Open a file…" under New ▾, or a .mmd, text or Markdown file dropped on the editor, opens a diagram from a file.',
        'Fold the settings panel away if you only write code, or the code pane if you only work on the picture; this browser remembers what is folded and how wide each column is.',
        'The sun / moon button at the right of the header switches the app to dark mode (the diagram looks the same). "Clear everything and start over…" at the foot of New ▾ returns everything to the starting diagram (History is kept). If the config (JSON) breaks, "Reset config" on the Config JSON tab puts it back.',
        'When the code has a mistake, the line under the code and a notice over the picture say which line, and the picture stays as it last was. "Revert to the last valid state" puts that code back (Undo brings your change back again); the add bar and the panel wait until the code is fixed, though theme and other settings still work.',
        'Undo and Redo in the header (Ctrl+Z / Ctrl+Y, Cmd on a Mac) take back the last change, including what the add bar and the panel wrote; History goes further back.'
      ],
      title: 'Tips'
    },
    {
      id: 'about',
      items: [
        'This editor is a fork of Mermaid Live Editor. Your diagrams are kept in this browser and are not sent anywhere.'
      ],
      title: 'Version & about'
    }
  ],
  ja: [
    {
      id: 'basics',
      items: [
        '画面は左から「コード」「図」「設定パネル」の3列です。どこを変えても図はすぐに変わります。図の上の追加バーで図形を足し、右の設定パネルで選んだものの名前・色・形などを変えます。何も選んでいないとき、設定パネルには「図全体」（テーマ・向き・タイトルなど）が出ます。',
        '何もないところのドラッグは範囲選択です。図を動かすには右下の「移動」を押す（Esc かもう一度押すと解除）か、ホイールボタン（中ボタン）でドラッグ、または Space を押しながらドラッグします。マウスホイールか − ／ ＋ で拡大・縮小、「全体」で図全体を表示。右端のボタンで背景のグリッドを切り替えます。',
        '作業内容はこのブラウザに保存されます。ヘッダーの時計のアイコン（履歴）で前の状態に戻せます（保存済み・タイムライン、読み込み・書き出し、名前の変更、復元、削除）。',
        'ヘッダーの左に「元に戻す」「やり直す」、右に「新規 ▾」「共有」「書き出す」と、使い方・履歴・ライト／ダークのボタンがあります。コード欄と設定パネルは上部のボタンで細い帯にたため、帯のボタンで元に戻せます。境目をドラッグした幅は記憶されます。スマホなど幅の狭い画面では、下のタブで「図・コード・設定」を切り替えます。'
      ],
      title: '基本'
    },
    {
      id: 'start',
      items: [
        'ヘッダーの「新規 ▾」→「形式から作る…」で、図の種類（それぞれ一行の説明付き）を選び、タイトル（任意）と向き（対応する種類のみ）を決めて「空の○○を作る」を押すと、小さなひな形が新しいタブで開きます（今の画面の図はそのまま残ります）。',
        '「新規 ▾」→「サンプルから作る…」で、左のカテゴリか検索でサンプルを探し、選ぶと右に詳細が出ます。「このサンプルで始める」で新しいタブに開きます。「業務テンプレート」には稟議・承認フロー、スイムレーン、工程表、組織図などの日本語のひな形があり、図の種類ごとの例もそろっています。',
        '「入力して作れる」印のサンプルは「レーンや手順を入力してから作る…」で、レーン・手順・作業・参加者などの欄を書き換えたり行を足したりしてから図にできます（新しいタブで開きます）。',
        '追加バーのボタンで、書き方を知らなくてもレーン・図形・参加者・タスクなどを足せます。',
        'コード欄の「コード」タブに直接書くこともできます（入力補完あり）。「設定 JSON」タブには図の設定（Mermaid の config）があります。'
      ],
      title: '図を作り始める'
    },
    {
      id: 'add',
      items: [
        '追加バーの中身は図の種類で変わります。フローチャートとスイムレーンは「処理」「分岐」「開始・終了」「レーン」「矢印」「その他 ▾」（ほかの形・グループ・既存の2つをつなぐ）。アーキテクチャはグループ・サービス・接続。シーケンス・状態・クラス・ER・マインドマップ・ガント・円グラフ・カンバン・タイムライン・C4・ブロック図・要件図・ジャーニー・XY・4象限・サンキー・Git・パケット・ZenUML にもそれぞれのボタンがあります。',
        '図形を選んでいるときは、追加したものがその図形から矢印でつながります。選んでいなければ単独で足されます。追加した直後のものが選ばれるので、流れを順に作れます。',
        '「矢印」は、つなぐ元の図形、つなぐ先の図形の順にクリックします（「やめる」で中止）。',
        'シーケンス図では、参加者の上や横に置くノートと、選んだメッセージの後に入れる空の枠（条件分岐 alt・繰り返し loop・任意 opt・並行 par・必須 critical・中断 break・背景色 rect）も追加できます。中身はコードで書き足します。参加者は Mermaid の記号（人・境界・制御・エンティティ・データベース・コレクション・キュー）で、メッセージは返答・非同期・打ち切り・双方向などの矢印で追加できます。状態図には分岐（choice）・分かれる（fork）・合流（join）とメモ、クラス図の関係には実現・リンク・ロリポップなど Mermaid の全種類と多重度を指定できます。',
        '中身も足せます：クラスの属性・メソッド（公開範囲と型つき）、ER 図のエンティティの属性（型・キー・コメント）、入れ子の状態、C4 の境界（要素を囲む）、要件図の要件・要素・関係、空のマインドマップの最初の話題。ガントのタスクには状況・重要・マイルストーンと「前のタスク」を付けられます。'
      ],
      title: '要素の追加'
    },
    {
      id: 'edit',
      items: [
        '図の中の図形・矢印・レーンをクリックすると選ばれ、設定パネルの一番上のタブ「図全体・図形・矢印・グループ」（図の種類で変わります：シーケンス図なら参加者・メッセージ、ガントならタスク・区分）のうち選んだものが点き、その設定に変わります。タブをクリックすると、その種類の一覧から選べます（Ctrl+クリックで追加、「すべて選ぶ」で全部）。図の中では Ctrl+クリック（Mac は ⌘）で図形や矢印を選択に足したり外したり、何もないところからのドラッグで囲んだものをまとめて（Ctrl を押しながらなら選択に足して）、Ctrl+A で全部を選べます。「図全体」のタブか Esc、何もないところのクリックで選択を解除します。ダブルクリックすると図の上でその場で名前を変更でき、フローチャートとスイムレーン図では何もないところ（レーンの中ならそのレーン）をダブルクリックすると図形が追加されます。図形をドラッグして別のレーンやグループに落とすとそこへ移り、同じ列の隣に落とすと並び順が変わります（四象限図の点は落とした位置の座標になります）。落とす前に行き先が表示され、Esc で取り消せます。',
        '何かを選んでいる間、図の上のバーは選んだものへの操作に変わります：「＋次」「＋分岐」「色」「形」「線」「文字」「同じものを選ぶ」「左へ」「右へ」「向きを反転」「ここから矢印」「削除」のうち使えるもの（入りきらない分は「その他 ▾」に、「追加 ▾」から図形も足せます）。右クリックのメニューにも同じ操作が同じ言葉で並び、色・形・線の種類などはサブメニューでその場で変わります（名前を変更 F2、削除 Del）。',
        '複数を選んでいるときは、パネルに個数と、全部にまとめて効く行（塗り・枠・文字の色、形、文字の大きさ、太字、線の種類、矢じり、長さ、レーン）が出ます。値がそろっていないものは「まちまち」。変更は一回の「元に戻す」で戻ります。「同じものを選ぶ」の行（図形や矢印を一つ選んだときにも出ます）で、同じ形・同じ色・同じレーンの図形、すべての矢印、この先にあるものすべてをまとめて選べます。',
        '「左へ」「右へ」はフローチャートの図形を、横に並んだ図形の中で一つ左か右に動かします。コードの行の順番を変えるだけで、図の意味は変わりません。スイムレーンではレーンの中の順番を Mermaid が決めるので出ません。',
        '図形：名前、形（Mermaid で描ける 53 種）、色（塗り・枠・文字を切り替えて、テーマの色・8色・好きな色・最近使った色から）、文字の大きさ（太字・元に戻すも）、アイコン、入れるレーン、ID（変えると図の中の使用箇所もまとめて変わります）、つながっている矢印の一覧（相手の名前を押すとその図形、矢印の記号を押すとその矢印が選ばれます）、「＋次」「＋分岐」（横に分岐。分岐の図形では、そこから出る道をもう1本）「矢印」「削除」。',
        '矢印：つなぐ元と先、ラベル、線の種類（実線・点線・太線・見えない）、矢じり（先だけ・両方・なし）、色、向きの反転、削除。図の種類で Mermaid が書けるものも変えられます：フローチャートの矢印の先の形（矢印・丸・×）・長さ・動き・曲線、シーケンスのメッセージの先の形と活性化、クラス図の関係の種類と多重度、ER 図の両端の数、アーキテクチャの接続の辺、C4 の関係の向き。',
        'レーン：名前、色、入っている図形の数と追加、そのレーンだけの向き（フローチャートのサブグラフ）、削除（中身は残す・中身ごと）。アーキテクチャ図のサービスは、アイコンの変更と別のグループへの移動ができます。アイコンの図形は背景（四角・丸・角丸）と文字の位置（上・下）、シーケンスの参加者は種類、マインドマップの話題は形、クラスは注釈と型引数、カンバンのカードは担当・チケット・優先度、要件図の要件は種類・ID・本文・リスク・検証方法、ブロック図のブロックは幅を変えられます。',
        '図が壊れる変更は行われず、パネルにその旨が表示されます。',
        'クリックで選べない図（ガント・カンバン・円グラフなど）は、設定パネルのタブ（タスク・カード・項目など）の一覧から選びます。クラスの「メンバー」（属性・メソッド）、ER 図の属性、ガントのタスク（区分・開始日・前のタスク・日数・状況・印）、円グラフの値なども変えられます。セクション・入れ子の状態・C4 の境界・入れ子のブロックは、中身ごとか中身を残して削除できます。',
        'ガントのタスク・カンバンのカード・タイムラインの期間・円グラフの項目・ER 図のエンティティの属性など表の形の図は、図の上の「図 ／ 表 ／ 並べる」で表として編集できます。セルを書き換えて離れるか Enter で反映、行の追加・削除・上下の移動、カードの別の列への移動ができ、Excel でコピーした行を貼り付けると行として追加されます。'
      ],
      title: '変更と削除'
    },
    {
      id: 'layout',
      items: [
        '設定パネルの「図全体」の「向き」：上→下・下→上・左→右・右→左・自動（大きく表示できる向きを自動で選びます）。',
        '「配置」：標準 か ELK（大きな図を詰めて配置）。ELK のときは「並べ方」「循環」「書いた順」「束ねる」（矢印をまとめる）も選べます。',
        '「間隔」：詰める・標準・広く（ELK のときは効きません）。',
        '「タイトル」：フローチャート・スイムレーン・シーケンス・状態・クラス・ER・ガント・円グラフ・タイムライン・C4 の図の上に表示されます。マインドマップ・カンバン・アーキテクチャ・ブロック図には表示されません。図の種類で使えない項目はパネルに出ません。「図全体」には種類ごとの Mermaid の設定も並びます：フローチャートの「曲線」と「描き方」（クラシック・手描き・ネオ）、シーケンスの「番号」、ガントの「土日除く」「今日線」「目盛り」「間隔」、円グラフの「値を表示」、XY チャートの「横向き」、Git グラフの「向き」、ブロック図の「列数」、マインドマップの「配置」、サンキー・パケット・タイムラインの設定、読み上げ用の「読上名」「読上説明」（accTitle / accDescr）。'
      ],
      title: 'レイアウト'
    },
    {
      id: 'colours',
      items: [
        '「図全体」の「見た目」の行に今のテーマが出ます。「変更…」を押すと、モダン・ネオン・パステル・ビジネス・ハイコントラストなど 12 種類のカードから、図全体の見た目を選べます。選んだテーマは共有リンクや書き出しにも残ります。',
        '同じ「変更…」の中の「標準」で Mermaid の組み込みテーマ 9 種（ダークを含む）から選べます（既定は「使わない」）。「線の色」で図全体の線の色を、「フォント」で文字の書体を変えられます。「手描き風」をオンにすると手で描いたような線になり、書き出しにも反映されます。',
        'レーン・図形（状態・クラス・エンティティなども）・矢印は、選んでから設定パネルの「色」で色を付けます。「レーン」の色分け・色なしでまとめて塗り分け、「矢印」の「すべて元の色に」で矢印の色を戻せます。',
        '図形ごとに文字を太字にしたり、文字サイズや文字の色を変えられます（C4 の要素は文字の色のみ）。',
        '「＋」で好きな色を選べ、選んだ色は次から最近使った色として並びます。'
      ],
      title: '配色'
    },
    {
      id: 'icons',
      items: [
        '「図全体」の「アイコン」の「探して挿入」で名前を検索し、クリックするとカーソル位置にアイコン名が入ります。図形を選んでいるときは、設定パネルの「アイコン」でその図形に付けたり外したりできます。',
        '名前が分からないときは、分類（サーバー・ネットワーク機器・セキュリティ・Microsoft 365・AWS / Azure / Google Cloud など）ごと、またはアイコン集をまるごと 200 個ずつ見て、クリックで入れられます。「アイコン集」では SVG や Iconify JSON のアイコン集を取り込めます。',
        '緑の印は Mermaid 標準のアイコンで、どこでも表示できます。ほかはこのエディタか同じアイコン集が必要です。',
        'アーキテクチャ図では service ID(アイコン名)[表示名] の形で使います。',
        'アイコン集のライセンスや商標については、この使い方の「アイコンの利用条件」を参照してください。ロゴは一覧に ™ が付きます。',
        'AI に描かせるときは「図全体」の「AI」の「アイコン説明をコピー」で書き方と実在するアイコン名を渡せます（使いたいアイコンは先に一覧で集めておく）。それでも AI が作ってしまった名前は不明なアイコンの件数に出て、「候補に置換」で置き換えられます。'
      ],
      title: 'アイコン'
    },
    {
      id: 'export',
      items: [
        'ヘッダーの「書き出す」で、左のプレビューを見ながら PNG画像・SVG・draw.io・Visio・HTML・Markdown用・画像をコピー から形式を選び、ファイル名を決めて保存（またはコピー）します。',
        'PowerPoint・Word・メールに貼るときは、解像度（標準・高画質・最高画質）と背景（白・透明・テーマの色）を選べます。選んだ内容はこのブラウザに記憶されます。draw.io は図形・矢印・文字が別々の要素として、Visio は図が 1 枚の画像として入ります。',
        'ヘッダーの「共有」の編集用リンクと表示用リンクには図がまるごと入っているので、開いた人も同じ図を見られます。埋め込み（iframe・Web コンポーネント）のコードも作れます。'
      ],
      title: '書き出しと共有'
    },
    {
      id: 'licenses',
      items: [
        '同梱アイコン集とそのライセンスは上の表のとおりです。リンクから各アイコン集とライセンス本文を開けます。',
        'これらのライセンスは絵柄に対するものです。MIT・ISC・Apache-2.0 はアイコンの複製に表示文を添えることを求めており、このサイトでは NOTICE と THIRD-PARTY-LICENSES.md がその役目です。CC0 は何も求めません。',
        'ロゴやブランドのアイコン（一覧で ™ 付き）は、絵柄のライセンスとは別に、その商標の権利が各社にあります。構成図で製品名を示す用途は一般に認められていますが、宣伝資料などに使う場合はブランドガイドラインに従ってください。',
        'このサイトの運営者が追加したアイコン集（AWS・Azure・Google Cloud などのベンダー配布分や、サイトに置かれたもの）と、自分で取り込んだアイコン集は、それぞれの配布元の条件に従います。このエディタはその内容を把握していません。'
      ],
      title: 'アイコンの利用条件'
    },
    {
      id: 'tips',
      items: [
        'コード欄で名前の上にカーソルを置いて F2 を押すと、図の中のその ID をまとめて変えられます（コード欄の下にも案内が出ています）。',
        '図形を選択中のキー操作（入力中でないとき）：Enter で次の図形を追加（名前を入れて Enter）、Tab で横に分岐を追加（分岐の図形ならそこから出る道を追加）、Delete で削除、F2 で名前を変更、矢印キーで矢印をたどる、Ctrl+A ですべて選択、Esc で選択を解除。',
        'フローチャートとスイムレーンでは、Ctrl+C ／ Ctrl+V で選んだ図形をコピーして貼り付けられます（色と、選んだ図形どうしの矢印も一緒。レーンを選んでいればその中へ。別の図にも貼れます）。Ctrl+D で複製、Ctrl+X で切り取り。右クリックメニューの「書式をコピー」「書式を貼り付け」で、形と色だけを他の図形に移せます。図形にマウスを乗せると縁に出る丸いつまみから別の図形までドラッグすると矢印を引けます。矢印を選んで「＋間に追加」を押すと、その途中に図形が入ります。箱の中の箱は、ドラッグで別の箱の中や外へ移せます（設定パネルの「移動先」でも移せます）。',
        '図で選んだものはコードの該当行に印が付き、コードをクリックするとそこに書かれた図形や矢印が図の上で点線で囲まれます。Ctrl+0 で全体表示、Ctrl と +／− で拡大・縮小。トラックパッドは2本指で図の移動、ピンチで拡大・縮小です。「新規 ▾」の「ファイルを開く…」か、.mmd・テキスト・Markdown のファイルを画面に落とすと、ファイルから図を開けます。',
        'コードだけ書くときは設定パネルを、図だけ触るときはコード欄をたたむと図を広く使えます。たたんだ状態と各列の幅はこのブラウザに記憶されます。',
        'ヘッダー右端の太陽／月のボタンでアプリのダークモードを切り替えます（図の見た目は変わりません）。「新規 ▾」の一番下の「すべて消して最初から…」で図と設定を最初の状態に戻せます（履歴は残ります）。設定（JSON）が壊れたときは「設定 JSON」タブの「設定をリセット」で戻せます。',
        'コードに誤りがあると、コード欄の下と図の上のお知らせに何行目かが出て、図は直前の正しい状態のまま残ります。「直前の正しい状態に戻す」でそのコードに戻せます（「元に戻す」で変更前に戻ることもできます）。コードが直るまで追加バーと設定パネルは図を変更しません（テーマなどの設定は変えられます）。',
        'ヘッダーの「元に戻す」「やり直す」（Ctrl+Z ／ Ctrl+Y、Mac は Cmd）で直前の変更を取り消せます。追加バーや設定パネルで変えた内容も戻せます。もっと前は履歴から戻せます。'
      ],
      title: '便利な操作と困ったとき'
    },
    {
      id: 'about',
      items: [
        'このエディタは Mermaid Live Editor を元にしたフォークです。作った図はこのブラウザに保存され、外部に送られません。'
      ],
      title: 'バージョン情報'
    }
  ]
};
