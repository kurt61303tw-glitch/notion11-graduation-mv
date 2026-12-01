/* ==========================================================================
   《我在島上漂流》歡樂 KTV 派對｜內嵌音樂 + 自動音量 + 四直欄 QR 同步留言牆
   ========================================================================== */

const VER = '?v=3';
const URL_PARAMS = new URLSearchParams(window.location.search);
const IS_MOBILE_MODE = URL_PARAMS.get('mode') === 'mobile';
const ROOM_ID = (URL_PARAMS.get('room') || 'notion11-grad-20261201-wall').replace(/[^a-zA-Z0-9_-]/g, '');
const NTFY_BASE = `https://ntfy.sh/${ROOM_ID}`;
const STORAGE_KEY = `notion11_wall_msgs_${ROOM_ID}`;

if (IS_MOBILE_MODE) {
  document.body.classList.add('is-mobile-mode');
}

// 1. 角色資料（已精細除殘影，加上 ?v=3 避免快取舊圖，各有獨立角度與動態方向）
const CHARACTERS = [
  {
    id: 'raymond', name: '雷蒙', role: '導師・思考脈絡引路人', team: '教學團隊',
    motion: 'motion-slash', poseSeq: [0, 1, 2, 1, 0, 7, 6, 7],
    raw: `assets/raw/raymond.jpg${VER}`,
    poses: Array.from({ length: 8 }, (_, i) => `assets/chars/raymond/pose_${i}.png${VER}`),
    special: `assets/chars/raymond/special.png${VER}`
  },
  {
    id: 'yuzu', name: '柚子', role: '暖心守候・早安金句', team: '教學團隊',
    motion: 'motion-arc', poseSeq: [0, 1, 0, 7, 0, 1, 2, 1],
    raw: `assets/raw/yuzu.jpg${VER}`,
    poses: Array.from({ length: 8 }, (_, i) => `assets/chars/yuzu/pose_${i}.png${VER}`)
  },
  {
    id: 'elf', name: '小精靈・柚子', role: '登記礦礦的溫暖雙手', team: '教學團隊',
    motion: 'motion-figure8', poseSeq: [0, 1, 2, 3, 4, 5, 6, 7],
    raw: `assets/raw/elf.jpg${VER}`,
    poses: Array.from({ length: 8 }, (_, i) => `assets/chars/elf/pose_${i}.png${VER}`)
  },
  {
    id: 'pig', name: '開運小豬', role: '第一小隊・助教與學員', team: '第一小隊',
    motion: 'motion-dash', poseSeq: [0, 7, 6, 5, 4, 3, 2, 1],
    raw: `assets/raw/pig.jpg${VER}`,
    poses: Array.from({ length: 8 }, (_, i) => `assets/chars/pig/pose_${i}.png${VER}`)
  },
  {
    id: 'cat', name: '龍捲貓', role: '第二小隊・助教與學員', team: '第二小隊',
    motion: 'motion-vortex', poseSeq: [0, 2, 4, 6, 1, 7, 0, 1],
    raw: `assets/raw/cat.jpg${VER}`,
    poses: Array.from({ length: 8 }, (_, i) => `assets/chars/cat/pose_${i}.png${VER}`)
  },
  {
    id: 'pikmin', name: '皮克敏', role: '第三小隊・助教與學員', team: '第三小隊',
    motion: 'motion-popup', poseSeq: [7, 0, 1, 2, 3, 4, 5, 6],
    raw: `assets/raw/pikmin.jpg${VER}`,
    poses: Array.from({ length: 8 }, (_, i) => `assets/chars/pikmin/pose_${i}.png${VER}`)
  }
];
const CHAR_MAP = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

// 預先將所有 48 張角色圖與特寫解碼進記憶體，避免切換角度與分鏡時卡頓閃爍
const PRELOADED_IMGS = [];
function preloadAllCharacterSprites() {
  CHARACTERS.forEach(c => {
    c.poses.forEach(src => {
      const im = new Image();
      im.src = src;
      if (im.decode) im.decode().catch(() => {});
      PRELOADED_IMGS.push(im);
    });
    if (c.special) {
      const sp = new Image();
      sp.src = c.special;
      if (sp.decode) sp.decode().catch(() => {});
      PRELOADED_IMGS.push(sp);
    }
  });
}
preloadAllCharacterSprites();

// 2. 完整歌詞時間軸（經實機錄影比對精準校正 +1.1s，依各句快慢節奏自然呈現跑馬燈速度）
const LYRICS = [
  { t: 0.0,   end: 11.8,  isBgm: true, bgmLabel: '🎸 前奏配樂', text: '2026.10.22 — 2026.12.01・第十一屆 Notion 訓練營' },
  // Verse 1（抒情中速）
  { t: 11.9,  end: 16.9,  text: '我們都曾有過 面對空白的沉重' },
  { t: 17.1,  end: 21.7,  text: '關聯迷路的痛 思路寫到頭痛' },
  { t: 22.3,  end: 26.9,  text: '還好有雷蒙點亮 思考需求的脈絡' },
  { t: 27.3,  end: 31.9,  text: '看見網狀學習 啟動下一個夢' },
  // Chorus 1（溫暖中速）
  { t: 32.9,  end: 36.9,  text: '也知道 柚子每～天～守候' },
  { t: 37.5,  end: 41.7,  text: '早安和金句 不曾停止溫柔' },
  { t: 42.5,  end: 46.9,  text: '小精靈 登記礦礦的雙手' },
  { t: 47.5,  end: 52.1,  text: '暖心陪伴著 旅程的每個角落' },
  // Verse 2（快節奏段落：跑馬燈自動跟著加快；尾句抒情放慢）
  { t: 53.1,  end: 55.7,  text: '我在島上漂流' },
  { t: 55.9,  end: 59.5,  text: '無助的時候是凱拉衝來救我' },
  { t: 59.9,  end: 62.5,  text: 'D.K. 耐心解惑' },
  { t: 62.9,  end: 65.6,  text: '講評裡點亮迭代靈感' },
  { t: 65.9,  end: 69.8,  text: '維尼熊深夜救援 繳交卡關的沉重' },
  { t: 70.1,  end: 75.3,  text: '履歷回饋溫柔 接住無助的心' },
  // Interlude 1
  { t: 75.4,  end: 97.5,  isBgm: true, bgmLabel: '🎹 間奏配樂', text: '歡樂 KTV 派對・第一、二、三小隊全員集結' },
  // Chorus 2
  { t: 97.6,  end: 102.6, text: '當我們一起走過 第二小隊的時候' },
  { t: 103.1, end: 107.9, text: '晉博細緻評語 給了前進的夢' },
  { t: 108.7, end: 113.3, text: '一直到 喵喵果指出盲點' },
  { t: 113.7, end: 118.3, text: '捲捲的批改 耐心伴我向前走' },
  // Verse 3（深情放慢）
  { t: 119.3, end: 121.8, text: '我在島上漂流' },
  { t: 121.9, end: 125.0, text: '漂流的盡頭就是助教的寬容' },
  { t: 125.3, end: 128.7, text: '你們眼底的溫柔' },
  { t: 129.1, end: 133.6, text: '在想放棄時給了寄託' },
  // Interlude 2
  { t: 133.7, end: 156.0, isBgm: true, bgmLabel: '🎸 間奏配樂', text: '翻開畢業紀念膠捲・每一份陪伴都值得永遠珍藏' },
  // Chorus 3
  { t: 156.1, end: 160.5, text: '過去種種優化的建議 乙放' },
  { t: 160.9, end: 165.5, text: '木瓜冷笑話和作品分享' },
  { t: 166.1, end: 170.9, text: '腰果幽默之中 陪我們走過' },
  { t: 171.3, end: 175.5, text: '栗栗的溫柔 回饋照步調' },
  // Chorus 4
  { t: 176.5, end: 179.0, text: '我在島上漂流' },
  { t: 179.1, end: 182.4, text: '漂流的盡頭 就是你們的寬容' },
  { t: 182.7, end: 186.1, text: '你們 眼底的溫柔' },
  { t: 186.7, end: 191.1, text: '也為我保留心的寄託' },
  // Outro（溫柔慢板收尾）
  { t: 191.9, end: 196.1, text: '有多少苦痛有你和我' },
  { t: 196.3, end: 200.9, text: '一起度過 一起承受' },
  { t: 201.9, end: 206.3, text: '有多少快樂有你和我' },
  { t: 206.6, end: 211.6, text: '一起享受 一起感動' },
  // Finale
  { t: 211.9, end: 229.1, isBgm: true, bgmLabel: '🎶 尾奏配樂', text: '結營不是終點，我們一定會再次相遇 ✨' }
];

const DEFAULT_LYRICS_TIMING = LYRICS.map(l => ({ t: l.t, end: l.end }));
const LYRICS_TIMING_KEY = 'notion11_custom_lyrics_timing_v1';
try {
  const savedTiming = JSON.parse(localStorage.getItem(LYRICS_TIMING_KEY) || 'null');
  if (Array.isArray(savedTiming) && savedTiming.length === LYRICS.length) {
    savedTiming.forEach((item, i) => {
      if (typeof item.t === 'number' && typeof item.end === 'number') {
        LYRICS[i].t = item.t;
        LYRICS[i].end = item.end;
      }
    });
  }
} catch {}

function saveCustomLyricsTiming() {
  try {
    localStorage.setItem(LYRICS_TIMING_KEY, JSON.stringify(LYRICS.map(l => ({ t: l.t, end: l.end }))));
  } catch {}
}

let sweepSpeedFactor = parseFloat(localStorage.getItem('notion11_sweep_speed_v2') || '1.22') || 1.22;

// 3. 清爽 MV 分鏡（無多餘人物氣泡）
const SCENES = [
  {
    id: 0, start: 0.0, num: 'SCENE 01', title: '登島序章・2026.10.22',
    role: 'OPENING', name: '第 11 屆 Notion 訓練營',
    render: () => `<div class="ensemble-stage">${CHARACTERS.map((c, i) => `
      <div class="char-actor ${c.motion}" style="animation-delay:${i * 0.08}s">
        <img class="spin-actor" data-char="${c.id}" src="${c.poses[0]}" alt="${c.name}" />
        <div class="char-label">${c.name}</div>
      </div>`).join('')}</div>`
  },
  {
    id: 1, start: 10.8, num: 'SCENE 02', title: '雷蒙・點亮思考脈絡',
    role: 'MENTOR', name: '雷蒙 Raymond',
    render: () => `<div style="display:flex;align-items:center;justify-content:center;gap:26px;">
      <div class="char-actor motion-slash">
        <img class="spin-actor" data-char="raymond" src="${CHAR_MAP.raymond.poses[0]}" alt="雷蒙" />
        <div class="char-label">⚡ 雷蒙</div>
      </div>
      <div class="char-actor motion-arc">
        <img src="${CHAR_MAP.raymond.special}" alt="雷蒙教學" style="width:190px;height:150px;" />
      </div>
    </div>`
  },
  {
    id: 2, start: 31.8, num: 'SCENE 03', title: '柚子與小精靈的溫柔守候',
    role: 'GUARDIANS', name: '柚子 & 小精靈',
    render: () => `<div style="display:flex;align-items:flex-end;justify-content:center;gap:32px;">
      <div class="char-actor motion-arc"><img class="spin-actor" data-char="yuzu" src="${CHAR_MAP.yuzu.poses[0]}" alt="柚子" /><div class="char-label">🍊 柚子</div></div>
      <div class="char-actor motion-figure8"><img class="spin-actor" data-char="elf" src="${CHAR_MAP.elf.poses[0]}" alt="小精靈" /><div class="char-label">✨ 小精靈</div></div>
    </div>`
  },
  {
    id: 3, start: 52.0, num: 'SCENE 04', title: '第一小隊・開運小豬',
    role: 'TEAM 01', name: '開運小豬',
    render: () => `<div class="char-actor motion-dash">
      <img class="spin-actor" data-char="pig" src="${CHAR_MAP.pig.poses[0]}" alt="開運小豬" />
      <div class="char-label">🐷 第一小隊・開運小豬</div>
    </div>`
  },
  {
    id: 4, start: 74.3, num: 'INTERLUDE 01', title: '三小隊 360° 旋轉派對秀',
    role: 'ALL TEAMS', name: '歡樂 KTV 派對',
    render: () => `<div class="triptych-grid">
      <div class="triptych-panel motion-dash"><img class="spin-actor" data-char="pig" src="${CHAR_MAP.pig.poses[0]}" /><div class="triptych-title">第一小隊・開運小豬</div></div>
      <div class="triptych-panel motion-vortex"><img class="spin-actor" data-char="cat" src="${CHAR_MAP.cat.poses[0]}" /><div class="triptych-title">第二小隊・龍捲貓</div></div>
      <div class="triptych-panel motion-popup"><img class="spin-actor" data-char="pikmin" src="${CHAR_MAP.pikmin.poses[0]}" /><div class="triptych-title">第三小隊・皮克敏</div></div>
    </div>`
  },
  {
    id: 5, start: 96.5, num: 'SCENE 05', title: '第二小隊・龍捲貓',
    role: 'TEAM 02', name: '龍捲貓',
    render: () => `<div class="char-actor motion-vortex">
      <img class="spin-actor" data-char="cat" src="${CHAR_MAP.cat.poses[0]}" alt="龍捲貓" />
      <div class="char-label">🐱 第二小隊・龍捲貓</div>
    </div>`
  },
  {
    id: 6, start: 118.2, num: 'SCENE 06', title: '漂流的盡頭・是助教的寬容',
    role: 'CLIMAX', name: '教學團隊致敬',
    render: () => `<div class="ensemble-stage">
      <div class="char-actor motion-slash"><img class="spin-actor" data-char="raymond" src="${CHAR_MAP.raymond.poses[0]}" /><div class="char-label">雷蒙</div></div>
      <div class="char-actor motion-arc"><img class="spin-actor" data-char="yuzu" src="${CHAR_MAP.yuzu.poses[0]}" /><div class="char-label">柚子</div></div>
      <div class="char-actor motion-figure8"><img class="spin-actor" data-char="elf" src="${CHAR_MAP.elf.poses[0]}" /><div class="char-label">小精靈</div></div>
    </div>`
  },
  {
    id: 7, start: 132.6, num: 'INTERLUDE 02', title: '畢業紀念膠捲・全員珍藏',
    role: 'MEMORIES', name: '2026.10.22 — 12.01',
    render: () => {
      const cards = CHARACTERS.map(c => `<div class="polaroid-card"><img src="${c.raw}" /><div class="polaroid-cap">${c.name}</div></div>`).join('');
      return `<div class="polaroid-strip"><div class="polaroid-track">${cards}${cards}</div></div>`;
    }
  },
  {
    id: 8, start: 155.0, num: 'SCENE 07', title: '第三小隊・皮克敏',
    role: 'TEAM 03', name: '皮克敏',
    render: () => `<div class="char-actor motion-popup">
      <img class="spin-actor" data-char="pikmin" src="${CHAR_MAP.pikmin.poses[0]}" alt="皮克敏" />
      <div class="char-label">🌱 第三小隊・皮克敏</div>
    </div>`
  },
  {
    id: 9, start: 175.4, num: 'SCENE 08', title: '全體畢業大合唱',
    role: 'GRAND CHORUS', name: '一起承受・一起感動',
    render: () => `<div class="ensemble-stage">${CHARACTERS.map((c, i) => `
      <div class="char-actor ${c.motion}" style="animation-delay:${i * 0.08}s">
        <img class="spin-actor" data-char="${c.id}" src="${c.poses[0]}" alt="${c.name}" />
        <div class="char-label">${c.name}</div>
      </div>`).join('')}</div>`
  },
  {
    id: 10, start: 210.8, num: 'FINALE', title: '結營不是終點・約定再相遇',
    role: 'GRADUATION', name: '2026.12.01 畢業快樂',
    render: () => `<div class="finale-card">
      <h2 class="finale-headline">🎓 第十一屆 Notion 訓練營・結營快樂！</h2>
      <div class="finale-divider"></div>
      <p class="finale-bridge">這座島嶼的故事暫告一段落，但我們的連結不會斷線。</p>
      <div class="finale-quote-box">
        <span class="finale-quote-text">「大家結營之後，我們一定還會在更美好的地方，再次相遇！」</span>
      </div>
    </div>`
  }
];

// ==========================================================================
// 4. 四直欄即時同步留言牆 + 報到登入名單（完全無預設假資料，100% 由真人填寫）
// ==========================================================================
const MEMBERS_KEY = `notion11_wall_members_${ROOM_ID}`;
let wallMessages = [];
let checkedInMembers = { team1: [], team2: [], team3: [], faculty: [] };
const seenIds = new Set();

function loadStoredMessages() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : [];
    saved.forEach(m => {
      if (m && m.id && !seenIds.has(m.id)) {
        seenIds.add(m.id);
        wallMessages.push(m);
      }
    });
  } catch {}
  try {
    const mraw = localStorage.getItem(MEMBERS_KEY);
    if (mraw) {
      const parsed = JSON.parse(mraw);
      ['team1', 'team2', 'team3', 'faculty'].forEach(t => {
        if (Array.isArray(parsed[t])) checkedInMembers[t] = parsed[t];
      });
    }
  } catch {}
}

function saveMessagesToLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wallMessages));
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(checkedInMembers));
  } catch {}
}

function getTaipeiDateTime() {
  try {
    const parts = new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(new Date());
    const get = t => parts.find(p => p.type === t)?.value || '';
    return `${get('year')}/${get('month')}/${get('day')} ${get('hour')}:${get('minute')}`;
  } catch {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

function registerMemberCheckin(team, name) {
  const cleanTeam = ['team1', 'team2', 'team3', 'faculty'].includes(team) ? team : 'team1';
  const cleanName = String(name || '').trim().slice(0, 20);
  if (!cleanName) return false;
  if (!checkedInMembers[cleanTeam].includes(cleanName)) {
    checkedInMembers[cleanTeam].push(cleanName);
    saveMessagesToLocal();
    renderWallColumns();
    return true;
  }
  return false;
}

function renderWallColumns(freshId = null) {
  const teams = ['team1', 'team2', 'team3', 'faculty'];
  const teamLabels = {
    team1: '第一小隊・開運小豬',
    team2: '第二小隊・龍捲貓',
    team3: '第三小隊・皮克敏',
    faculty: '教學團隊'
  };
  let totalOnline = 0;

  teams.forEach(team => {
    const members = checkedInMembers[team] || [];
    totalOnline += members.length;
    const list = wallMessages.filter(m => m.team === team);

    const pillsHtml = members.length > 0
      ? members.map(n => `<span class="member-pill">● ${escapeHtml(n)}</span>`).join('')
      : `<span class="member-empty">等待成員掃碼報到…</span>`;

    // 更新首頁報到名單
    const introMembersEl = document.getElementById(`intro-members-${team}`);
    const introCntEl = document.getElementById(`intro-cnt-${team}`);
    if (introMembersEl) introMembersEl.innerHTML = pillsHtml;
    if (introCntEl) introCntEl.textContent = `${members.length} 人`;

    // 更新彈窗報到名單
    const mRosterEl = document.getElementById(`mroster-members-${team}`);
    const mRosterCnt = document.getElementById(`mroster-cnt-${team}`);
    if (mRosterEl) mRosterEl.innerHTML = pillsHtml;
    if (mRosterCnt) mRosterCnt.textContent = `${members.length} 人`;

    // 更新主舞台四直欄表頭成員名單與則數
    const colMembersEl = document.getElementById(`members-${team}`);
    const counter = document.getElementById(`count-${team}`);
    if (colMembersEl) colMembersEl.innerHTML = pillsHtml;
    if (counter) counter.textContent = `${members.length} 人｜${list.length} 則`;

    // 更新由下往上爬升留言軌道
    const track = document.getElementById(`track-${team}`);
    if (!track) return;

    if (list.length === 0) {
      track.style.paddingTop = '0';
      track.style.paddingBottom = '0';
      track.innerHTML = `<div class="empty-wall-hint">尚無${teamLabels[team]}留言<br />請掃描 QR Code 或點「✍️ 現場留言」填寫！</div>`;
      return;
    }

    // 上下留白讓留言可由下往上平順爬升，同時右側拉桿可自由上下捲動閱讀所有內容
    track.style.paddingTop = '65%';
    track.style.paddingBottom = '65%';

    track.innerHTML = list.map(m => `
      <div class="msg-card ${m.id === freshId ? 'fresh' : ''}">
        <div class="msg-author">
          <span>${escapeHtml(m.name)}</span>
          <span class="msg-time">${escapeHtml(m.time || '')}</span>
        </div>
        <div class="msg-body">${escapeHtml(m.text)}</div>
      </div>
    `).join('');
  });

  const totalEl = document.getElementById('intro-total-online');
  if (totalEl) totalEl.textContent = `總計 ${totalOnline} 人已報到`;
  const topCntEl = document.getElementById('top-roster-cnt');
  if (topCntEl) topCntEl.textContent = String(totalOnline);
  const modalTotalEl = document.getElementById('modal-roster-total');
  if (modalTotalEl) modalTotalEl.textContent = `總計 ${totalOnline} 人`;

  refreshQuickUserSelectors();
}

function splitNameAndId(fullName) {
  const s = String(fullName || '').trim();
  if (s.includes('#')) {
    const idx = s.lastIndexOf('#');
    return { name: s.slice(0, idx), id: s.slice(idx + 1) };
  }
  return { name: '', id: s };
}

function saveLastUser(team, fullName) {
  try {
    localStorage.setItem('notion11_last_user', JSON.stringify({ team, fullName }));
  } catch {}
}

function fillFormWithUser(prefix, team, fullName) {
  const { name, id } = splitNameAndId(fullName);
  const nameEl = document.getElementById(`${prefix}-name`);
  const idEl = document.getElementById(`${prefix}-id`);
  if (nameEl) nameEl.value = name;
  if (idEl) idEl.value = id;
  const grid = document.getElementById(`${prefix}-team-grid`);
  if (grid) {
    grid.querySelectorAll('.team-opt').forEach(btn => {
      if (btn.dataset.team === team) btn.click();
    });
  }
}

function refreshQuickUserSelectors() {
  const teamShort = { team1: '一隊', team2: '二隊', team3: '三隊', faculty: '教學團' };
  const all = [];
  ['team1', 'team2', 'team3', 'faculty'].forEach(team => {
    (checkedInMembers[team] || []).forEach(name => all.push({ team, name }));
  });

  const optsHtml = all.map(it =>
    `<option value="${escapeHtml(it.team)}|${escapeHtml(it.name)}">[${teamShort[it.team]}] ${escapeHtml(it.name)}</option>`
  ).join('');

  const map = [
    ['intro-quick-user', '⚡ 已登入過？選擇之前的名稱快速留言…'],
    ['desk-quick-user', '— 直接從已報到名單選擇 —'],
    ['mob-quick-user', '— 點此選擇之前報到過的名稱 —']
  ];
  map.forEach(([id, placeholder]) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = `<option value="">${placeholder}</option>${optsHtml}`;
    if (prev) sel.value = prev;
  });

  // 讓大廳已報到名字標籤可直接點擊帶入留言
  ['team1', 'team2', 'team3', 'faculty'].forEach(team => {
    const wrap = document.getElementById(`intro-members-${team}`);
    if (!wrap) return;
    wrap.querySelectorAll('.member-pill').forEach(pill => {
      pill.style.cursor = 'pointer';
      pill.title = '點我直接用此名稱留言';
      pill.onclick = () => {
        const clean = pill.textContent.replace(/^●\s*/, '').trim();
        fillFormWithUser('desk', team, clean);
        saveLastUser(team, clean);
        document.getElementById('modal-write').classList.add('open');
      };
    });
  });
}

function formatNameAndId(rawName, rawId) {
  const n = String(rawName || '').trim();
  const id = String(rawId || '').trim();
  // 只要姓名或學號任一欄有輸入數字就給過！
  if (!/\d/.test(n) && !/\d/.test(id)) return null;
  if (n && id) return n.includes('#') ? n : `${n}#${id}`;
  if (id) return `#${id}`;
  return n;
}

function applyMemberRename(oldTeam, oldName, newTeam, newName) {
  if (!oldName || !newName) return;
  if (checkedInMembers[oldTeam]) {
    checkedInMembers[oldTeam] = checkedInMembers[oldTeam].filter(x => x !== oldName);
  }
  if (!checkedInMembers[newTeam]) checkedInMembers[newTeam] = [];
  if (!checkedInMembers[newTeam].includes(newName)) {
    checkedInMembers[newTeam].push(newName);
  }
  wallMessages.forEach(m => {
    if (m.team === oldTeam && m.name === oldName) {
      m.team = newTeam;
      m.name = newName;
    }
  });
  saveMessagesToLocal();
  renderWallColumns();
}

function addIncomingMessage(msg, isFresh = true) {
  if (!msg) return;
  if (msg.type === 'rename') {
    applyMemberRename(msg.oldTeam, msg.oldName, msg.newTeam, msg.newName);
    return;
  }
  if (msg.type === 'delete_msg' && msg.targetId) {
    wallMessages = wallMessages.filter(m => m.id !== msg.targetId);
    seenIds.add(msg.targetId);
    saveMessagesToLocal();
    renderWallColumns();
    renderManagePanel();
    return;
  }
  if (msg.type === 'delete_member' && msg.team && msg.name) {
    if (checkedInMembers[msg.team]) {
      checkedInMembers[msg.team] = checkedInMembers[msg.team].filter(n => n !== msg.name);
    }
    saveMessagesToLocal();
    renderWallColumns();
    renderManagePanel();
    return;
  }
  if (!msg.name) return;
  const team = ['team1', 'team2', 'team3', 'faculty'].includes(msg.team) ? msg.team : 'team1';
  registerMemberCheckin(team, msg.name);

  if (msg.type === 'checkin' || !msg.text) return;

  const id = msg.id || `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (seenIds.has(id)) return;
  seenIds.add(id);

  wallMessages.push({
    id,
    team,
    name: String(msg.name).slice(0, 24),
    text: String(msg.text).slice(0, 160),
    time: msg.time || getTaipeiDateTime()
  });
  saveMessagesToLocal();
  renderWallColumns(isFresh ? id : null);
  if (isFresh && !IS_MOBILE_MODE) burstConfetti(35);
}

// 跨分頁即時同步 (BroadcastChannel) + 跨手機雲端即時同步 (ntfy.sh SSE)
let bc = null;
try {
  bc = new BroadcastChannel(`notion11_channel_${ROOM_ID}`);
  bc.onmessage = e => {
    if (e.data && e.data.type === 'wall_msg') addIncomingMessage(e.data.payload, true);
  };
} catch {}

async function publishEvent(team, name, text = '', type = 'msg') {
  const payload = {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    team,
    name: name.trim(),
    text: text.trim(),
    time: getTaipeiDateTime()
  };

  addIncomingMessage(payload, true);
  if (bc) bc.postMessage({ type: 'wall_msg', payload });

  try {
    await fetch(NTFY_BASE, { method: 'POST', body: JSON.stringify(payload) });
    return true;
  } catch {
    return false;
  }
}

async function publishMessage(team, name, text) {
  return publishEvent(team, name, text, 'msg');
}

function connectCloudSync() {
  const statusEl = document.getElementById('sync-status');

  // 先拉取最近 24 小時內的歷史留言與報到名單（手機端也拉取，方便改名字）
  fetch(`${NTFY_BASE}/json?poll=1&since=24h`).then(r => r.text()).then(txt => {
    txt.split('\n').forEach(line => {
      if (!line.trim()) return;
      try {
        const evt = JSON.parse(line);
        if (evt.event === 'message' && evt.message) {
          addIncomingMessage(JSON.parse(evt.message), false);
        }
      } catch {}
    });
  }).catch(() => {});

  if (IS_MOBILE_MODE || !statusEl) return;

  // 開啟即時 SSE 推播接收手機留言
  try {
    const es = new EventSource(`${NTFY_BASE}/sse`);
    es.onopen = () => { statusEl.textContent = '● 雲端同步已連線'; };
    es.onmessage = e => {
      try {
        const evt = JSON.parse(e.data);
        if (evt.message) addIncomingMessage(JSON.parse(evt.message), true);
      } catch {}
    };
    es.onerror = () => { statusEl.textContent = '● 本機模式（無網路時自動備援）'; };
  } catch {
    statusEl.textContent = '● 本機同步模式';
  }
}

// ==========================================================================
// 5. 內嵌音樂播放引擎 + 自動柔和調整大小聲
// ==========================================================================
const audio = document.getElementById('bg-audio');
const volBar = document.getElementById('vol-bar');
const audioStatus = document.getElementById('audio-status');
const btnPlay = document.getElementById('btn-play');
const btnAutoVol = document.getElementById('btn-auto-vol');

let baseVolume = 1.0;
let autoVolumeEnabled = false;

// 將真正內嵌的 Base64 音樂注入 <audio>（保證雙擊開啟 100% 有聲音，並預設自動重複循環播放！）
if (window.EMBEDDED_SONG_DATA_URI) {
  audio.src = window.EMBEDDED_SONG_DATA_URI;
} else {
  audio.src = 'assets/song.mp3';
}
audio.loop = true;
audio.volume = baseVolume;
audio.muted = false;

audio.addEventListener('ended', () => {
  currentSceneId = -1;
  currentLyricIdx = -1;
  audio.currentTime = 0;
  audio.play().catch(() => {});
});

function applyAutoVolume(t, dur) {
  if (!autoVolumeEnabled) {
    audio.volume = baseVolume;
    audioStatus.textContent = `音量 ${Math.round(baseVolume * 100)}%`;
    return;
  }
  let factor = 0.96;
  if (t < 2.5) {
    // 前奏從 85% 順滑推升至 100%，一開始就有清楚音量
    factor = 0.85 + (t / 2.5) * 0.15;
  } else if (dur > 10 && t > dur - 6) {
    // 結尾最後 6 秒柔和淡出
    factor = Math.max(0.25, ((dur - t) / 6) * 0.95);
  } else {
    factor = 1.0;
  }
  const target = Math.min(1, Math.max(0, baseVolume * factor));
  audio.volume = target;
  audioStatus.textContent = `自動音量 ${Math.round(target * 100)}%`;
}

function playAudio() {
  audio.muted = false;
  audio.play().then(() => {
    btnPlay.textContent = '⏸ 暫停音樂';
  }).catch(() => {
    btnPlay.textContent = '▶ 點此播放音樂';
  });
}

// ==========================================================================
// 6. MV 渲染、KTV 同步與 Canvas 家庭教師火焰粒子
// ==========================================================================
const seekBar = document.getElementById('seek-bar');
const timeCurrent = document.getElementById('time-current');
const timeTotal = document.getElementById('time-total');
const visualArena = document.getElementById('visual-arena');
const sceneNum = document.getElementById('scene-num');
const sceneTitle = document.getElementById('scene-title');
const calloutRole = document.getElementById('callout-role');
const calloutName = document.getElementById('callout-name');
const lyricBase = document.getElementById('lyric-base');
const lyricFill = document.getElementById('lyric-fill');
const lyricNext = document.getElementById('lyric-next');
const transitionWipe = document.getElementById('transition-wipe');
const offsetDisplay = document.getElementById('offset-display');

let currentSceneId = -1;
let currentLyricIdx = -1;
let lyricOffset = parseFloat(localStorage.getItem('notion11_lyric_offset_v3') || '0.0') || 0.0;
let spinTick = 0;
let displayedLyricPct = 0;
let lastLyricFrameNow = performance.now();

// 60FPS 高精度音訊時鐘補間（解決瀏覽器 audio.currentTime 每 200ms 才跳動一次導致快歌卡頓、突然追上的問題）
let syncAnchorAudioT = 0;
let syncAnchorPerf = performance.now();

function resetAudioClockAnchor() {
  syncAnchorAudioT = audio.currentTime || 0;
  syncAnchorPerf = performance.now();
}

audio.addEventListener('play', resetAudioClockAnchor);
audio.addEventListener('seeked', resetAudioClockAnchor);
audio.addEventListener('timeupdate', resetAudioClockAnchor);

function getSmoothAudioTime(now) {
  const raw = audio.currentTime || 0;
  if (audio.paused || audio.ended) {
    syncAnchorAudioT = raw;
    syncAnchorPerf = now;
    return raw;
  }
  if (Math.abs(raw - syncAnchorAudioT) > 0.001) {
    syncAnchorAudioT = raw;
    syncAnchorPerf = now;
  }
  const elapsed = Math.min(0.28, Math.max(0, (now - syncAnchorPerf) / 1000));
  return syncAnchorAudioT + elapsed * (audio.playbackRate || 1);
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

let sceneSwapTimer = null;
function renderScene(scene) {
  if (currentSceneId === scene.id) return;
  const isFirst = currentSceneId === -1;
  currentSceneId = scene.id;

  const applyContent = () => {
    sceneNum.textContent = scene.num;
    sceneTitle.textContent = scene.title;
    calloutRole.textContent = scene.role;
    calloutName.textContent = scene.name;
    visualArena.innerHTML = scene.render();
    visualArena.classList.remove('fading');
    if (scene.id === 4 || scene.id === 9 || scene.id === 10) burstConfetti(55);
  };

  if (sceneSwapTimer) clearTimeout(sceneSwapTimer);
  if (isFirst) {
    applyContent();
  } else {
    visualArena.classList.add('fading');
    sceneSwapTimer = setTimeout(applyContent, 240);
  }
}

setInterval(() => {
  if (IS_MOBILE_MODE) return;
  spinTick++;
  document.querySelectorAll('.spin-actor').forEach((img, idx) => {
    const c = CHAR_MAP[img.dataset.char];
    if (!c) return;
    const nextSrc = c.poses[c.poseSeq[(spinTick + idx) % c.poseSeq.length]];
    if (img.getAttribute('src') !== nextSrc) img.src = nextSrc;
  });
  document.querySelectorAll('.gallery-spin').forEach(img => {
    const c = CHAR_MAP[img.dataset.char];
    if (c) img.src = c.poses[spinTick % 8];
  });
}, 420);

let isSeeking = false;
let lastFmtCurrent = '';
let lastFmtTotal = '';
function updateSync(now = performance.now()) {
  if (IS_MOBILE_MODE) return;
  const rawT = getSmoothAudioTime(now);
  const dur = (!isNaN(audio.duration) && audio.duration > 0) ? audio.duration : 229.07;
  const t = Math.max(0, rawT + lyricOffset);

  if (!audio.paused) applyAutoVolume(rawT, dur);

  seekBar.max = dur;
  if (!isSeeking) seekBar.value = rawT;
  const curStr = fmtTime(rawT);
  if (curStr !== lastFmtCurrent) { lastFmtCurrent = curStr; timeCurrent.textContent = curStr; }
  const totStr = fmtTime(dur);
  if (totStr !== lastFmtTotal) { lastFmtTotal = totStr; timeTotal.textContent = totStr; }

  let activeScene = SCENES[0];
  for (let i = SCENES.length - 1; i >= 0; i--) {
    if (t >= SCENES[i].start) { activeScene = SCENES[i]; break; }
  }
  renderScene(activeScene);

  let idx = 0;
  for (let i = LYRICS.length - 1; i >= 0; i--) {
    if (t >= LYRICS[i].t) { idx = i; break; }
  }
  const cur = LYRICS[idx];
  const nxt = LYRICS[idx + 1];
  const lyricWrap = document.querySelector('.lyric-line-main');
  const dtLyric = Math.min(0.05, Math.max(0.001, (now - lastLyricFrameNow) / 1000));
  lastLyricFrameNow = now;

  if (idx !== currentLyricIdx) {
    currentLyricIdx = idx;
    displayedLyricPct = 0;
    if (cur.isBgm) {
      if (lyricWrap) {
        lyricWrap.style.background = 'transparent';
        lyricWrap.style.setProperty('--pct', '0%');
      }
      if (lyricFill) lyricFill.style.display = 'none';
      lyricBase.innerHTML = `<span class="bgm-caption"><span class="bgm-tag">${escapeHtml(cur.bgmLabel || '🎵 配樂')}</span><span>${escapeHtml(cur.text)}</span></span>`;
    } else {
      if (lyricWrap) lyricWrap.style.background = '';
      if (lyricFill) {
        lyricFill.style.display = '';
        lyricFill.textContent = cur.text;
      }
      lyricBase.textContent = cur.text;
    }
    const nxtLabel = nxt ? (nxt.isBgm ? `即將進入：${nxt.bgmLabel}` : `下一句歌詞：${nxt.text}`) : '✨ 2026.12.01・第十一屆 Notion 訓練營結營快樂 ✨';
    lyricNext.textContent = nxtLabel;
    document.querySelectorAll('.lyrics-row').forEach(r => r.classList.toggle('current', Number(r.dataset.idx) === idx));
  }

  if (cur.isBgm) return;

  // 全程 60FPS 絲滑連續推進，並支援全域光掃速度倍率與單句快慢微調
  const lineDur = Math.max(0.4, (cur.end - cur.t) / sweepSpeedFactor);
  const ratio = Math.min(1, Math.max(0, (t - cur.t) / lineDur));
  const pctStr = `${(ratio * 100).toFixed(2)}%`;
  if (lyricWrap) {
    lyricWrap.style.setProperty('--pct', pctStr);
    lyricWrap.style.setProperty('--pct-ratio', ratio.toFixed(4));
  }
  if (lyricFill) lyricFill.style.setProperty('--pct', pctStr);
}

// Canvas 固定視覺背景（不自動輪播變色；如需更換季節可由右下角手動點選）
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
let currentSeason = 'spring';

function applySeason(season) {
  currentSeason = SEASON_ORDER.includes(season) ? season : 'spring';
  document.body.classList.remove('season-spring', 'season-summer', 'season-autumn', 'season-winter');
  document.body.classList.add(`season-${currentSeason}`);
  document.querySelectorAll('.season-btn[data-season]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.season === currentSeason);
  });
}

document.querySelectorAll('.season-btn[data-season]').forEach(btn => {
  btn.addEventListener('click', () => applySeason(btn.dataset.season));
});

applySeason('spring');

const canvas = document.getElementById('fx-canvas');
const ctx = canvas.getContext('2d');
let W = (canvas.width = window.innerWidth);
let H = (canvas.height = window.innerHeight);
window.addEventListener('resize', () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; });

const natureParticles = Array.from({ length: 34 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  size: 4 + Math.random() * 6,
  vy: 0.45 + Math.random() * 0.95,
  vx: -0.35 + Math.random() * 0.7,
  rot: Math.random() * Math.PI * 2,
  vrot: (Math.random() - 0.5) * 0.025,
  phase: Math.random() * Math.PI * 2,
  alpha: 0.35 + Math.random() * 0.48,
  tint: Math.random()
}));
const confettiParticles = [];

function burstConfetti(count = 60) {
  const colors = ['#38bdf8', '#f472b6', '#34d399', '#c084fc', '#fde68a', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
    const speed = 5 + Math.random() * 10;
    confettiParticles.push({
      x: W * (0.2 + Math.random() * 0.6), y: H * 0.55,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
      w: 6 + Math.random() * 5, h: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.25,
      color: colors[i % colors.length], life: 1.0
    });
  }
}

function drawCanvas(now) {
  ctx.clearRect(0, 0, W, H);

  // 遠方自然山巒／海灣剪影（柔和畢業旅行風景氛圍）
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 40; x += 40) {
    const hill = Math.sin(x * 0.0032 + 0.8) * 34 + Math.cos(x * 0.0075) * 18;
    ctx.lineTo(x, H - 72 - hill);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = currentSeason === 'spring'
    ? 'rgba(30, 27, 56, 0.32)'
    : currentSeason === 'summer'
    ? 'rgba(8, 36, 56, 0.36)'
    : currentSeason === 'autumn'
    ? 'rgba(42, 22, 30, 0.36)'
    : 'rgba(18, 34, 54, 0.36)';
  ctx.fill();
  ctx.restore();

  // 四季自然飄落粒子
  natureParticles.forEach(p => {
    if (currentSeason === 'spring') {
      // 🌸 春・自然櫻花花瓣飄落
      p.y += p.vy * 0.85;
      p.x += Math.sin(now * 0.0012 + p.phase) * 0.85 + 0.3;
      p.rot += p.vrot;
      if (p.y > H + 20) { p.y = -20; p.x = Math.random() * W; }
      if (p.x > W + 20) p.x = -20;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.62 + 0.32 * Math.sin(now * 0.002 + p.phase));
      ctx.fillStyle = p.tint > 0.45
        ? `rgba(255, 209, 226, ${p.alpha})`
        : `rgba(255, 236, 244, ${p.alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.6, p.size * 0.8, p.size * 0.7, 0, p.size);
      ctx.bezierCurveTo(-p.size * 0.8, p.size * 0.7, -p.size * 0.9, -p.size * 0.6, 0, -p.size);
      ctx.fill();
      ctx.restore();
    } else if (currentSeason === 'summer') {
      // 🌊 夏・柔和海風螢火蟲與星光微點（輕量高效渲染，不卡頓）
      p.y -= p.vy * 0.35;
      p.x += Math.sin(now * 0.0015 + p.phase) * 0.7;
      if (p.y < -20) { p.y = H + 20; p.x = Math.random() * W; }
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.003 + p.phase);
      const r = p.size * 0.62;
      ctx.fillStyle = p.tint > 0.5
        ? `rgba(153, 246, 228, ${p.alpha * pulse})`
        : `rgba(186, 230, 253, ${p.alpha * pulse})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (currentSeason === 'autumn') {
      // 🍁 秋・溫柔楓紅落葉旋落
      p.y += p.vy * 0.95;
      p.x += Math.sin(now * 0.0014 + p.phase) * 1.1 + 0.35;
      p.rot += p.vrot * 1.4;
      if (p.y > H + 20) { p.y = -20; p.x = Math.random() * W; }
      if (p.x > W + 20) p.x = -20;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.tint > 0.5
        ? `rgba(248, 113, 113, ${p.alpha * 0.88})`
        : `rgba(251, 146, 100, ${p.alpha * 0.85})`;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.2);
      ctx.quadraticCurveTo(p.size * 0.95, 0, 0, p.size * 1.2);
      ctx.quadraticCurveTo(-p.size * 0.95, 0, 0, -p.size * 1.2);
      ctx.fill();
      ctx.restore();
    } else {
      // ❄️ 冬・靜謐柔和初雪緩慢飄落（輕量高效渲染）
      p.y += p.vy * 0.62;
      p.x += Math.sin(now * 0.001 + p.phase) * 0.6;
      if (p.y > H + 20) { p.y = -20; p.x = Math.random() * W; }
      ctx.fillStyle = `rgba(240, 249, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 彩帶
  for (let i = confettiParticles.length - 1; i >= 0; i--) {
    const c = confettiParticles[i];
    c.x += c.vx; c.y += c.vy; c.vy += 0.22; c.rot += c.vrot; c.life -= 0.009;
    if (c.life <= 0 || c.y > H + 30) { confettiParticles.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = c.life;
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }

  updateSync(now);
  autoScrollWallColumns(now);
  requestAnimationFrame(drawCanvas);
}

// ==========================================================================
// 7. QR Code 與表單事件綁定（電腦大螢幕 + 手機掃碼版）
// ==========================================================================
function buildMobileUrl(customBase = '') {
  const savedUrl = localStorage.getItem('notion11_public_url') || '';
  const base = (customBase || (window.location.protocol.startsWith('http') ? window.location.href.split('?')[0] : savedUrl) || window.location.href.split('?')[0]).trim();
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}mode=mobile&room=${encodeURIComponent(ROOM_ID)}`;
}

function updateQrDisplay(customBase = '') {
  if (customBase && customBase.trim().startsWith('http')) {
    localStorage.setItem('notion11_public_url', customBase.trim());
  }
  const qrImg = document.getElementById('qr-img');
  const introQrImg = document.getElementById('intro-qr-img');
  const qrInput = document.getElementById('qr-url-input');
  const introQrInput = document.getElementById('intro-qr-url');
  const introQrStatus = document.getElementById('intro-qr-status');

  const targetUrl = buildMobileUrl(customBase);
  const displayBase = targetUrl.split('?')[0];
  if (qrInput) qrInput.value = displayBase.startsWith('http') ? displayBase : '';
  if (introQrInput) introQrInput.value = displayBase.startsWith('http') ? displayBase : '';

  if (introQrStatus) {
    if (displayBase.startsWith('http')) {
      introQrStatus.style.color = '#6ee7b7';
      introQrStatus.textContent = '✅ 已就緒！手機掃碼即可直接進入報到';
    } else {
      introQrStatus.style.color = '#fca5a5';
      introQrStatus.textContent = '⚠️ 本機檔無法被手機掃描，請將本頁上傳 Netlify Drop 後於下方貼上 https:// 網址';
    }
  }

  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(targetUrl)}`;
  if (qrImg) qrImg.src = qrApiUrl;
  if (introQrImg) introQrImg.src = qrApiUrl;
  return targetUrl;
}

function bindTeamRadio(gridId) {
  let selected = 'team1';
  const grid = document.getElementById(gridId);
  if (!grid) return () => selected;
  grid.querySelectorAll('.team-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      grid.querySelectorAll('.team-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selected = btn.dataset.team;
    });
  });
  return () => selected;
}

const getDeskTeam = bindTeamRadio('desk-team-grid');
const getMobTeam = bindTeamRadio('mob-team-grid');
const getEditTeam = bindTeamRadio('edit-team-grid');

// 大廳、電腦端、手機端快速選擇之前登入過的名稱
document.getElementById('btn-intro-quick-msg')?.addEventListener('click', () => {
  const val = document.getElementById('intro-quick-user')?.value || '';
  if (!val) {
    alert('請先從下拉選單選擇一個已報到的名稱，或直接點右側名單上的名字喔！');
    return;
  }
  const [team, ...rest] = val.split('|');
  const fullName = rest.join('|');
  fillFormWithUser('desk', team, fullName);
  saveLastUser(team, fullName);
  document.getElementById('modal-write').classList.add('open');
});

document.getElementById('desk-quick-user')?.addEventListener('change', e => {
  if (!e.target.value) return;
  const [team, ...rest] = e.target.value.split('|');
  fillFormWithUser('desk', team, rest.join('|'));
});

document.getElementById('mob-quick-user')?.addEventListener('change', e => {
  if (!e.target.value) return;
  const [team, ...rest] = e.target.value.split('|');
  fillFormWithUser('mob', team, rest.join('|'));
});

// 電腦端送出留言
document.getElementById('btn-desk-submit')?.addEventListener('click', async () => {
  const nameEl = document.getElementById('desk-name');
  const idEl = document.getElementById('desk-id');
  const msgEl = document.getElementById('desk-msg');
  const fullName = formatNameAndId(nameEl.value, idEl?.value);
  if (!fullName || !msgEl.value.trim()) {
    alert('請確認學號有輸入數字（例如：000），並填寫留言內容喔！');
    return;
  }
  const chosenTeam = getDeskTeam();
  saveLastUser(chosenTeam, fullName);
  await publishMessage(chosenTeam, fullName, msgEl.value);
  msgEl.value = '';
  document.getElementById('modal-write').classList.remove('open');
});

// 手機掃碼端：先報到登入按鈕 + 送出留言按鈕
document.getElementById('btn-mob-checkin')?.addEventListener('click', async () => {
  const nameEl = document.getElementById('mob-name');
  const idEl = document.getElementById('mob-id');
  const fb = document.getElementById('mob-feedback');
  const fullName = formatNameAndId(nameEl.value, idEl?.value);
  if (!fullName) {
    fb.style.color = '#fb7185';
    fb.textContent = '請至少在學號欄位輸入數字（例如：000）喔！';
    return;
  }
  const chosenTeam = getMobTeam();
  saveLastUser(chosenTeam, fullName);
  fb.style.color = '#7dd3fc';
  fb.textContent = '報到登入中…';
  await publishEvent(chosenTeam, fullName, '', 'checkin');
  fb.style.color = '#6ee7b7';
  fb.textContent = `✅ 報到成功！「${fullName}」已顯示在大螢幕名單中（若打錯可從右上角更改）`;
});

document.getElementById('btn-mob-submit')?.addEventListener('click', async () => {
  const nameEl = document.getElementById('mob-name');
  const idEl = document.getElementById('mob-id');
  const msgEl = document.getElementById('mob-msg');
  const fb = document.getElementById('mob-feedback');
  const fullName = formatNameAndId(nameEl.value, idEl?.value);
  if (!fullName || !msgEl.value.trim()) {
    fb.style.color = '#fb7185';
    fb.textContent = '請確認學號有輸入數字（例如：000），並填寫想說的話喔！';
    return;
  }
  const chosenTeam = getMobTeam();
  saveLastUser(chosenTeam, fullName);
  fb.style.color = '#7dd3fc';
  fb.textContent = '傳送同步中…';
  await publishMessage(chosenTeam, fullName, msgEl.value);
  msgEl.value = '';
  fb.style.color = '#6ee7b7';
  fb.textContent = '✅ 已同步登上大螢幕對應直欄！你可以繼續再留一則喔～';
});

// ==========================================================================
// 右上角：尋找名字並更改報到資料
// ==========================================================================
let editingTarget = null;

function renderEditMemberList(keyword = '') {
  const box = document.getElementById('edit-member-list');
  if (!box) return;
  const kw = keyword.trim().toLowerCase();
  const teamNames = { team1: '一隊', team2: '二隊', team3: '三隊', faculty: '教學團' };
  const items = [];
  ['team1', 'team2', 'team3', 'faculty'].forEach(team => {
    (checkedInMembers[team] || []).forEach(name => {
      if (!kw || name.toLowerCase().includes(kw)) {
        items.push({ team, name });
      }
    });
  });

  if (items.length === 0) {
    box.innerHTML = `<span style="color:var(--text-muted);font-size:0.84rem;">目前尚無符合的報到名單（請先報到或清除搜尋字）。</span>`;
    return;
  }

  box.innerHTML = items.map(it => `
    <button type="button" class="mini-btn edit-pick-btn" data-team="${it.team}" data-name="${escapeHtml(it.name)}">
      [${teamNames[it.team]}] ${escapeHtml(it.name)}
    </button>
  `).join('');

  box.querySelectorAll('.edit-pick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      editingTarget = { team: btn.dataset.team, name: btn.dataset.name };
      const parts = editingTarget.name.split('#');
      document.getElementById('edit-new-name').value = parts.length > 1 ? parts[0] : editingTarget.name;
      document.getElementById('edit-new-id').value = parts.length > 1 ? parts[1] : '';
      document.querySelectorAll('#edit-team-grid .team-opt').forEach(o => {
        o.classList.toggle('active', o.dataset.team === editingTarget.team);
      });
      document.getElementById('edit-form-area').style.display = 'block';
    });
  });
}

function openEditMemberModal() {
  editingTarget = null;
  document.getElementById('edit-form-area').style.display = 'none';
  document.getElementById('edit-search-input').value = '';
  renderEditMemberList('');
  document.getElementById('modal-edit-member').classList.add('open');
}

document.getElementById('btn-edit-member')?.addEventListener('click', openEditMemberModal);
document.getElementById('btn-mob-edit-member')?.addEventListener('click', openEditMemberModal);
document.getElementById('edit-search-input')?.addEventListener('input', e => renderEditMemberList(e.target.value));

document.getElementById('btn-save-member-edit')?.addEventListener('click', async () => {
  if (!editingTarget) return;
  const newName = formatNameAndId(
    document.getElementById('edit-new-name').value,
    document.getElementById('edit-new-id').value
  );
  if (!newName) {
    alert('學號請至少輸入數字（例如：000）喔！');
    return;
  }
  const activeTeamBtn = document.querySelector('#edit-team-grid .team-opt.active');
  const newTeam = activeTeamBtn ? activeTeamBtn.dataset.team : editingTarget.team;
  const payload = {
    type: 'rename',
    oldTeam: editingTarget.team,
    oldName: editingTarget.name,
    newTeam,
    newName
  };
  applyMemberRename(payload.oldTeam, payload.oldName, payload.newTeam, payload.newName);
  if (bc) bc.postMessage({ type: 'wall_msg', payload });
  try { await fetch(NTFY_BASE, { method: 'POST', body: JSON.stringify(payload) }); } catch {}
  document.getElementById('modal-edit-member').classList.remove('open');
});

document.getElementById('btn-delete-member-edit')?.addEventListener('click', async () => {
  if (!editingTarget) return;
  if (!confirm(`確定要刪除「${editingTarget.name}」的報到姓名嗎？`)) return;
  const payload = { type: 'delete_member', team: editingTarget.team, name: editingTarget.name };
  addIncomingMessage(payload, false);
  if (bc) bc.postMessage({ type: 'wall_msg', payload });
  try { await fetch(NTFY_BASE, { method: 'POST', body: JSON.stringify(payload) }); } catch {}
  editingTarget = null;
  document.getElementById('edit-form-area').style.display = 'none';
  renderEditMemberList(document.getElementById('edit-search-input')?.value || '');
});

document.getElementById('btn-intro-update-qr')?.addEventListener('click', () => {
  updateQrDisplay(document.getElementById('intro-qr-url')?.value || '');
});

document.getElementById('btn-intro-test-mobile')?.addEventListener('click', () => {
  window.open(buildMobileUrl(document.getElementById('intro-qr-url')?.value || ''), '_blank');
});

document.getElementById('btn-intro-clear-all')?.addEventListener('click', () => {
  wallMessages = [];
  checkedInMembers = { team1: [], team2: [], team3: [], faculty: [] };
  seenIds.clear();
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(MEMBERS_KEY);
  renderWallColumns();
});

// 大螢幕控制按鈕（按下「▶ 繼續」進入主畫面後，才從頭開始播放音樂並無限循環）
document.getElementById('btn-start-ceremony')?.addEventListener('click', () => {
  document.getElementById('intro-overlay').classList.add('hidden');
  audio.currentTime = 0;
  currentSceneId = -1;
  currentLyricIdx = -1;
  renderScene(SCENES[0]);
  playAudio();
  burstConfetti(70);
});

btnPlay?.addEventListener('click', () => {
  if (audio.paused) playAudio();
  else { audio.pause(); btnPlay.textContent = '▶ 繼續播放'; }
});

document.getElementById('btn-restart')?.addEventListener('click', () => {
  audio.currentTime = 0;
  currentSceneId = -1;
  currentLyricIdx = -1;
  playAudio();
});

volBar?.addEventListener('input', () => {
  baseVolume = parseFloat(volBar.value);
  audio.volume = baseVolume;
  audio.muted = baseVolume === 0;
  audioStatus.textContent = `音量 ${Math.round(baseVolume * 100)}%`;
});

btnAutoVol?.addEventListener('click', () => {
  autoVolumeEnabled = !autoVolumeEnabled;
  btnAutoVol.textContent = `🎚️ 自動調音量：${autoVolumeEnabled ? '開' : '關'}`;
  if (!autoVolumeEnabled) {
    audio.volume = baseVolume;
    audioStatus.textContent = `音量 ${Math.round(baseVolume * 100)}%`;
  }
});

seekBar?.addEventListener('pointerdown', () => { isSeeking = true; });
seekBar?.addEventListener('pointerup', () => { isSeeking = false; });
seekBar?.addEventListener('change', () => { isSeeking = false; });
seekBar?.addEventListener('input', () => { audio.currentTime = parseFloat(seekBar.value); resetAudioClockAnchor(); updateSync(); });

function updateOffsetUi() {
  if (offsetDisplay) offsetDisplay.textContent = `同步: ${lyricOffset >= 0 ? '+' : ''}${lyricOffset.toFixed(1)}s`;
  try { localStorage.setItem('notion11_lyric_offset_v3', String(lyricOffset)); } catch {}
}
updateOffsetUi();

const SPEED_PRESETS = [1.0, 1.1, 1.22, 1.32, 1.45];
const btnSpeedToggle = document.getElementById('btn-speed-toggle');
function updateSpeedUi() {
  if (btnSpeedToggle) btnSpeedToggle.textContent = `⚡ 光掃速度：${sweepSpeedFactor.toFixed(2).replace(/0$/, '')}x`;
  try { localStorage.setItem('notion11_sweep_speed_v2', String(sweepSpeedFactor)); } catch {}
}
updateSpeedUi();
btnSpeedToggle?.addEventListener('click', () => {
  const curIdx = SPEED_PRESETS.findIndex(v => Math.abs(v - sweepSpeedFactor) < 0.02);
  sweepSpeedFactor = SPEED_PRESETS[(curIdx + 1) % SPEED_PRESETS.length];
  updateSpeedUi();
});

document.getElementById('btn-offset-minus')?.addEventListener('click', () => {
  lyricOffset = Math.round((lyricOffset - 0.2) * 10) / 10;
  updateOffsetUi();
});
document.getElementById('btn-offset-plus')?.addEventListener('click', () => {
  lyricOffset = Math.round((lyricOffset + 0.2) * 10) / 10;
  updateOffsetUi();
});

document.getElementById('btn-fireworks')?.addEventListener('click', () => burstConfetti(90));
document.getElementById('btn-qr')?.addEventListener('click', () => {
  updateQrDisplay(document.getElementById('qr-url-input').value);
  document.getElementById('modal-qr').classList.add('open');
});
document.getElementById('btn-update-qr')?.addEventListener('click', () => {
  updateQrDisplay(document.getElementById('qr-url-input').value);
});
document.getElementById('btn-copy-link')?.addEventListener('click', () => {
  const url = buildMobileUrl(document.getElementById('qr-url-input').value);
  navigator.clipboard?.writeText(url);
  alert(`已複製手機同步留言連結：\n${url}`);
});
document.getElementById('btn-open-mobile-test')?.addEventListener('click', () => {
  window.open(buildMobileUrl(document.getElementById('qr-url-input').value), '_blank');
});

// ==========================================================================
// 檔位切換與自由刪減管理面板
// ==========================================================================
function renderManagePanel() {
  const slotEl = document.getElementById('manage-current-slot');
  if (slotEl) slotEl.textContent = ROOM_ID;

  document.querySelectorAll('.slot-btn').forEach(btn => {
    btn.classList.toggle('accent', btn.dataset.slot === ROOM_ID);
  });

  const teamNames = { team1: '一隊', team2: '二隊', team3: '三隊', faculty: '教學團' };
  const memBox = document.getElementById('manage-members-list');
  if (memBox) {
    const items = [];
    ['team1', 'team2', 'team3', 'faculty'].forEach(t => {
      (checkedInMembers[t] || []).forEach(n => items.push({ t, n }));
    });
    memBox.innerHTML = items.length === 0
      ? '<span style="color:var(--text-muted);font-size:0.8rem;">目前無報到名單</span>'
      : items.map(it => `
          <button type="button" class="mini-btn del-mem-btn" data-team="${it.t}" data-name="${escapeHtml(it.n)}">
            [${teamNames[it.t]}] ${escapeHtml(it.n)} ✕
          </button>`).join('');
    memBox.querySelectorAll('.del-mem-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const payload = { type: 'delete_member', team: btn.dataset.team, name: btn.dataset.name };
        addIncomingMessage(payload, false);
        if (bc) bc.postMessage({ type: 'wall_msg', payload });
        try { await fetch(NTFY_BASE, { method: 'POST', body: JSON.stringify(payload) }); } catch {}
      });
    });
  }

  const msgBox = document.getElementById('manage-msgs-list');
  if (msgBox) {
    msgBox.innerHTML = wallMessages.length === 0
      ? '<span style="color:var(--text-muted);font-size:0.8rem;">目前無留言</span>'
      : wallMessages.map(m => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px;background:rgba(255,255,255,0.05);border-radius:8px;font-size:0.82rem;">
            <span><strong>[${teamNames[m.team]}] ${escapeHtml(m.name)}：</strong>${escapeHtml(m.text)}</span>
            <button type="button" class="mini-btn del-msg-btn" data-id="${escapeHtml(m.id)}">✕ 刪除</button>
          </div>`).join('');
    msgBox.querySelectorAll('.del-msg-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const payload = { type: 'delete_msg', targetId: btn.dataset.id };
        addIncomingMessage(payload, false);
        if (bc) bc.postMessage({ type: 'wall_msg', payload });
        try { await fetch(NTFY_BASE, { method: 'POST', body: JSON.stringify(payload) }); } catch {}
      });
    });
  }
}

document.getElementById('btn-manage')?.addEventListener('click', () => {
  renderManagePanel();
  document.getElementById('modal-manage').classList.add('open');
});

document.querySelectorAll('.slot-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const newSlot = btn.dataset.slot;
    const base = window.location.href.split('?')[0];
    window.location.href = `${base}?room=${encodeURIComponent(newSlot)}`;
  });
});

document.getElementById('btn-roster')?.addEventListener('click', () => document.getElementById('modal-roster').classList.add('open'));
document.getElementById('btn-write')?.addEventListener('click', () => document.getElementById('modal-write').classList.add('open'));
document.getElementById('btn-gallery')?.addEventListener('click', () => document.getElementById('modal-gallery').classList.add('open'));
document.getElementById('btn-lyrics')?.addEventListener('click', () => document.getElementById('modal-lyrics').classList.add('open'));

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => document.getElementById(btn.dataset.close).classList.remove('open'));
});
document.querySelectorAll('.modal-backdrop').forEach(bg => {
  bg.addEventListener('click', e => { if (e.target === bg) bg.classList.remove('open'); });
});

// 建置角色館與歌詞清單
const galleryGrid = document.getElementById('gallery-grid');
if (galleryGrid) {
  CHARACTERS.forEach(c => {
    const card = document.createElement('div');
    card.className = 'gallery-card';
    card.innerHTML = `
      <img class="spin-preview gallery-spin" data-char="${c.id}" src="${c.poses[0]}" alt="${c.name}" />
      <h3 style="color:var(--accent-secondary);margin-bottom:4px;">${c.name}</h3>
      <div style="font-size:0.78rem;color:var(--accent-primary);margin-bottom:6px;">${c.role}</div>
      <img class="sheet-thumb" src="${c.raw}" alt="${c.name}設定圖" />
    `;
    galleryGrid.appendChild(card);
  });
}

const lyricsList = document.getElementById('lyrics-list');
function renderLyricsModalList() {
  if (!lyricsList) return;
  lyricsList.innerHTML = '';
  LYRICS.forEach((line, i) => {
    const row = document.createElement('div');
    row.className = 'lyrics-row';
    row.dataset.idx = i;
    row.style.justifyContent = 'space-between';
    const durSec = Math.max(0.5, line.end - line.t).toFixed(1);
    row.innerHTML = `
      <div class="lr-jump" style="display:flex;align-items:center;gap:12px;flex:1;cursor:pointer;">
        <span class="lr-time">${fmtTime(line.t)} (${line.t.toFixed(1)}s)</span>
        <span>${escapeHtml(line.text)}</span>
      </div>
      <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
        <button type="button" class="mini-btn lr-snap" title="將這句的出現時間設為目前播放秒數">🎯 對齊現在</button>
        <button type="button" class="mini-btn lr-faster" title="這句跑馬燈變快 0.3 秒">快</button>
        <span style="font-family:monospace;font-size:0.74rem;color:#bae6fd;min-width:34px;text-align:center;">${durSec}s</span>
        <button type="button" class="mini-btn lr-slower" title="這句跑馬燈變慢 0.3 秒">慢</button>
      </div>
    `;
    row.querySelector('.lr-jump').addEventListener('click', () => {
      audio.currentTime = Math.max(0, line.t - lyricOffset);
      resetAudioClockAnchor();
      document.getElementById('intro-overlay').classList.add('hidden');
      if (audio.paused) playAudio();
    });
    row.querySelector('.lr-snap').addEventListener('click', e => {
      e.stopPropagation();
      const dur = Math.max(0.6, line.end - line.t);
      line.t = Math.round((audio.currentTime + lyricOffset) * 10) / 10;
      line.end = Math.round((line.t + dur) * 10) / 10;
      saveCustomLyricsTiming();
      renderLyricsModalList();
    });
    row.querySelector('.lr-faster').addEventListener('click', e => {
      e.stopPropagation();
      line.end = Math.round(Math.max(line.t + 0.6, line.end - 0.3) * 10) / 10;
      saveCustomLyricsTiming();
      renderLyricsModalList();
    });
    row.querySelector('.lr-slower').addEventListener('click', e => {
      e.stopPropagation();
      line.end = Math.round((line.end + 0.3) * 10) / 10;
      saveCustomLyricsTiming();
      renderLyricsModalList();
    });
    lyricsList.appendChild(row);
  });
}
renderLyricsModalList();

document.getElementById('btn-reset-lyrics-timing')?.addEventListener('click', () => {
  DEFAULT_LYRICS_TIMING.forEach((d, i) => { LYRICS[i].t = d.t; LYRICS[i].end = d.end; });
  localStorage.removeItem(LYRICS_TIMING_KEY);
  renderLyricsModalList();
});

// 四直欄平滑自動由下往上捲動（不因滑鼠經過暫停；僅在手動拉動右側捲軸或滾輪時暫停該欄 4 秒讓使用者自由閱讀）
const colPauseUntil = new WeakMap();
const colScrollPos = new WeakMap();
document.querySelectorAll('.col-viewport').forEach(vp => {
  const pauseForManual = () => {
    colPauseUntil.set(vp, performance.now() + 4000);
    colScrollPos.set(vp, vp.scrollTop);
  };
  vp.addEventListener('wheel', pauseForManual, { passive: true });
  vp.addEventListener('pointerdown', pauseForManual, { passive: true });
  vp.addEventListener('touchstart', pauseForManual, { passive: true });
});

let lastScrollTick = performance.now();
function autoScrollWallColumns(now) {
  const dt = Math.min(0.05, (now - lastScrollTick) / 1000);
  lastScrollTick = now;
  document.querySelectorAll('.col-viewport').forEach(vp => {
    const maxScroll = vp.scrollHeight - vp.clientHeight;
    if (maxScroll <= 12) return;
    if (now < (colPauseUntil.get(vp) || 0)) {
      colScrollPos.set(vp, vp.scrollTop);
      return;
    }
    let pos = colScrollPos.has(vp) ? colScrollPos.get(vp) : vp.scrollTop;
    pos += dt * 24; // 每秒平滑往上爬 24px
    if (pos >= maxScroll) pos = 0;
    colScrollPos.set(vp, pos);
    const rounded = Math.round(pos);
    if (vp.scrollTop !== rounded) vp.scrollTop = rounded;
  });
}

// 啟動初始化
loadStoredMessages();
renderWallColumns();
connectCloudSync();
try {
  const last = JSON.parse(localStorage.getItem('notion11_last_user') || 'null');
  if (last && last.fullName) {
    fillFormWithUser(IS_MOBILE_MODE ? 'mob' : 'desk', last.team, last.fullName);
  }
} catch {}
if (!IS_MOBILE_MODE) {
  updateQrDisplay();
  renderScene(SCENES[0]);
  requestAnimationFrame(drawCanvas);
}
