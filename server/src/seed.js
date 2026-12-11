import bcrypt from 'bcryptjs';
import { db } from './db.js';

export function seedDemoData() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) {
    seedDemoQuizLeaderboard();
    seedDemoCapsulesAndVotes();
    const added = seedExpandedDemoMainWorldMarkers();
    const plazaSeedCount = seedDemoPlazaWorlds();
    return { freshSeed: false, expandedCount: added, plazaSeedCount };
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
  const added = seedExpandedDemoMainWorldMarkers();
  const plazaSeedCount = seedDemoPlazaWorlds();
  return { freshSeed: true, expandedCount: added, plazaSeedCount };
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

// Idempotently enrich the 3 built-in demo accounts' Main Worlds with diverse nationwide & global markers
// (works for both fresh databases and existing Neon cloud databases without touching user-created data)
function seedExpandedDemoMainWorldMarkers() {
  const demoUsers = {
    '100001': db.prepare(`SELECT id FROM users WHERE uid = '100001'`).get()?.id,
    '100002': db.prepare(`SELECT id FROM users WHERE uid = '100002'`).get()?.id,
    '100003': db.prepare(`SELECT id FROM users WHERE uid = '100003'`).get()?.id,
  };
  if (!demoUsers['100001'] && !demoUsers['100002'] && !demoUsers['100003']) return 0;

  const mainWorldByUid = {};
  for (const [uid, userId] of Object.entries(demoUsers)) {
    if (!userId) continue;
    const w = db.prepare(`SELECT id FROM worlds WHERE owner_id = ? AND type = 'main'`).get(userId);
    if (w) mainWorldByUid[uid] = w.id;
  }

  const samples = [
    // --- 100001 星河漫游者的主世界（新增 9 个国内 + 2 个国际精选样本点）---
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '北京',
      city: '北京市',
      town: '东城区·南锣鼓巷',
      placeName: '北京市·东城区·南锣鼓巷',
      lng: 116.4032,
      lat: 39.9372,
      status: 'visited',
      visitedAt: '2026-03-15',
      note: '春风吹过灰墙红门，胡同深处的拿铁与糖葫芦意外很配',
      memory: '沿着南锣鼓巷拐进安静的帽儿胡同，夕阳照在鼓楼的飞檐上，北京的春天原来这么温柔。',
      tags: ['胡同漫步', '城市微光'],
      beenHereUids: ['100002', '100003'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '上海',
      city: '上海市',
      town: '徐汇区·武康路',
      placeName: '上海市·徐汇区·武康路',
      lng: 121.4375,
      lat: 31.2063,
      status: 'visited',
      visitedAt: '2026-04-28',
      note: '梧桐树影下的老洋房与周末 Citywalk 咖啡香',
      memory: '从武康大楼一路散步到安福路，微风穿过法国梧桐叶隙，拍到了特别有电影感的黄昏。',
      tags: ['Citywalk', '梧桐街区'],
      beenHereUids: ['100002'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '陕西',
      city: '西安市',
      town: '雁塔区·大唐不夜城',
      placeName: '西安市·雁塔区·大唐不夜城',
      lng: 108.9642,
      lat: 34.2134,
      status: 'visited',
      visitedAt: '2026-05-12',
      note: '华灯初上的长安夜景，梦回盛唐星火',
      memory: '大雁塔下的灯光亮起那一刻真的震撼，晚上还去回民街吃了腊牛肉夹馍和桂花糕！',
      tags: ['古都夜景', '美食打卡'],
      beenHereUids: ['100003'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100003',
      province: '重庆',
      city: '重庆市',
      town: '渝中区·洪崖洞',
      placeName: '重庆市·渝中区·洪崖洞',
      lng: 106.5789,
      lat: 29.5624,
      status: 'visited',
      visitedAt: '2026-06-05',
      note: '帮星河点亮 8D 魔幻山城！千厮门大桥吹江风看灯火',
      memory: '嘉陵江对岸看洪崖洞亮灯就像千与千寻的世界，吃完九宫格老火锅再喝一碗冰粉太爽了。',
      tags: ['山城夜景', '好友踩点'],
      beenHereUids: ['100001'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '湖北',
      city: '武汉市',
      town: '武昌区·东湖绿道',
      placeName: '武汉市·武昌区·东湖绿道',
      lng: 114.3987,
      lat: 30.5562,
      status: 'visited',
      visitedAt: '2026-03-26',
      note: '樱花季骑行吹风，傍晚湖面泛着一层碎金',
      memory: '在磨山樱园待到傍晚，租了辆单车沿着东湖绿道骑行十公里，吹着晚风什么烦恼都没了。',
      tags: ['樱花季', '环湖骑行'],
      beenHereUids: ['100002'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '云南',
      city: '丽江市',
      town: '古城区·束河古镇',
      placeName: '丽江市·古城区·束河古镇',
      lng: 100.2054,
      lat: 26.9212,
      status: 'visited',
      visitedAt: '2026-07-04',
      note: '玉龙雪山脚下的慢时光与溪边民谣小馆',
      memory: '比大研古城安静许多，清晨推开木窗就能望见云雾缭绕的雪山，夜晚抬头满天繁星。',
      tags: ['古镇慢游', '雪山星空'],
      beenHereUids: ['100002', '100003'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '广东',
      city: '广州市',
      town: '荔湾区·沙面岛',
      placeName: '广州市·荔湾区·沙面岛',
      lng: 113.2435,
      lat: 23.1088,
      status: 'visited',
      visitedAt: '2026-08-09',
      note: '珠江畔百年古榕与慢悠悠的广式早茶',
      memory: '在老字号点了一笼虾饺和红米肠，午后在沙面欧式建筑与榕树荫下散步超级惬意。',
      tags: ['早茶', '岭南漫游'],
      beenHereUids: [],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '甘肃',
      city: '敦煌市',
      town: '鸣沙山月牙泉',
      placeName: '敦煌市·鸣沙山月牙泉',
      lng: 94.6695,
      lat: 40.0886,
      status: 'wishlist',
      visitedAt: '',
      note: '想在沙漠里听万人星空演唱会，看一次澄澈的夏季银河',
      memory: '一直很想去大西北看大漠孤烟与月牙泉日落，有小伙伴今年秋天一起拼车吗？',
      tags: ['大西北', '沙漠观星'],
      joinWishUids: ['100002', '100003'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '黑龙江',
      city: '漠河市',
      town: '北极镇·北极村',
      placeName: '漠河市·北极村',
      lng: 122.3621,
      lat: 53.4792,
      status: 'wishlist',
      visitedAt: '',
      note: '冬天一路坐绿皮火车向北，去中国最北端泼水成冰、追极光',
      memory: '列进人生必去清单啦，想在零下三十度的雪夜里寄出一张最北邮局的明信片！',
      tags: ['追极光', '冬日限定'],
      joinWishUids: ['100003'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '日本',
      city: '东京',
      town: '涩谷区',
      placeName: '日本·东京·涩谷十字路口',
      lng: 139.7005,
      lat: 35.6595,
      status: 'visited',
      visitedAt: '2026-08-22',
      note: '在 Shibuya Sky 看完粉色黄昏和东京铁塔亮灯',
      memory: '切换成「国际」地图就能看到我在海外点亮的第一颗星！傍晚的涩谷天台风很大但视野无敌。',
      tags: ['海外星光', '高空日落'],
      beenHereUids: ['100002'],
    },
    {
      ownerUid: '100001',
      creatorUid: '100001',
      province: '法国',
      city: '巴黎',
      town: '战神广场',
      placeName: '法国·巴黎·埃菲尔铁塔',
      lng: 2.2945,
      lat: 48.8584,
      status: 'wishlist',
      visitedAt: '',
      note: '想在塞纳河畔等铁塔整点闪灯，逛一次卢浮宫和莎士比亚书店',
      memory: '先在国际星空地图上插下心愿旗，攒够假期就出发去欧洲漫游 ✨',
      tags: ['欧洲心愿', '浪漫夜景'],
      joinWishUids: ['100002'],
    },

    // --- 100002 林溪的主世界（新增 5 个精致地点，丰富好友主页与足迹重合度体验）---
    {
      ownerUid: '100002',
      creatorUid: '100002',
      province: '江苏',
      city: '苏州市',
      town: '姑苏区·平江路',
      placeName: '苏州市·姑苏区·平江路历史街区',
      lng: 120.6335,
      lat: 31.3147,
      status: 'visited',
      visitedAt: '2026-04-06',
      note: '青石板路配评弹声，听雨喝碧螺春太治愈了',
      memory: '江南细雨里的平江路美得像水墨画，在河边买了一束栀子花香了一整天。',
      tags: ['江南水乡', '治愈慢游'],
      beenHereUids: ['100001'],
    },
    {
      ownerUid: '100002',
      creatorUid: '100002',
      province: '上海',
      city: '上海市',
      town: '黄浦区·外滩源',
      placeName: '上海市·黄浦区·外滩源',
      lng: 121.4903,
      lat: 31.2405,
      status: 'visited',
      visitedAt: '2026-05-01',
      note: '吹着黄浦江的晚风看陆家嘴璀璨天际线',
      memory: '外滩源比主街安静很多，红砖老建筑与对岸霓虹同框超好拍！',
      tags: ['外滩夜景', '胶片感'],
      beenHereUids: ['100001'],
    },
    {
      ownerUid: '100002',
      creatorUid: '100002',
      province: '浙江',
      city: '杭州市',
      town: '西湖区·北山街',
      placeName: '杭州市·西湖区·北山街',
      lng: 120.1436,
      lat: 30.2624,
      status: 'visited',
      visitedAt: '2026-05-04',
      note: '沿着北山街一路走到宝石山看西湖落日',
      memory: '和星河一样最爱杭州的晚风，宝石山蛤蟆峰的日落永远看不够。',
      tags: ['西湖落日', '城市漫步'],
      beenHereUids: ['100001'],
    },
    {
      ownerUid: '100002',
      creatorUid: '100002',
      province: '湖南',
      city: '长沙市',
      town: '岳麓区·橘子洲头',
      placeName: '长沙市·岳麓区·橘子洲头',
      lng: 112.9616,
      lat: 28.1945,
      status: 'visited',
      visitedAt: '2026-06-14',
      note: '左手茶颜悦色右手臭豆腐，夜游湘江吹风',
      memory: '长沙真是一座永远不睡觉的快乐城市，凌晨一点解放西还热热闹闹！',
      tags: ['湘江晚风', '吃货天堂'],
      beenHereUids: ['100003'],
    },
    {
      ownerUid: '100002',
      creatorUid: '100002',
      province: '云南',
      city: '大理白族自治州',
      town: '剑川县·沙溪古镇',
      placeName: '大理白族自治州·沙溪古镇',
      lng: 99.8452,
      lat: 26.3188,
      status: 'wishlist',
      visitedAt: '',
      note: '想去茶马古道上的玉津桥看晨雾，在先锋书局发呆一下午',
      memory: '听说沙溪保留了二十年前大理的样子，下半年一定要抽周末去住两晚！',
      tags: ['小众古镇', '书店打卡'],
      joinWishUids: ['100001'],
    },

    // --- 100003 陈宇的主世界（新增 6 个公路摄影师大片坐标，彻底告别空地图）---
    {
      ownerUid: '100003',
      creatorUid: '100003',
      province: '青海',
      city: '海西蒙古族藏族自治州',
      town: '乌兰县·茶卡盐湖',
      placeName: '海西州·茶卡盐湖天空之镜',
      lng: 99.0853,
      lat: 36.7538,
      status: 'visited',
      visitedAt: '2026-07-11',
      note: '晴空万里时脚下就是整片云海与星辰倒影',
      memory: '守到深夜拍下了银河倒映在盐湖里的延时摄影，零下的风吹得手抖但完全值得！',
      tags: ['天空之镜', '星空摄影'],
      beenHereUids: [],
    },
    {
      ownerUid: '100003',
      creatorUid: '100003',
      province: '四川',
      city: '甘孜藏族自治州',
      town: '稻城县·亚丁村',
      placeName: '甘孜藏族自治州·稻城亚丁',
      lng: 100.2965,
      lat: 28.4631,
      status: 'visited',
      visitedAt: '2026-08-14',
      note: '徒步牛奶海与五色海，央迈勇雪峰近在咫尺',
      memory: '海拔四千六百米的每一步都在喘气，但看到翡翠色海子那一瞬间眼眶都热了。',
      tags: ['川西自驾', '雪山徒步'],
      beenHereUids: ['100001'],
    },
    {
      ownerUid: '100003',
      creatorUid: '100003',
      province: '甘肃',
      city: '张掖市',
      town: '临泽县·七彩丹霞',
      placeName: '张掖市·七彩丹霞地质公园',
      lng: 100.0725,
      lat: 38.9693,
      status: 'visited',
      visitedAt: '2026-07-16',
      note: '雨后初晴的丹霞像打翻的调色盘',
      memory: '四号观景台等到落日余晖洒满山脊，无人机升空那一刻感觉像在外星球。',
      tags: ['青甘大环线', '航拍大片'],
      beenHereUids: [],
    },
    {
      ownerUid: '100003',
      creatorUid: '100003',
      province: '内蒙古',
      city: '呼伦贝尔市',
      town: '额尔古纳湿地',
      placeName: '呼伦贝尔市·额尔古纳湿地',
      lng: 120.1753,
      lat: 50.2442,
      status: 'visited',
      visitedAt: '2026-06-29',
      note: '一望无际的草原公路与成群牛羊',
      memory: '摇下车窗放着公路摇滚开过莫日格勒河，夏天的呼伦贝尔风里全是青草香。',
      tags: ['草原自驾', '公路片'],
      beenHereUids: [],
    },
    {
      ownerUid: '100003',
      creatorUid: '100003',
      province: '西藏',
      city: '林芝市',
      town: '米林市·索松村',
      placeName: '林芝市·索松村·南迦巴瓦观景台',
      lng: 94.9228,
      lat: 29.6272,
      status: 'visited',
      visitedAt: '2026-04-02',
      note: '运气爆棚守到了南迦巴瓦峰日照金山全貌！',
      memory: '野桃花开满雅鲁藏布江畔，傍晚云层散开露出了整座羞女峰，快门按到停不下来。',
      tags: ['日照金山', '林芝桃花'],
      beenHereUids: [],
    },
    {
      ownerUid: '100003',
      creatorUid: '100003',
      province: '冰岛',
      city: '雷克雅未克',
      town: '斯奈山半岛·教会山',
      placeName: '冰岛·斯奈山半岛·教会山',
      lng: -23.3069,
      lat: 64.9263,
      status: 'wishlist',
      visitedAt: '',
      note: '终极摄影梦想：在冰岛环岛追一场漫天飞舞的绿色极光',
      memory: '已经在研究一号公路冬季自驾攻略了，等攒够设备与假期就去拍大片！',
      tags: ['冰岛极光', '终极公路梦'],
      joinWishUids: ['100001'],
    },
  ];

  const existsStmt = db.prepare('SELECT id FROM markers WHERE world_id = ? AND place_name = ?');
  const insertMarker = db.prepare(
    `INSERT INTO markers (world_id, creator_id, province, city, town, place_name, lng, lat, status, visited_at, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertMemory = db.prepare(
    `INSERT INTO memories (marker_id, world_id, author_id, parent_id, reply_to_user_id, content, images_json, tags_json, visit_date, visibility)
     VALUES (?, ?, ?, NULL, NULL, ?, '[]', ?, ?, 'public')`
  );
  const insertReaction = db.prepare(
    `INSERT OR IGNORE INTO marker_reactions (marker_id, user_id, type, meta) VALUES (?, ?, ?, ?)`
  );

  let added = 0;
  for (const s of samples) {
    const worldId = mainWorldByUid[s.ownerUid];
    const creatorId = demoUsers[s.creatorUid] || demoUsers[s.ownerUid];
    if (!worldId || !creatorId) continue;
    if (existsStmt.get(worldId, s.placeName)) continue;

    const res = insertMarker.run(
      worldId,
      creatorId,
      s.province,
      s.city,
      s.town,
      s.placeName,
      s.lng,
      s.lat,
      s.status,
      s.visitedAt || '',
      s.note
    );
    const markerId = Number(res.lastInsertRowid);
    added += 1;

    if (s.memory) {
      insertMemory.run(
        markerId,
        worldId,
        creatorId,
        s.memory,
        JSON.stringify(s.tags || []),
        s.visitedAt || ''
      );
    }

    for (const uid of s.beenHereUids || []) {
      if (demoUsers[uid]) {
        insertReaction.run(markerId, demoUsers[uid], 'been_here', '');
      }
    }
    for (const uid of s.joinWishUids || []) {
      if (demoUsers[uid]) {
        insertReaction.run(markerId, demoUsers[uid], 'join_wish', '今年一起出发');
      }
    }
  }

  return added;
}

// Idempotently seed rich public Plaza custom worlds so the Home Card Plaza feels alive immediately
function seedDemoPlazaWorlds() {
  let seeded = 0;
  const u1 = db.prepare(`SELECT id FROM users WHERE uid = '100001'`).get();
  const u2 = db.prepare(`SELECT id FROM users WHERE uid = '100002'`).get();
  const u3 = db.prepare(`SELECT id FROM users WHERE uid = '100003'`).get();
  if (!u1 || !u2 || !u3) return 0;

  // Ensure a 4th plaza traveler (not yet friend of 100001) exists so users can discover strangers on the Plaza
  let u4 = db.prepare(`SELECT id FROM users WHERE uid = '100004'`).get();
  if (!u4) {
    const hash = bcrypt.hashSync('123456', 10);
    const u4Id = Number(
      db
        .prepare(
          `INSERT INTO users (uid, username, nickname, password_hash, avatar_color, bio, main_world_privacy)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          '100004',
          'suwanqing',
          '苏晚晴',
          hash,
          'linear-gradient(135deg,#fb923c,#ec4899)',
          '追着橘子海日落环游海岸线的小岛收集家 🌅',
          'public'
        ).lastInsertRowid
    );
    const wMain4 = Number(
      db
        .prepare(
          `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme)
           VALUES (?, 'main', ?, ?, ?, ?)`
        )
        .run('MAIN_100004', '苏晚晴的主世界', '海岸线、咖啡馆与晚风日记', u4Id, 'sunset-coral')
        .lastInsertRowid
    );
    db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(
      wMain4,
      u4Id
    );
    u4 = { id: u4Id };
    seeded += 1;
  }

  const now = Date.now();
  const fmtOffset = (hoursAgo) =>
    new Date(now - hoursAgo * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  // Publish existing demo worlds 884210 & 662026 to the Plaza if never published yet
  const w884210 = db.prepare(`SELECT id, share_to_plaza, plaza_published_at FROM worlds WHERE code = '884210'`).get();
  if (w884210 && !w884210.plaza_published_at) {
    db.prepare(
      `UPDATE worlds SET share_to_plaza = 1, privacy = 'public', template = 'graduation',
       plaza_published_at = ?, plaza_tagline = ? WHERE id = ?`
    ).run(
      fmtOffset(3),
      '从洱海双廊到甘孜新都桥，404 寝室把青春散落的光点都存进了这张毕业共建星图 ✨',
      w884210.id
    );
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(w884210.id, u2.id);
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(w884210.id, u3.id);
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(w884210.id, u4.id);
    seeded += 1;
  }

  const w662026 = db.prepare(`SELECT id, share_to_plaza, plaza_published_at FROM worlds WHERE code = '662026'`).get();
  if (w662026 && !w662026.plaza_published_at) {
    db.prepare(
      `UPDATE worlds SET share_to_plaza = 1, privacy = 'public', template = 'treasure',
       plaza_published_at = ?, plaza_tagline = ? WHERE id = ?`
    ).run(
      fmtOffset(7),
      '周末两天逃离写字楼！专门收藏江南水乡、摇橹船与清晨糯米糕的小众慢游地图 🍵',
      w662026.id
    );
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(w662026.id, u1.id);
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(w662026.id, u4.id);
    seeded += 1;
  }

  const insertMarker = db.prepare(
    `INSERT INTO markers (world_id, creator_id, province, city, town, place_name, lng, lat, status, visited_at, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertMemory = db.prepare(
    `INSERT INTO memories (marker_id, world_id, author_id, parent_id, reply_to_user_id, content, images_json, tags_json, visit_date, visibility)
     VALUES (?, ?, ?, NULL, NULL, ?, '[]', ?, ?, 'public')`
  );

  // Plaza Custom World 3: 775201 by 陈宇 (friend)
  if (!db.prepare(`SELECT id FROM worlds WHERE code = '775201'`).get()) {
    const wId = Number(
      db
        .prepare(
          `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme, template, privacy, share_to_plaza, plaza_published_at, plaza_tagline)
           VALUES ('775201', 'custom', ?, ?, ?, 'deep-cyan', 'treasure', 'public', 1, ?, ?)`
        )
        .run(
          '318 川西追星与胶片公路',
          '整理了 318 国道沿线最适合拍银河、日照金山和停车发呆的私藏观景机位，欢迎公路党一起补充！',
          u3.id,
          fmtOffset(2),
          '翻过折多山、在鱼子西守日落、在理塘喝酥油茶——把一路向西的胶片机位全标在这张图上 🚗🌌'
        ).lastInsertRowid
    );
    db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(wId, u3.id);
    db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'member')`).run(wId, u2.id);

    const mA = Number(
      insertMarker.run(wId, u3.id, '四川', '甘孜藏族自治州', '康定·鱼子西星空营地', '甘孜·鱼子西星空营地', 101.5194, 30.0889, 'visited', '2026-08-11', '360° 环视贡嘎与雅拉雪山，日落粉紫色晚霞封神').lastInsertRowid
    );
    insertMarker.run(wId, u3.id, '四川', '甘孜藏族自治州', '理塘·勒通古镇', '甘孜·理塘勒通古镇', 100.2699, 29.9968, 'visited', '2026-08-13', '海拔四千米天空之城，巷子里的藏餐馆超温暖');
    insertMarker.run(wId, u2.id, '四川', '甘孜藏族自治州', '稻城·亚丁村', '甘孜·稻城亚丁村', 100.3489, 28.4582, 'visited', '2026-08-15', '徒步牛奶海虽然喘到怀疑人生，但蓝得像宝石');
    insertMarker.run(wId, u3.id, '西藏', '林芝市', '索松村·南迦巴瓦观景台', '林芝·索松村观景台', 94.9182, 29.5567, 'wishlist', '', '明年三月桃花季一定要去蹲一次完整的南迦巴瓦日照金山');
    insertMemory.run(
      mA,
      wId,
      u3.id,
      '零下三度架着三脚架等了两个小时，当贡嘎雪山顶被最后一道金光点亮的时候，全场都在欢呼。强烈建议带羽绒服和热姜茶！',
      JSON.stringify(['318自驾', '日照金山', '星空机位']),
      '2026-08-11'
    );
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(wId, u2.id);
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(wId, u4.id);
    seeded += 1;
  }

  // Plaza Custom World 4: 520818 by 苏晚晴 (Plaza stranger, lets users test adding friend & joining!)
  if (!db.prepare(`SELECT id FROM worlds WHERE code = '520818'`).get()) {
    const wId = Number(
      db
        .prepare(
          `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme, template, privacy, share_to_plaza, plaza_published_at, plaza_tagline)
           VALUES ('520818', 'custom', ?, ?, ?, 'sunset-coral', 'wishlist_pool', 'public', 1, ?, ?)`
        )
        .run(
          '海岛日落与私藏小店清单',
          '收集中国最治愈的看海小岛、蓝眼泪海岸与临海独立咖啡馆，看到想去的小岛直接进来举手约搭子！',
          u4.id,
          fmtOffset(1),
          '每次工作累到想逃跑，就打开这张海岛地图挑一座有海风和橘子海的小岛出发 🌊🍊'
        ).lastInsertRowid
    );
    db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(wId, u4.id);

    const mB = Number(
      insertMarker.run(wId, u4.id, '浙江', '舟山市', '普陀区·东极岛庙子湖', '舟山·东极岛庙子湖', 122.6845, 30.1932, 'visited', '2026-07-18', '坐两小时船才到的蓝色海水，灯塔下的日出太治愈了').lastInsertRowid
    );
    insertMarker.run(wId, u4.id, '福建', '福州市', '平潭·北部生态廊道', '福州·平潭北部生态廊道', 119.7495, 25.6352, 'visited', '2026-06-09', '白色大风车沿着海岸线排开，傍晚骑小电驴超自由');
    insertMarker.run(wId, u4.id, '山东', '烟台市', '牟平区·养马岛后海', '烟台·养马岛果冻海', 121.6089, 37.4562, 'visited', '2026-08-03', '晴天正午真的是透明薄荷色果冻海！');
    insertMarker.run(wId, u4.id, '广西', '北海市', '涠洲岛·滴水丹屏', '北海·涠洲岛滴水丹屏', 109.0928, 21.0285, 'wishlist', '', '想在冬天去涠洲岛住一周，每天傍晚在火山岩边等日落');
    insertMemory.run(
      mB,
      wId,
      u4.id,
      '在庙子湖的山坡民宿醒来，推开窗就是整片发亮的太平洋。傍晚沿着海边公路散步，和路过的陌生旅人拼桌吃了海鲜面，快乐其实很简单。',
      JSON.stringify(['海岛慢游', '橘子海', '咖啡馆']),
      '2026-07-18'
    );
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(wId, u2.id);
    db.prepare('INSERT OR IGNORE INTO world_likes (world_id, user_id) VALUES (?, ?)').run(wId, u3.id);
    seeded += 1;
  }

  return seeded;
}
