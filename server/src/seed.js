import bcrypt from 'bcryptjs';
import { db } from './db.js';

export function seedDemoData() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) {
    seedDemoQuizLeaderboard();
    seedDemoCapsulesAndVotes();
    return;
  }

  const hash = bcrypt.hashSync('123456', 10);

  const insertUser = db.prepare(
    `INSERT INTO users (uid, username, nickname, password_hash, avatar_color, bio, main_world_privacy)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const u1 = Number(
    insertUser.run(
      '100001',
      'xinghe',
      '星河漫游者',
      hash,
      'linear-gradient(135deg,#38bdf8,#6366f1)',
      '收集散落在中国版图上的微光与晚风 ✨',
      'public'
    ).lastInsertRowid
  );
  const u2 = Number(
    insertUser.run(
      '100002',
      'linxi',
      '林溪',
      hash,
      'linear-gradient(135deg,#f472b6,#818cf8)',
      '爱古镇、爱看海，也爱和朋友一起把地图点亮 🌙',
      'friends'
    ).lastInsertRowid
  );
  const u3 = Number(
    insertUser.run(
      '100003',
      'chenyu',
      '陈宇',
      hash,
      'linear-gradient(135deg,#34d399,#0ea5e9)',
      '公路摄影师 | 正在筹划川西与阿勒泰自驾 🚗',
      'friends'
    ).lastInsertRowid
  );

  // Friendships (all mutual)
  const insertFriend = db.prepare(
    `INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, 'accepted')`
  );
  insertFriend.run(u1, u2);
  insertFriend.run(u1, u3);
  insertFriend.run(u2, u3);

  // Main worlds
  const insertWorld = db.prepare(
    `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertMember = db.prepare(
    `INSERT INTO world_members (world_id, user_id, role) VALUES (?, ?, ?)`
  );

  const wMain1 = Number(
    insertWorld.run('MAIN_100001', 'main', '星河漫游者的主世界', '记录个人与好友留下的全部星光足迹', u1, 'nebula-blue').lastInsertRowid
  );
  const wMain2 = Number(
    insertWorld.run('MAIN_100002', 'main', '林溪的主世界', '林溪的私藏城市故事与海边日落', u2, 'aurora-violet').lastInsertRowid
  );
  const wMain3 = Number(
    insertWorld.run('MAIN_100003', 'main', '陈宇的主世界', '一路向西的胶片与星轨', u3, 'deep-cyan').lastInsertRowid
  );
  insertMember.run(wMain1, u1, 'owner');
  insertMember.run(wMain2, u2, 'owner');
  insertMember.run(wMain3, u3, 'owner');

  // Custom worlds
  const wCustom1 = Number(
    insertWorld.run(
      '884210',
      'custom',
      '大学寝室毕业之旅',
      '404 寝室专属共建地图：去过的地方点亮微光，没去的放进愿望清单！',
      u1,
      'nebula-gold'
    ).lastInsertRowid
  );
  insertMember.run(wCustom1, u1, 'owner');
  insertMember.run(wCustom1, u2, 'member');
  insertMember.run(wCustom1, u3, 'member');

  const wCustom2 = Number(
    insertWorld.run(
      '662026',
      'custom',
      '江南古镇周末逃离计划',
      '只记录江南水乡与小众古镇的慢生活，与主世界完全隔离',
      u2,
      'aurora-violet'
    ).lastInsertRowid
  );
  insertMember.run(wCustom2, u2, 'owner');
  insertMember.run(wCustom2, u1, 'member');

  const insertMarker = db.prepare(
    `INSERT INTO markers (world_id, creator_id, province, city, town, place_name, lng, lat, status, visited_at, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // Main World 1 markers (u1 + u2 friend footprint)
  const m1 = Number(
    insertMarker.run(wMain1, u1, '浙江', '杭州市', '西湖区·龙井村', '杭州市·西湖区·龙井村', 120.1112, 30.2215, 'visited', '2026-04-12', '春茶飘香的午后，沿着十里琅珰走了很久').lastInsertRowid
  );
  const m2 = Number(
    insertMarker.run(wMain1, u2, '浙江', '杭州市', '', '杭州市·西湖断桥', 120.1516, 30.2591, 'visited', '2026-05-03', '来踩空间啦！西湖傍晚的橘子海太浪漫了').lastInsertRowid
  );
  const m3 = Number(
    insertMarker.run(wMain1, u1, '四川', '成都市', '玉林街道', '成都市·玉林街道', 104.0582, 30.6311, 'visited', '2026-06-18', '在小酒馆门口听到了吉他声，串串香绝了').lastInsertRowid
  );
  const m4 = Number(
    insertMarker.run(wMain1, u1, '福建', '厦门市', '曾厝垵·滨海街道', '厦门市·曾厝垵·滨海街道', 118.1243, 24.4267, 'visited', '2026-07-22', '环岛路骑行吹海风').lastInsertRowid
  );
  insertMarker.run(wMain1, u1, '西藏', '拉萨市', '八廓街道', '拉萨市·八廓街道', 91.1322, 29.6525, 'wishlist', '', '想在冬天去晒太阳喝甜茶');
  insertMarker.run(wMain1, u1, '新疆', '阿勒泰地区', '禾木村·禾木哈纳斯乡', '阿勒泰地区·禾木村·禾木哈纳斯乡', 87.4412, 48.5692, 'wishlist', '', '秋天去看晨雾里的金色白桦林');

  // Main World 2 markers (Linxi)
  insertMarker.run(wMain2, u2, '山东', '青岛市', '八大关街道', '青岛市·八大关街道', 120.3471, 36.0542, 'visited', '2026-05-20', '红瓦绿树碧海蓝天，夏天一定要来青岛');
  insertMarker.run(wMain2, u2, '海南', '三亚市', '天涯镇·蓝白小镇', '三亚市·天涯镇·蓝白小镇', 109.3352, 18.2972, 'visited', '2026-02-14', '面朝大海的咖啡馆，海风微咸');

  // Custom World 1 (884210 - 大学寝室毕业之旅)
  const cm1 = Number(
    insertMarker.run(wCustom1, u1, '云南', '大理白族自治州', '双廊镇', '大理白族自治州·双廊镇', 100.1932, 25.9102, 'visited', '2026-06-25', '毕业旅行第一站！三个人在洱海边看星星').lastInsertRowid
  );
  const cm2 = Number(
    insertMarker.run(wCustom1, u2, '云南', '大理白族自治州', '喜洲镇', '大理白族自治州·喜洲镇', 100.1342, 25.8534, 'visited', '2026-06-26', '稻田小火车和现烤喜洲粑粑').lastInsertRowid
  );
  const cm3 = Number(
    insertMarker.run(wCustom1, u3, '云南', '大理白族自治州', '大理镇·古城', '大理白族自治州·大理镇·古城', 100.1636, 25.6939, 'visited', '2026-06-27', '古城人民路通宵聊天，敬我们永不散场的青春').lastInsertRowid
  );
  const cm4 = Number(
    insertMarker.run(wCustom1, u3, '四川', '甘孜藏族自治州', '新都桥镇', '甘孜藏族自治州·新都桥镇', 101.4912, 30.0456, 'visited', '2026-08-10', '摄影师天堂，银河肉眼可见').lastInsertRowid
  );
  insertMarker.run(wCustom1, u2, '浙江', '杭州市', '河坊街·清波街道', '杭州市·河坊街·清波街道', 120.1684, 30.2407, 'visited', '2026-09-01', '（与主世界不同）这里是 404 寝室秋季重聚的起点！');
  insertMarker.run(wCustom1, u3, '新疆', '伊犁哈萨克自治州', '赛里木湖', '伊犁哈萨克自治州·赛里木湖', 81.1682, 44.5962, 'wishlist', '', '明年国庆一起自驾环湖吧！');
  insertMarker.run(wCustom1, u1, '黑龙江', '哈尔滨市', '中央大街街道', '哈尔滨市·中央大街街道', 126.6212, 45.7745, 'wishlist', '', '冬天去冰雪大世界吃马迭尔冰棍');

  // Custom World 2 (662026 - 江南古镇周末逃离计划)
  insertMarker.run(wCustom2, u2, '浙江', '杭州市', '塘栖镇', '杭州市·塘栖镇', 120.1843, 30.4664, 'visited', '2026-05-15', '广济桥边的枇杷太甜了，和主世界完全不一样的故事线');
  insertMarker.run(wCustom2, u1, '浙江', '嘉兴市', '乌镇', '嘉兴市·乌镇', 120.4871, 30.7463, 'visited', '2026-07-08', '西栅夜景像掉进星河里');
  insertMarker.run(wCustom2, u2, '江苏', '苏州市', '周庄镇', '苏州市·周庄镇', 120.8511, 31.1165, 'wishlist', '', '下个月找个雨天去听摇橹船声');

  // Memories & nested tree comments
  const insertMemory = db.prepare(
    `INSERT INTO memories (marker_id, world_id, author_id, parent_id, reply_to_user_id, content, images_json, tags_json, visit_date, visibility)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // Main World 1 - Hangzhou Longjing
  const mem1 = Number(
    insertMemory.run(
      m1,
      wMain1,
      u1,
      null,
      null,
      '清晨六点的龙井村还没有游客，山间全是雾气和茶香。找了一家老茶室发呆一下午，觉得时间都慢了下来。',
      '[]',
      JSON.stringify(['春茶', '治愈系', '独自漫游']),
      '2026-04-12',
      'public'
    ).lastInsertRowid
  );
  insertMemory.run(m1, wMain1, u2, mem1, u1, '这家茶室我也去过！桂花龙井超级好喝，下次带我一起去～', '[]', '[]', '', 'public');
  insertMemory.run(m1, wMain1, u1, mem1, u2, '好呀！明年清明前咱们约一趟采茶小分队 🍵', '[]', '[]', '', 'public');
  insertMemory.run(m1, wMain1, u3, mem1, u1, '算我一个！我带胶片机帮你们拍茶山人像', '[]', '[]', '', 'public');
  insertMemory.run(
    m1,
    wMain1,
    u1,
    null,
    null,
    '【私密备忘】那天其实刚好辞掉了上一份工作，在茶山吹了一下午风才决定重新出发。',
    '[]',
    JSON.stringify(['心情日记']),
    '2026-04-12',
    'private'
  );

  // Custom World 1 - Dali Shuanglang
  const mem2 = Number(
    insertMemory.run(
      cm1,
      wCustom1,
      u1,
      null,
      null,
      '在双廊民宿的露台上看到了超级清晰的银河！三个人一边吃烧烤一边聊以后想去哪座城市工作，把这一刻锁进我们的专属地图里。',
      '[]',
      JSON.stringify(['毕业旅行', '星空', '洱海']),
      '2026-06-25',
      'public'
    ).lastInsertRowid
  );
  insertMemory.run(cm1, wCustom1, u2, mem2, u1, '那晚风好大但是笑得肚子痛，陈宇拍的星空合照我到现在还是壁纸！', '[]', '[]', '', 'public');
  insertMemory.run(cm1, wCustom1, u3, mem2, u2, '原图我都留着呢，等国庆去赛里木湖再拍一张升级版银河！', '[]', '[]', '', 'public');
  insertMemory.run(cm1, wCustom1, u1, mem2, u3, '一言为定，先把赛里木湖加到我们的「想去」清单里了 🌌', '[]', '[]', '', 'public');

  // Likes
  db.prepare('INSERT INTO memory_likes (memory_id, user_id) VALUES (?, ?)').run(mem1, u2);
  db.prepare('INSERT INTO memory_likes (memory_id, user_id) VALUES (?, ?)').run(mem1, u3);
  db.prepare('INSERT INTO memory_likes (memory_id, user_id) VALUES (?, ?)').run(mem2, u2);
  db.prepare('INSERT INTO memory_likes (memory_id, user_id) VALUES (?, ?)').run(mem2, u3);

  // World Chat Messages
  const insertWorldMsg = db.prepare(
    `INSERT INTO world_messages (world_id, sender_id, content) VALUES (?, ?, ?)`
  );
  insertWorldMsg.run(wCustom1, u3, '大家快看地图，大理已经点亮 3 个镇啦，整片洱海都亮起来了！');
  insertWorldMsg.run(wCustom1, u2, '我刚把赛里木湖和哈尔滨也看了一遍，国庆去新疆怎么样？');
  insertWorldMsg.run(wCustom1, u1, '赞成！我先在地图上把路线标记好，大家随时补充想去的点 ✨');
  insertWorldMsg.run(wMain1, u2, '来星河的主世界串门打卡啦，帮你点亮了西湖断桥～');
  insertWorldMsg.run(wCustom2, u2, '周末逃离计划启动！下周去周庄还是西塘？');

  // Private DMs
  const insertPm = db.prepare(
    `INSERT INTO private_messages (sender_id, receiver_id, content, is_read) VALUES (?, ?, ?, ?)`
  );
  insertPm.run(u2, u1, '星河！我刚建了「江南古镇周末逃离计划」世界，ID 码 662026，你快进来一起点亮！', 1);
  insertPm.run(u1, u2, '已经加入啦！我刚把乌镇点亮了，你去看看地图上的微光～', 1);
  insertPm.run(u3, u1, '川西新都桥那几张星空图我整理好了，晚点传到毕业之旅地图的评论区', 0);

  // Notifications
  const insertNotif = db.prepare(
    `INSERT INTO notifications (user_id, actor_id, world_id, marker_id, type, title, body, is_read)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertNotif.run(u1, u2, wMain1, m2, 'marker_added', '林溪 在你的主世界点亮了新地点', '杭州市·西湖断桥 — 来踩空间啦！', 0);
  insertNotif.run(u1, u3, wCustom1, cm1, 'comment_reply', '陈宇 回复了你在「大学寝室毕业之旅」的回忆', '原图我都留着呢，等国庆去赛里木湖再拍一张升级版银河！', 0);
  insertNotif.run(u1, u3, wCustom1, cm4, 'marker_added', '陈宇 在「大学寝室毕业之旅」点亮了新地点', '甘孜藏族自治州·新都桥镇', 1);

  seedDemoQuizLeaderboard();
  seedDemoCapsulesAndVotes();
}

function seedDemoQuizLeaderboard() {
  const existingQuiz = db.prepare('SELECT COUNT(*) AS c FROM quiz_attempts').get().c;
  if (existingQuiz > 0) return;

  const w884210 = db.prepare(`SELECT id FROM worlds WHERE code = '884210'`).get();
  const u2 = db.prepare(`SELECT id, nickname, avatar_color FROM users WHERE uid = '100002'`).get();
  const u3 = db.prepare(`SELECT id, nickname, avatar_color FROM users WHERE uid = '100003'`).get();
  if (!w884210) return;

  const ins = db.prepare(
    `INSERT INTO quiz_attempts
     (world_id, player_user_id, player_name, avatar_color, score, max_score, avg_distance_km, rounds_count, title, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  if (u2) {
    ins.run(
      w884210.id,
      u2.id,
      u2.nickname,
      u2.avatar_color,
      4320,
      5000,
      96.4,
      5,
      '✨ 默契星旅人 · 懂你没商量',
      '[]'
    );
  }
  if (u3) {
    ins.run(
      w884210.id,
      u3.id,
      u3.nickname,
      u3.avatar_color,
      3815,
      5000,
      184.2,
      5,
      '✨ 默契星旅人 · 懂你没商量',
      '[]'
    );
  }
}

function seedDemoCapsulesAndVotes() {
  const w884210 = db.prepare(`SELECT id FROM worlds WHERE code = '884210'`).get();
  const u1 = db.prepare(`SELECT id FROM users WHERE uid = '100001'`).get();
  const u2 = db.prepare(`SELECT id FROM users WHERE uid = '100002'`).get();
  const u3 = db.prepare(`SELECT id FROM users WHERE uid = '100003'`).get();
  if (!w884210 || !u1) return;

  const existingCapsules = db.prepare('SELECT COUNT(*) AS c FROM time_capsules').get().c;
  if (existingCapsules === 0) {
    const insCap = db.prepare(
      `INSERT INTO time_capsules
       (world_id, creator_id, province, city, town, place_name, lng, lat, title, secret_message, unlock_type, unlock_at, required_wishes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Capsule 1: Needs 3 wishes, seeded with 2/3 so the next user tap unlocks it immediately!
    const c1 = Number(
      insCap.run(
        w884210.id,
        u1.id,
        '云南',
        '大理白族自治州',
        '洱海生态廊道',
        '大理·洱海星夜约定',
        100.215,
        25.792,
        '给五年后 404 寝室的一封秘密信',
        '如果五年后我们还能点开这颗胶囊，希望那时候大家都没有被生活磨平棱角！不管各自在哪座城市工作，记得欠彼此一次重回洱海环湖骑行，喝到微醺再看一次满天银河 🌌✨',
        'wishes',
        '',
        3
      ).lastInsertRowid
    );
    if (u2) {
      db.prepare(`INSERT OR IGNORE INTO capsule_wishes (capsule_id, user_id, wish_note) VALUES (?, ?, ?)`).run(
        c1,
        u2.id,
        '永远做彼此的旅行搭子！'
      );
    }
    if (u3) {
      db.prepare(`INSERT OR IGNORE INTO capsule_wishes (capsule_id, user_id, wish_note) VALUES (?, ?, ?)`).run(
        c1,
        u3.id,
        '相机和胶卷我都留着呢 🎞️'
      );
    }

    // Capsule 2: Future date-locked capsule at Sayram Lake
    insCap.run(
      w884210.id,
      u3 ? u3.id : u1.id,
      '新疆',
      '伊犁哈萨克自治州',
      '赛里木湖',
      '赛里木湖·国庆自驾誓言',
      81.1682,
      44.5962,
      '赛里木湖日落启封约定',
      '等我们把车开进大西洋最后一滴眼泪的那天，再一起拆开这份隐藏清单！',
      'date',
      '2027-10-01',
      1
    );
  }

  // Seed initial wishlist votes if empty
  const existingVotes = db.prepare('SELECT COUNT(*) AS c FROM wishlist_votes').get().c;
  if (existingVotes === 0 && u2 && u3) {
    const wishMarkers = db
      .prepare(`SELECT id FROM markers WHERE world_id = ? AND status = 'wishlist' ORDER BY id ASC`)
      .all(w884210.id);
    if (wishMarkers[0]) {
      db.prepare('INSERT OR IGNORE INTO wishlist_votes (world_id, marker_id, user_id) VALUES (?, ?, ?)').run(
        w884210.id,
        wishMarkers[0].id,
        u2.id
      );
      db.prepare('INSERT OR IGNORE INTO wishlist_votes (world_id, marker_id, user_id) VALUES (?, ?, ?)').run(
        w884210.id,
        wishMarkers[0].id,
        u3.id
      );
    }
    if (wishMarkers[1]) {
      db.prepare('INSERT OR IGNORE INTO wishlist_votes (world_id, marker_id, user_id) VALUES (?, ?, ?)').run(
        w884210.id,
        wishMarkers[1].id,
        u2.id
      );
    }
  }
}
