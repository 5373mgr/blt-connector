// JavaFXのWebViewはWindowsのカラー絵文字フォントを描画できず、白黒になったり□(豆腐)と重なって崩れたりする。
// ページ内の絵文字をTwemojiの画像に置き換えて、OBS(Chromium)で見た時に近い見た目にする。
// 後から追加される要素(流れるコメントなど)もMutationObserverで監視して置き換える。
(function () {
  if (window.__ndiEmoji) return;
  window.__ndiEmoji = true;

  var BASE = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@16.0.1/assets/72x72/";
  // ★♪などExtended_Pictographicには含まれるがTwemojiに画像の無い記号を巻き込まないよう、\p{Emoji}を基準にする。
  // WebView内蔵のUnicodeデータが古く新しい絵文字を\p{Emoji}と判定できないため、絵文字のブロック(U+1F000-1FAFF)も含める。
  // 国旗(地域指示子2つ) / キーキャップ / 絵文字(+異体字セレクタ・肌色)をZWJで繋いだ並び
  var RE = /\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|(?:(?![#*0-9])\p{Emoji}|[\u{1F000}-\u{1FAFF}])(?:\uFE0F|\p{Emoji_Modifier})*(?:\u200D(?:\p{Emoji}|[\u{1F000}-\u{1FAFF}])(?:\uFE0F|\p{Emoji_Modifier})*)*/gu;
  // 通常は文字として表示される記号(©®™)は、異体字セレクタ付きでない限り置き換えない
  var TEXT_DEFAULT = /^[\u00A9\u00AE\u2122]$/;
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };

  var style = document.createElement("style");
  style.textContent = "img.ndi-emoji{height:1em;width:1em;margin:0 .05em 0 .1em;vertical-align:-.1em;display:inline-block}";
  (document.head || document.documentElement).appendChild(style);

  // 画像が読めなかった(Twemojiに無い・オフライン)ら元の文字に戻す
  function restore() {
    var img = this;
    if (img.parentNode) img.parentNode.replaceChild(document.createTextNode(img.alt), img);
  }

  function fileName(seq) {
    // Twemojiのファイル名: ZWJを含まない並びではFE0Fを除き、コードポイントを16進で'-'繋ぎにする
    if (seq.indexOf("\u200D") < 0) seq = seq.replace(/\uFE0F/g, "");
    var cps = [];
    for (var ch of seq) cps.push(ch.codePointAt(0).toString(16));
    return cps.join("-") + ".png";
  }

  function convertText(node) {
    var text = node.nodeValue;
    if (!text) return;
    RE.lastIndex = 0;
    var m, last = 0, frag = null;
    while ((m = RE.exec(text)) !== null) {
      var seq = m[0];
      if (TEXT_DEFAULT.test(seq)) continue;
      if (!frag) frag = document.createDocumentFragment();
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      var img = document.createElement("img");
      img.className = "ndi-emoji";
      img.alt = seq;
      img.draggable = false;
      img.onerror = restore;
      img.src = BASE + fileName(seq);
      frag.appendChild(img);
      last = m.index + seq.length;
    }
    if (!frag) return;
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }

  function walk(root) {
    if (root.nodeType === 3) {
      if (root.parentNode && !SKIP[root.parentNode.nodeName]) convertText(root);
      return;
    }
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    var nodes = [];
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(function (n) { if (n.parentNode && !SKIP[n.parentNode.nodeName]) convertText(n); });
  }

  walk(document.body || document.documentElement);
  new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === "characterData") walk(r.target);
      else r.addedNodes.forEach(walk);
    });
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();
