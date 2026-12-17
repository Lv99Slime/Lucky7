// Keep English save data readable by older versions. Translate only game copy,
// never user-provided names, HTML, or the underlying state.
(function () {
  "use strict";
  const labels = {
    "Sound effects": "音效",
    "Classroom settings": "課堂設定",
    "Turn timer": "思考時間",
    "When time runs out": "時間到",
    "Unlimited": "不限時",
    "Reminder only": "只作提示",
    "Auto Stay": "自動停牌",
    "Auto Hit · The Zero": "零分牌 · 自動抽牌",
    "With The Zero, time-out draws one card instead.": "持有零分牌時，時間到會自動抽一張牌。",
    "Time’s up!": "時間到！",
    "Off": "關閉",
    "Stats & awards": "查看統計及獎項",
    "Table awards": "本場花式頒獎禮",
    "Draws": "抽牌",
    "Busts": "爆牌",
    "Best round": "單輪最高分",
    "Lucky 7s": "幸運 7",
    "Lucky 7 bonuses": "集齊七個數字次數",
    "Rounds busted": "爆牌輪數",
    "Voluntary hits": "主動抽牌次數",
    "Consecutive scoring rounds": "連續得分輪數",
    "Second Chance saves": "第二次機會救回次數",
    "Older save: only totals include play before the update.": "舊存檔只保留更新前的總分，其他統計從更新後起計。",
    "Draws include forced cards but exclude the opening deal.": "抽牌次數包括強制抽牌，不計起手牌。",
    "Lucky 7 Classroom": "幸運 7 課堂版",
    "3–8 players · One device": "3–8 人 · 共用一部裝置",
    "Draw a card or bank your points. Collect seven different numbers for a +15 bonus!":
      "抽牌挑戰，還是停牌保分？集齊七個不同數字，即可額外獲得 15 分！",
    Start: "開始",
    "Continue Last Game": "繼續上次遊戲",
    "Rules Summary": "玩法簡介",
    Setup: "遊戲設定",
    Players: "玩家",
    Player: "玩家",
    "Number of players": "玩家人數",
    Back: "返回",
    Next: "下一步",
    "Random Names": "隨機姓名",
    "Reset Names": "重設姓名",
    "Game Mode": "遊戲模式",
    Classic: "經典模式",
    "With Vengeance": "復仇模式",
    "Freeze, Flip Three and Second Chance": "凍結、連翻三張及第二次機會",
    "Steal, swap and challenge other players": "偷牌、換牌，向其他玩家出招",
    "Target Score": "目標分數",
    "Short 100": "短局 100 分",
    "Standard 200": "標準局 200 分",
    "Fast lesson closer": "適合課堂最後幾分鐘",
    "Full classroom game": "完整課堂遊戲",
    Custom: "自訂",
    "30–999 points": "30–999 分",
    "Custom target": "自訂目標分數",
    "Teacher controls": "教師功能",
    "Start Game": "開始遊戲",
    "Quick rules": "簡明規則",
    "How It Works": "遊戲玩法",
    "Start Setup": "設定遊戲",
    "Hit to draw. Stay to bank your round score. Duplicate number = bust, unless Second Chance saves you.":
      "選「抽牌」再抽一張，或選「停牌」保留本輪分數。抽到重複數字會爆牌，除非有「第二次機會」。",
    "Number cards score their value. x2 doubles number total first, then + cards add after.":
      "數字牌按面值計分。先用 ×2 將數字總和加倍，再計算加分牌。",
    "Freeze banks a target's score and removes them from the round. Flip Three forces a target to take up to three cards.":
      "「凍結」令指定玩家保留分數並退出本輪。「連翻三張」令指定玩家連抽最多三張牌。",
    "Seven different numbers end the round immediately and give that player +15.":
      "集齊七個不同數字，該玩家額外獲得 15 分，本輪立即結束。",
    "Special numbers, negative modifiers, Steal, Swap and Discard replace the Classic extras. Even players who stayed can be targeted.":
      "經典特殊牌換成特殊數字、扣分牌、偷牌、換牌及棄牌等。已停牌的玩家仍可被指定。",
    "With Vengeance adds Special Numbers, negative Modifiers, and take-that Actions.":
      "復仇模式加入特殊數字、扣分牌及干擾對手的行動牌。",
    "Actions and Modifiers can target any player who has not busted, including players who stayed.":
      "行動牌及分數牌可指定任何未爆牌的參賽者，包括已停牌的玩家。",
    "The Zero prevents Stay and scores 0 unless you reach Lucky 7. Unlucky 7 clears your other cards. Lucky 13 lets you hold one extra 13.":
      "持有「零分牌」不能停牌，除非集齊七個不同數字，否則本輪得零分。「倒霉 7」清除其餘手牌。「幸運 13」讓你多保留一張 13。",
    "Steal takes a face-up card from another player. Swap exchanges two cards. Discard removes one. You need seven different numbers for +15.":
      "「偷牌」取走對手一張明牌，「換牌」交換兩張明牌，「棄牌」移除一張明牌。集齊七個不同數字加 15 分。",
    "Just One More forces one card and a Stay. Flip Four draws up to four cards, then resolves queued Actions and Modifiers.":
      "「再來一張」強制抽一張再停牌。「連翻四張」抽最多四張，再依次處理行動牌及分數牌。",
    "Hit draws one card. Stay banks your current round score.":
      "「抽牌」再抽一張，「停牌」保留本輪分數。",
    "Duplicate number means bust unless Second Chance removes that duplicate.":
      "抽到重複數字即爆牌，除非用「第二次機會」抵消。",
    "Freeze banks a target. Flip Three forces up to three cards. Seven unique number cards gives +15 and ends the round.":
      "「凍結」令指定玩家停牌保分。「連翻三張」強制抽最多三張。集齊七個不同數字加 15 分並結束本輪。",
    "Pass device": "傳遞裝置",
    "Hand the device to the next player. Tap Ready only when they are looking at the screen.":
      "請將裝置交給下一位玩家，由對方按「準備好」。",
    Ready: "準備好",
    Hit: "抽牌",
    Stay: "停牌",
    Round: "本輪",
    Total: "總分",
    round: "本輪",
    total: "總分",
    left: "餘牌",
    target: "目標",
    "2nd chance": "第二次機會",
    "The Zero · You must hit until you lose it or reach Lucky 7.":
      "持有零分牌，須繼續抽牌，直至失去此牌或達成幸運 7。",
    "Other hands": "其他玩家",
    "Open table": "公開手牌",
    "Tap cards to enlarge": "按牌放大",
    "No cards yet": "暫無手牌",
    BUST: "爆牌",
    Continue: "繼續",
    "Choose target": "選擇玩家",
    "Choose card": "選擇卡牌",
    "Pick A Face-Up Card": "選擇一張明牌",
    "Score cards": "分數牌",
    "Unique numbers": "不同數字",
    "Round Summary": "本輪結算",
    "Next Round": "下一輪",
    "Tiebreak needed": "同分加賽",
    "The leaders are tied. Play one sudden-death round with only these players.":
      "最高分有多位玩家，只由以上玩家加賽決勝。",
    "Start Tiebreak": "開始加賽",
    "Game over": "遊戲結束",
    "Same Players Again": "原班人馬再玩",
    "New Game": "新遊戲",
    "View Game Log": "查看遊戲紀錄",
    Undo: "復原",
    Log: "紀錄",
    Rules: "規則",
    "Game Log": "遊戲紀錄",
    "Edit Scores": "修改分數",
    "End Round": "結束本輪",
    Close: "關閉",
    "Edit total scores": "修改總分",
    "Save scores": "儲存分數",
    "End this round and bank all current scores?":
      "確定要結束本輪，並結算所有玩家的分數？",
    "Start a new game? Current progress will be cleared.":
      "開始新遊戲？目前進度將會被清除。",
    "No events yet.": "暫無紀錄。",
    "Game not saved. Keep this tab open to continue playing.":
      "無法儲存遊戲，請保持此分頁開啟以繼續遊玩。",
    "Could not restore the previous game. Start a new one to replace it.":
      "無法讀取上次進度。開始新遊戲即可取代舊存檔。",
    "Saved game unavailable. You can still play in this tab.":
      "無法讀取存檔，仍可在此分頁遊玩。",
    "Previous save could not be cleared.": "未能清除舊存檔。",
    Active: "進行中",
    Stayed: "已停牌",
    Frozen: "已凍結",
    Busted: "已爆牌",
    Out: "未參賽",
    "Forced to stay": "強制停牌",
    "Lucky 7 bonus": "幸運 7 獎勵",
    "Second Chance saved a bust": "第二次機會抵消爆牌",
    "The Zero": "零分牌",
    "Unlucky 7": "倒霉 7",
    "Lucky 13": "幸運 13",
    "Double score": "分數加倍",
    "Divide by 2": "分數減半",
    Freeze: "凍結",
    "Flip Three": "連翻三張",
    "Second Chance": "第二次機會",
    "Just One More": "再來一張",
    "Flip Four": "連翻四張",
    Steal: "偷牌",
    Swap: "換牌",
    Discard: "棄牌",
    Special: "特殊",
    Bonus: "加分",
    Double: "加倍",
    Action: "行動",
    Modifier: "分數",
    Card: "卡牌",
    STOP: "凍結",
    SAVE: "保護",
    THREE: "三張",
    SWAP: "交換",
    TAKE: "偷取",
    DROP: "移除",
    FOUR: "四張",
    MOD: "扣分",
    "Choose the first card to swap.": "請選擇第一張要交換的牌。",
    "Choose the second card to swap.": "請選擇第二張要交換的牌。",
    "Choose a card to steal.": "請從其他玩家的手牌選一張偷取。",
    "Choose a card to discard.": "請選擇一張要移除的牌。",
    "Choose a card.": "請選擇一張牌。",
    "Two face-up cards were swapped.": "已交換兩張明牌。",
    "Last action undone.": "已復原上一步。",
    "Teacher ended the round.": "教師結束了本輪。",
    "All players are out, stayed, frozen, or busted.":
      "所有玩家已停牌、凍結、爆牌或退出。",
    "Initial deal ended the round.": "起手發牌後本輪結束。",
    "Round ended.": "本輪結束。",
    "Deck was empty. Discard pile reshuffled.":
      "牌庫已空，已洗勻棄牌重新使用。",
    "A fresh deck was created because no cards were available.":
      "已無可用卡牌，重新建立牌庫。",
    "Action discarded because there was no legal target.":
      "沒有合適對象，已棄掉行動牌。",
  };

  const zh = (text) => (Object.hasOwn(labels, text) ? labels[text] : text);
  // These patterns also localize events from v1.2 saves. Keep player captures intact.
  const events = [
    [
      /^New (.+) game started\. Target score: (\d+)\.$/,
      (m, n) => `${zh(m)}開始，目標 ${n} 分。`,
    ],
    [/^Round (\d+) started\.$/, (n) => `第 ${n} 輪開始。`],
    [
      /^Round (\d+) ended\. (.+)$/,
      (n, why) => `第 ${n} 輪結束。${message(why)}`,
    ],
    [
      /^(.+) receives starting card (.+)\.$/,
      (p, c) => `${p} 的起手牌是 ${zh(c)}。`,
    ],
    [/^(.+)'s turn\.$/, (p) => `輪到 ${p}。`],
    [/^(.+) hits and draws (.+)\.$/, (p, c) => `${p} 抽到 ${zh(c)}。`],
    [
      /^(.+) has The Zero and must keep hitting\.$/,
      (p) => `${p} 持有零分牌，須繼續抽牌。`,
    ],
    [/^(.+) stays with (\d+) points\.$/, (p, n) => `${p} 停牌，保留 ${n} 分。`],
    [
      /^(.+) keeps (.+)\. Current round score: (\d+)\.$/,
      (p, c, n) => `${p} 保留 ${zh(c)}，本輪 ${n} 分。`,
    ],
    [
      /^(.+) drew Unlucky 7 and discards all other cards\.$/,
      (p) => `${p} 抽到倒霉 7，棄掉其餘手牌。`,
    ],
    [
      /^(.+) drew duplicate (\d+), but Second Chance saved them\.$/,
      (p, n) => `${p} 抽到重複的 ${n}，用第二次機會避過爆牌。`,
    ],
    [/^Busted on (\d+)$/, (n) => `重複 ${n} 爆牌`],
    [
      /^(.+) busted on duplicate (\d+)\.$/,
      (p, n) => `${p} 抽到重複的 ${n}，爆牌！`,
    ],
    [
      /^(.+) reached seven different number cards\.$/,
      (p) => `${p} 集齊七個不同數字！`,
    ],
    [
      /^(.+) (?:gains Second Chance|receives the extra Second Chance)\.$/,
      (p) => `${p} 獲得第二次機會。`,
    ],
    [
      /^(.+) already has Second Chance, so the extra card is discarded\.$/,
      (p) => `${p} 已有第二次機會，棄掉多出的一張。`,
    ],
    [
      /^(.+) already has Second Chance\. Choose who gets the extra one\.$/,
      (p) => `${p} 已有第二次機會。請選擇送給哪位玩家。`,
    ],
    [
      /^(.+)'s extra Second Chance is queued until Flip Three finishes\.$/,
      (p) => `${p} 的額外第二次機會將於連翻三張後處理。`,
    ],
    [/^(.+) needs a target\.$/, (c) => `請為「${zh(c)}」選擇對象。`],
    [
      /^(.+) was discarded because there (?:was no legal target|were no cards to target)\.$/,
      (c) => `沒有合適對象，已棄掉 ${zh(c)}。`,
    ],
    [
      /^(.+) receives (.+) from (.+)\.$/,
      (p, c, q) => `${p} 收到 ${q} 給的 ${zh(c)}。`,
    ],
    [
      /^(.+) is frozen by (.+) and banks (\d+) points\.$/,
      (p, q, n) => `${p} 被 ${q} 凍結，保留 ${n} 分。`,
    ],
    [/^(.+) must (Flip Three|Flip Four)\.$/, (p, c) => `${p} 須${zh(c)}。`],
    [/^(.+) must take Just One More card\.$/, (p) => `${p} 須再抽一張。`],
    [
      /^(.+) accepts (.+) from Just One More\.$/,
      (p, c) => `${p} 因「再來一張」抽到 ${zh(c)}。`,
    ],
    [
      /^(.+) must stay after Just One More\.$/,
      (p) => `${p} 抽完一張後須停牌。`,
    ],
    [
      /^(.+) flips (.+) \((\d+\/\d+)\)\.$/,
      (p, c, n) => `${p} 翻到 ${zh(c)}（${n}）。`,
    ],
    [
      /^(.+) is queued until (.+) finishes\.$/,
      (c, f) => `${zh(c)} 將於${zh(f)}後處理。`,
    ],
    [
      /^(.+)'s queued actions were discarded because they are no longer in play\.$/,
      (p) => `${p} 已退出本輪，棄掉待處理的行動牌。`,
    ],
    [/^(.+) steals (.+)\.$/, (p, c) => `${p} 偷取了 ${zh(c)}。`],
    [/^(.+) discards (.+)\.$/, (p, c) => `${p} 棄掉了 ${zh(c)}。`],
    [/^(.+) wins with (\d+) points\.$/, (p, n) => `${p} 以 ${n} 分勝出！`],
    [
      /^Tie at (\d+)\. Tiebreak round needed\.$/,
      (n) => `最高分 ${n} 分，須加賽決勝。`,
    ],
    [
      /^(.+)'s total score was set to (\d+)\.$/,
      (p, n) => `${p} 的總分已改為 ${n} 分。`,
    ],
  ];
  function message(text) {
    for (const [pattern, format] of events) {
      const match = pattern.exec(text);
      if (match) return format(...match.slice(1));
    }
    return zh(text);
  }
  window.Lucky7Chinese = { label: zh, message };
})();
