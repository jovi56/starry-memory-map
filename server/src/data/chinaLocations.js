// Built-in China cities, iconic landmarks, and famous towns/districts
// Used for offline zero-API-key search & default landmark lighting.
// Can be extended with AMap/Tencent Map Web API when AMAP_KEY is provided.

export const CHINA_LOCATIONS = [
  {
    province: '北京',
    city: '北京市',
    landmark: '天安门广场',
    lng: 116.3974,
    lat: 39.9093,
    towns: [
      { name: '南锣鼓巷', lng: 116.4034, lat: 39.9374 },
      { name: '古北水镇', lng: 117.2721, lat: 40.6462 },
      { name: '三里屯街道', lng: 116.4541, lat: 39.9348 },
      { name: '颐和园·青龙桥', lng: 116.2755, lat: 39.9999 },
    ],
  },
  {
    province: '上海',
    city: '上海市',
    landmark: '外滩',
    lng: 121.4903,
    lat: 31.2397,
    towns: [
      { name: '朱家角镇', lng: 121.0537, lat: 31.1112 },
      { name: '新场古镇', lng: 121.6442, lat: 31.0285 },
      { name: '武康路·湖南街道', lng: 121.4384, lat: 31.2065 },
      { name: '陆家嘴街道', lng: 121.4998, lat: 31.2397 },
    ],
  },
  {
    province: '浙江',
    city: '杭州市',
    landmark: '西湖断桥',
    lng: 120.1516,
    lat: 30.2591,
    towns: [
      { name: '西湖区·龙井村', lng: 120.1112, lat: 30.2215 },
      { name: '塘栖镇', lng: 120.1843, lat: 30.4664 },
      { name: '径山镇', lng: 119.8648, lat: 30.3916 },
      { name: '河坊街·清波街道', lng: 120.1684, lat: 30.2407 },
    ],
  },
  {
    province: '浙江',
    city: '嘉兴市',
    landmark: '南湖红船',
    lng: 120.7615,
    lat: 30.745,
    towns: [
      { name: '乌镇', lng: 120.4871, lat: 30.7463 },
      { name: '西塘镇', lng: 120.8919, lat: 30.9465 },
    ],
  },
  {
    province: '浙江',
    city: '宁波市',
    landmark: '天一广场',
    lng: 121.5503,
    lat: 29.8746,
    towns: [
      { name: '慈城镇', lng: 121.4488, lat: 29.9854 },
      { name: '象山石浦镇', lng: 121.9337, lat: 29.2054 },
    ],
  },
  {
    province: '江苏',
    city: '南京市',
    landmark: '夫子庙秦淮河',
    lng: 118.7892,
    lat: 32.0211,
    towns: [
      { name: '高淳老街·淳溪街道', lng: 118.8762, lat: 31.3266 },
      { name: '汤山街道', lng: 119.0442, lat: 32.0543 },
      { name: '玄武湖街道', lng: 118.7981, lat: 32.0725 },
    ],
  },
  {
    province: '江苏',
    city: '苏州市',
    landmark: '东方之门·金鸡湖',
    lng: 120.6819,
    lat: 31.3185,
    towns: [
      { name: '周庄镇', lng: 120.8511, lat: 31.1165 },
      { name: '同里镇', lng: 120.7204, lat: 31.1585 },
      { name: '平江街道', lng: 120.6352, lat: 31.3137 },
      { name: '木渎镇', lng: 120.5177, lat: 31.2537 },
    ],
  },
  {
    province: '四川',
    city: '成都市',
    landmark: '春熙路太古里',
    lng: 104.0815,
    lat: 30.6542,
    towns: [
      { name: '黄龙溪镇', lng: 103.9721, lat: 30.3176 },
      { name: '街子古镇', lng: 103.5621, lat: 30.8185 },
      { name: '青城山镇', lng: 103.5692, lat: 30.9016 },
      { name: '玉林街道', lng: 104.0582, lat: 30.6311 },
    ],
  },
  {
    province: '四川',
    city: '甘孜藏族自治州',
    landmark: '康定情歌广场',
    lng: 101.9623,
    lat: 30.0495,
    towns: [
      { name: '新都桥镇', lng: 101.4912, lat: 30.0456 },
      { name: '香格里拉镇·稻城亚丁', lng: 100.3021, lat: 28.4631 },
      { name: '塔公镇', lng: 101.5192, lat: 30.3164 },
    ],
  },
  {
    province: '重庆',
    city: '重庆市',
    landmark: '洪崖洞·解放碑',
    lng: 106.5784,
    lat: 29.563,
    towns: [
      { name: '磁器口街道', lng: 106.4533, lat: 29.5801 },
      { name: '仙女山街道', lng: 107.7421, lat: 29.4391 },
      { name: '南滨路·南坪街道', lng: 106.5882, lat: 29.5471 },
    ],
  },
  {
    province: '云南',
    city: '大理白族自治州',
    landmark: '洱海生态廊道',
    lng: 100.2257,
    lat: 25.5894,
    towns: [
      { name: '双廊镇', lng: 100.1932, lat: 25.9102 },
      { name: '喜洲镇', lng: 100.1342, lat: 25.8534 },
      { name: '大理镇·古城', lng: 100.1636, lat: 25.6939 },
      { name: '沙溪古镇', lng: 99.8521, lat: 26.3182 },
    ],
  },
  {
    province: '云南',
    city: '丽江市',
    landmark: '丽江古城大水车',
    lng: 100.233,
    lat: 26.8721,
    towns: [
      { name: '束河古镇', lng: 100.2072, lat: 26.9219 },
      { name: '白沙镇', lng: 100.2194, lat: 26.9602 },
      { name: '玉龙雪山·大具乡', lng: 100.2189, lat: 27.1436 },
    ],
  },
  {
    province: '云南',
    city: '昆明市',
    landmark: '滇池海埂大坝',
    lng: 102.6602,
    lat: 24.9712,
    towns: [
      { name: '官渡古镇', lng: 102.7575, lat: 24.9565 },
      { name: '斗南街道', lng: 102.7931, lat: 24.9012 },
    ],
  },
  {
    province: '广东',
    city: '广州市',
    landmark: '广州塔小蛮腰',
    lng: 113.3245,
    lat: 23.1064,
    towns: [
      { name: '沙湾古镇', lng: 113.3468, lat: 22.9056 },
      { name: '永庆坊·多宝街道', lng: 113.2412, lat: 23.1168 },
      { name: '东山口·新河浦', lng: 113.2965, lat: 23.1221 },
    ],
  },
  {
    province: '广东',
    city: '深圳市',
    landmark: '深圳湾公园',
    lng: 113.9522,
    lat: 22.5218,
    towns: [
      { name: '大鹏所城·大鹏街道', lng: 114.4822, lat: 22.5961 },
      { name: '南澳街道·较场尾', lng: 114.4876, lat: 22.5892 },
      { name: '甘坑古镇', lng: 114.1271, lat: 22.6512 },
    ],
  },
  {
    province: '福建',
    city: '厦门市',
    landmark: '鼓浪屿日光岩',
    lng: 118.0642,
    lat: 24.4452,
    towns: [
      { name: '曾厝垵·滨海街道', lng: 118.1243, lat: 24.4267 },
      { name: '沙坡尾·厦港街道', lng: 118.0884, lat: 24.4368 },
    ],
  },
  {
    province: '福建',
    city: '泉州市',
    landmark: '西街开元寺',
    lng: 118.5865,
    lat: 24.9142,
    towns: [
      { name: '蟳埔村·东海街道', lng: 118.6368, lat: 24.8725 },
      { name: '崇武镇', lng: 118.9284, lat: 24.8819 },
    ],
  },
  {
    province: '陕西',
    city: '西安市',
    landmark: '大雁塔·大唐不夜城',
    lng: 108.9642,
    lat: 34.2192,
    towns: [
      { name: '回民街·北院门街道', lng: 108.9412, lat: 34.2652 },
      { name: '袁家村·烟霞镇', lng: 108.5321, lat: 34.5681 },
      { name: '华清宫·骊山街道', lng: 109.2145, lat: 34.3651 },
    ],
  },
  {
    province: '湖北',
    city: '武汉市',
    landmark: '黄鹤楼',
    lng: 114.3025,
    lat: 30.5446,
    towns: [
      { name: '昙华林·粮道街', lng: 114.3168, lat: 30.5528 },
      { name: '东湖磨山风景区', lng: 114.4092, lat: 30.5512 },
    ],
  },
  {
    province: '湖南',
    city: '长沙市',
    landmark: '橘子洲头',
    lng: 112.9612,
    lat: 28.1945,
    towns: [
      { name: '靖港古镇', lng: 112.7851, lat: 28.4581 },
      { name: '岳麓山·橘子洲街道', lng: 112.9382, lat: 28.1842 },
    ],
  },
  {
    province: '湖南',
    city: '湘西土家族苗族自治州',
    landmark: '凤凰古城沱江',
    lng: 109.5992,
    lat: 27.9482,
    towns: [
      { name: '芙蓉镇', lng: 109.9462, lat: 28.7422 },
      { name: '边城茶峒镇', lng: 109.0482, lat: 28.5162 },
    ],
  },
  {
    province: '山东',
    city: '青岛市',
    landmark: '栈桥',
    lng: 120.3192,
    lat: 36.0604,
    towns: [
      { name: '八大关街道', lng: 120.3471, lat: 36.0542 },
      { name: '崂山青山渔村', lng: 120.6921, lat: 36.1781 },
    ],
  },
  {
    province: '天津',
    city: '天津市',
    landmark: '天津之眼',
    lng: 117.1862,
    lat: 39.1525,
    towns: [
      { name: '杨柳青镇', lng: 117.0112, lat: 39.1312 },
      { name: '五大道街道', lng: 117.2051, lat: 39.1125 },
    ],
  },
  {
    province: '黑龙江',
    city: '哈尔滨市',
    landmark: '圣索菲亚教堂',
    lng: 126.6272,
    lat: 45.7704,
    towns: [
      { name: '中央大街街道', lng: 126.6212, lat: 45.7745 },
      { name: '太阳岛街道', lng: 126.5912, lat: 45.7921 },
    ],
  },
  {
    province: '吉林',
    city: '延边朝鲜族自治州',
    landmark: '延吉网红弹幕墙',
    lng: 129.5089,
    lat: 42.8912,
    towns: [
      { name: '二道白河镇·长白山', lng: 128.1182, lat: 42.4162 },
    ],
  },
  {
    province: '辽宁',
    city: '大连市',
    landmark: '星海广场',
    lng: 121.5882,
    lat: 38.8825,
    towns: [
      { name: '渔人码头·虎滩街道', lng: 121.6821, lat: 38.8742 },
    ],
  },
  {
    province: '新疆',
    city: '阿勒泰地区',
    landmark: '喀纳斯湖',
    lng: 87.0321,
    lat: 48.7121,
    towns: [
      { name: '禾木村·禾木哈纳斯乡', lng: 87.4412, lat: 48.5692 },
      { name: '布尔津镇', lng: 86.8612, lat: 47.7012 },
    ],
  },
  {
    province: '新疆',
    city: '伊犁哈萨克自治州',
    landmark: '赛里木湖',
    lng: 81.1682,
    lat: 44.5962,
    towns: [
      { name: '那拉提镇', lng: 84.0121, lat: 43.3182 },
      { name: '喀拉峻·特克斯镇', lng: 81.8412, lat: 43.2142 },
    ],
  },
  {
    province: '新疆',
    city: '乌鲁木齐市',
    landmark: '国际大巴扎',
    lng: 87.6168,
    lat: 43.7765,
    towns: [
      { name: '天山天池·三工河乡', lng: 88.1282, lat: 43.8852 },
    ],
  },
  {
    province: '西藏',
    city: '拉萨市',
    landmark: '布达拉宫',
    lng: 91.1172,
    lat: 29.6552,
    towns: [
      { name: '八廓街道', lng: 91.1322, lat: 29.6525 },
      { name: '纳木错·当雄镇', lng: 90.9612, lat: 30.7212 },
    ],
  },
  {
    province: '青海',
    city: '海西蒙古族藏族自治州',
    landmark: '茶卡盐湖',
    lng: 99.0782,
    lat: 36.7842,
    towns: [
      { name: '茶卡镇', lng: 99.0821, lat: 36.7912 },
      { name: '大柴旦镇·翡翠湖', lng: 95.3512, lat: 37.8521 },
    ],
  },
  {
    province: '甘肃',
    city: '酒泉市',
    landmark: '鸣沙山月牙泉',
    lng: 94.6682,
    lat: 40.0882,
    towns: [
      { name: '敦煌沙州镇', lng: 94.6612, lat: 40.1421 },
      { name: '莫高镇', lng: 94.8092, lat: 40.0412 },
    ],
  },
  {
    province: '海南',
    city: '三亚市',
    landmark: '亚龙湾',
    lng: 109.6382,
    lat: 18.2025,
    towns: [
      { name: '天涯镇·蓝白小镇', lng: 109.3352, lat: 18.2972 },
      { name: '后海村·海棠湾镇', lng: 109.7342, lat: 18.2882 },
    ],
  },
  {
    province: '广西',
    city: '桂林市',
    landmark: '象鼻山',
    lng: 110.2952,
    lat: 25.2682,
    towns: [
      { name: '阳朔镇·西街', lng: 110.4962, lat: 24.7782 },
      { name: '兴坪古镇', lng: 110.5282, lat: 24.9182 },
    ],
  },
  {
    province: '贵州',
    city: '黔东南苗族侗族自治州',
    landmark: '西江千户苗寨',
    lng: 108.1721,
    lat: 26.4942,
    towns: [
      { name: '西江镇', lng: 108.1762, lat: 26.4972 },
      { name: '肇兴镇·侗寨', lng: 109.1682, lat: 25.9082 },
    ],
  },
  {
    province: '安徽',
    city: '黄山市',
    landmark: '黄山光明顶',
    lng: 118.1692,
    lat: 30.1325,
    towns: [
      { name: '宏村镇', lng: 117.9882, lat: 30.0025 },
      { name: '西递镇', lng: 117.9912, lat: 29.9042 },
      { name: '呈坎镇', lng: 118.2882, lat: 29.9212 },
    ],
  },
  {
    province: '江西',
    city: '景德镇市',
    landmark: '陶溪川文创街区',
    lng: 117.2242,
    lat: 29.2952,
    towns: [
      { name: '三宝村·竟成镇', lng: 117.2582, lat: 29.2612 },
      { name: '瑶里镇', lng: 117.5621, lat: 29.5121 },
    ],
  },
  {
    province: '江西',
    city: '上饶市',
    landmark: '望仙谷',
    lng: 118.0212,
    lat: 28.6982,
    towns: [
      { name: '篁岭·江湾镇', lng: 118.1282, lat: 29.3282 },
      { name: '望仙乡', lng: 118.0212, lat: 28.6982 },
    ],
  },
  {
    province: '内蒙古',
    city: '呼伦贝尔市',
    landmark: '莫尔格勒河草原',
    lng: 119.7652,
    lat: 49.4125,
    towns: [
      { name: '恩和俄罗斯族民族乡', lng: 119.9082, lat: 50.8182 },
      { name: '满洲里套娃景区', lng: 117.3782, lat: 49.5912 },
    ],
  },
  {
    province: '香港',
    city: '香港特别行政区',
    landmark: '维多利亚港',
    lng: 114.1694,
    lat: 22.2855,
    towns: [
      { name: '大澳渔村', lng: 113.8625, lat: 22.2542 },
      { name: '太平山顶', lng: 114.1492, lat: 22.2759 },
    ],
  },
  {
    province: '澳门',
    city: '澳门特别行政区',
    landmark: '大三巴牌坊',
    lng: 113.5408,
    lat: 22.1976,
    towns: [
      { name: '路环渔村', lng: 113.5532, lat: 22.1182 },
    ],
  },
  {
    province: '台湾',
    city: '台北市',
    landmark: '台北101',
    lng: 121.5645,
    lat: 25.0339,
    towns: [
      { name: '九份老街·瑞芳区', lng: 121.8452, lat: 25.1099 },
      { name: '淡水区', lng: 121.4406, lat: 25.1695 },
    ],
  },
];

export const WORLD_LOCATIONS = [
  {
    province: '日本',
    city: '东京',
    landmark: '东京塔',
    lng: 139.7454,
    lat: 35.6586,
    aliases: ['tokyo', 'japan', '涩谷', '浅草', '新宿'],
    towns: [
      { name: '涩谷·十字路口', lng: 139.7016, lat: 35.6595 },
      { name: '浅草寺·台东区', lng: 139.7967, lat: 35.7148 },
      { name: '新宿·歌舞伎町', lng: 139.7034, lat: 35.6938 },
      { name: '镰仓·江之岛', lng: 139.4803, lat: 35.2999 },
    ],
  },
  {
    province: '日本',
    city: '京都',
    landmark: '清水寺',
    lng: 135.785,
    lat: 34.9949,
    aliases: ['kyoto', '岚山', '祇园', '伏见稻荷'],
    towns: [
      { name: '祇园·花见小路', lng: 135.7751, lat: 35.0037 },
      { name: '岚山·渡月桥', lng: 135.6777, lat: 35.0129 },
      { name: '伏见稻荷大社', lng: 135.7727, lat: 34.9671 },
    ],
  },
  {
    province: '日本',
    city: '大阪',
    landmark: '道顿堀',
    lng: 135.5013,
    lat: 34.6687,
    aliases: ['osaka', '心斋桥', '环球影城'],
    towns: [
      { name: '心斋桥', lng: 135.5005, lat: 34.6751 },
      { name: '梅田蓝天大厦', lng: 135.4896, lat: 34.7053 },
    ],
  },
  {
    province: '韩国',
    city: '首尔',
    landmark: '南山首尔塔',
    lng: 126.9882,
    lat: 37.5512,
    aliases: ['seoul', 'korea', '明洞', '弘大', '景福宫'],
    towns: [
      { name: '明洞步行街', lng: 126.9858, lat: 37.5636 },
      { name: '弘大商圈', lng: 126.9237, lat: 37.5563 },
      { name: '北村韩屋村', lng: 126.9834, lat: 37.5826 },
    ],
  },
  {
    province: '泰国',
    city: '曼谷',
    landmark: '大皇宫',
    lng: 100.4913,
    lat: 13.75,
    aliases: ['bangkok', 'thailand', '清迈', '普吉'],
    towns: [
      { name: '考山路', lng: 100.497, lat: 13.7589 },
      { name: '郑王庙·湄南河', lng: 100.4888, lat: 13.7437 },
    ],
  },
  {
    province: '泰国',
    city: '清迈',
    landmark: '塔佩门',
    lng: 98.9935,
    lat: 18.7877,
    aliases: ['chiang mai', '宁曼路'],
    towns: [
      { name: '宁曼路', lng: 98.9675, lat: 18.7985 },
      { name: '素贴山双龙寺', lng: 98.9216, lat: 18.8049 },
    ],
  },
  {
    province: '新加坡',
    city: '新加坡',
    landmark: '滨海湾花园',
    lng: 103.8636,
    lat: 1.2816,
    aliases: ['singapore', '鱼尾狮', '圣淘沙'],
    towns: [
      { name: '鱼尾狮公园', lng: 103.8545, lat: 1.2868 },
      { name: '圣淘沙岛', lng: 103.8275, lat: 1.2494 },
    ],
  },
  {
    province: '法国',
    city: '巴黎',
    landmark: '埃菲尔铁塔',
    lng: 2.2945,
    lat: 48.8584,
    aliases: ['paris', 'france', '卢浮宫', '塞纳河', '蒙马特'],
    towns: [
      { name: '卢浮宫·第一区', lng: 2.3376, lat: 48.8606 },
      { name: '蒙马特高地', lng: 2.3431, lat: 48.8867 },
      { name: '香榭丽舍大街', lng: 2.3076, lat: 48.8698 },
    ],
  },
  {
    province: '英国',
    city: '伦敦',
    landmark: '大本钟·威斯敏斯特',
    lng: -0.1246,
    lat: 51.5007,
    aliases: ['london', 'uk', 'britain', '泰晤士河', '伦敦眼', '大英博物馆'],
    towns: [
      { name: '伦敦眼·南岸', lng: -0.1195, lat: 51.5033 },
      { name: '伦敦塔桥', lng: -0.0754, lat: 51.5055 },
      { name: '诺丁山', lng: -0.2054, lat: 51.5117 },
    ],
  },
  {
    province: '意大利',
    city: '罗马',
    landmark: '罗马斗兽场',
    lng: 12.4922,
    lat: 41.8902,
    aliases: ['rome', 'italy', '许愿池', '梵蒂冈'],
    towns: [
      { name: '特莱维喷泉', lng: 12.4833, lat: 41.9009 },
      { name: '西班牙广场', lng: 12.4823, lat: 41.9058 },
    ],
  },
  {
    province: '意大利',
    city: '威尼斯',
    landmark: '圣马可广场',
    lng: 12.3388,
    lat: 45.4342,
    aliases: ['venice', '布拉诺', '贡多拉'],
    towns: [
      { name: '里亚托桥', lng: 12.3359, lat: 45.438 },
      { name: '布拉诺彩色岛', lng: 12.4167, lat: 45.4854 },
    ],
  },
  {
    province: '瑞士',
    city: '因特拉肯',
    landmark: '少女峰',
    lng: 7.8632,
    lat: 46.6863,
    aliases: ['interlaken', 'switzerland', '瑞士', '格林德瓦', '苏黎世'],
    towns: [
      { name: '格林德瓦小镇', lng: 8.0414, lat: 46.6242 },
      { name: '劳特布龙嫩瀑布谷', lng: 7.9091, lat: 46.5935 },
    ],
  },
  {
    province: '西班牙',
    city: '巴塞罗那',
    landmark: '圣家堂',
    lng: 2.1744,
    lat: 41.4036,
    aliases: ['barcelona', 'spain', '高迪'],
    towns: [
      { name: '哥特区', lng: 2.1769, lat: 41.3833 },
      { name: '巴塞罗内塔海滩', lng: 2.1925, lat: 41.3784 },
    ],
  },
  {
    province: '荷兰',
    city: '阿姆斯特丹',
    landmark: '运河带',
    lng: 4.8952,
    lat: 52.3702,
    aliases: ['amsterdam', 'netherlands', '羊角村', '风车村'],
    towns: [
      { name: '赞瑟斯汉斯风车村', lng: 4.8165, lat: 52.4731 },
      { name: '羊角村', lng: 6.078, lat: 52.7401 },
    ],
  },
  {
    province: '冰岛',
    city: '雷克雅未克',
    landmark: '哈尔格林姆斯大教堂',
    lng: -21.9266,
    lat: 64.1417,
    aliases: ['reykjavik', 'iceland', '蓝湖', '黑沙滩', '极光'],
    towns: [
      { name: '蓝湖温泉', lng: -22.4495, lat: 63.8804 },
      { name: '维克黑沙滩', lng: -19.045, lat: 63.404 },
    ],
  },
  {
    province: '美国',
    city: '纽约',
    landmark: '时代广场·曼哈顿',
    lng: -73.9855,
    lat: 40.758,
    aliases: ['new york', 'nyc', 'usa', '自由女神', '布鲁克林', '中央公园'],
    towns: [
      { name: '自由女神像', lng: -74.0445, lat: 40.6892 },
      { name: '布鲁克林大桥', lng: -73.9969, lat: 40.7061 },
      { name: '中央公园', lng: -73.9654, lat: 40.7829 },
    ],
  },
  {
    province: '美国',
    city: '旧金山',
    landmark: '金门大桥',
    lng: -122.4783,
    lat: 37.8199,
    aliases: ['san francisco', 'sf', '渔人码头', '九曲花街'],
    towns: [
      { name: '渔人码头', lng: -122.4177, lat: 37.808 },
      { name: '九曲花街', lng: -122.4187, lat: 37.8021 },
    ],
  },
  {
    province: '美国',
    city: '洛杉矶',
    landmark: '格里菲斯天文台',
    lng: -118.3004,
    lat: 34.1184,
    aliases: ['los angeles', 'la', '好莱坞', '圣莫尼卡'],
    towns: [
      { name: '圣莫尼卡海滩', lng: -118.4962, lat: 34.0092 },
      { name: '好莱坞星光大道', lng: -118.3267, lat: 34.1016 },
    ],
  },
  {
    province: '加拿大',
    city: '温哥华',
    landmark: '斯坦利公园',
    lng: -123.1443,
    lat: 49.3043,
    aliases: ['vancouver', 'canada', '班夫'],
    towns: [
      { name: '煤气镇', lng: -123.1088, lat: 49.2833 },
      { name: '格兰维尔岛', lng: -123.134, lat: 49.2712 },
    ],
  },
  {
    province: '澳大利亚',
    city: '悉尼',
    landmark: '悉尼歌剧院',
    lng: 151.2153,
    lat: -33.8568,
    aliases: ['sydney', 'australia', '海港大桥', '邦迪海滩'],
    towns: [
      { name: '邦迪海滩', lng: 151.2743, lat: -33.8915 },
      { name: '达令港', lng: 151.199, lat: -33.8748 },
    ],
  },
  {
    province: '新西兰',
    city: '皇后镇',
    landmark: '瓦卡蒂普湖',
    lng: 168.6626,
    lat: -45.0312,
    aliases: ['queenstown', 'new zealand', '特卡波', '观星'],
    towns: [
      { name: '箭镇', lng: 168.8358, lat: -44.9425 },
      { name: '格林诺奇', lng: 168.3879, lat: -44.8503 },
    ],
  },
  {
    province: '土耳其',
    city: '伊斯坦布尔',
    landmark: '蓝色清真寺·博斯普鲁斯海峡',
    lng: 28.9768,
    lat: 41.0054,
    aliases: ['istanbul', 'turkey', '卡帕多奇亚'],
    towns: [
      { name: '加拉太塔', lng: 28.9741, lat: 41.0256 },
      { name: '格雷梅·卡帕多奇亚', lng: 34.8289, lat: 38.6431 },
    ],
  },
  {
    province: '阿联酋',
    city: '迪拜',
    landmark: '哈利法塔',
    lng: 55.2744,
    lat: 25.1972,
    aliases: ['dubai', 'uae', '棕榈岛'],
    towns: [
      { name: '朱美拉棕榈岛', lng: 55.139, lat: 25.1124 },
      { name: '迪拜老城区', lng: 55.2972, lat: 25.2631 },
    ],
  },
  {
    province: '埃及',
    city: '开罗',
    landmark: '吉萨金字塔',
    lng: 31.1342,
    lat: 29.9792,
    aliases: ['cairo', 'egypt', '尼罗河'],
    towns: [{ name: '哈利利集市', lng: 31.2622, lat: 30.0477 }],
  },
  {
    province: '巴西',
    city: '里约热内卢',
    landmark: '救世基督像',
    lng: -43.2105,
    lat: -22.9519,
    aliases: ['rio', 'brazil', '科帕卡巴纳'],
    towns: [{ name: '科帕卡巴纳海滩', lng: -43.1822, lat: -22.9711 }],
  },
];

export const ALL_LOCATIONS = [...CHINA_LOCATIONS, ...WORLD_LOCATIONS];

export function searchChinaLocations(keyword) {
  const q = (keyword || '').trim().toLowerCase();
  const results = [];
  for (const item of ALL_LOCATIONS) {
    const fullText = `${item.province}${item.city}${item.landmark}`.toLowerCase();
    const aliasMatch = Array.isArray(item.aliases)
      ? item.aliases.some((al) => al.toLowerCase().includes(q) || q.includes(al.toLowerCase()))
      : false;
    const cityMatch =
      !q ||
      item.province.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q) ||
      item.landmark.toLowerCase().includes(q) ||
      fullText.includes(q) ||
      (q.includes(item.city.toLowerCase()) && item.city.length >= 2) ||
      aliasMatch;
    if (cityMatch) {
      results.push({
        type: 'city',
        province: item.province,
        city: item.city,
        town: '',
        placeName: `${item.city}·${item.landmark}`,
        landmark: item.landmark,
        lng: item.lng,
        lat: item.lat,
      });
    }
    for (const t of item.towns) {
      if (!q || cityMatch || t.name.toLowerCase().includes(q)) {
        results.push({
          type: 'town',
          province: item.province,
          city: item.city,
          town: t.name,
          placeName: `${item.city}·${t.name}`,
          landmark: t.name,
          lng: t.lng,
          lat: t.lat,
        });
      }
    }
  }
  if (!q) {
    // Prioritize China domestic locations first, followed by popular global destinations
    const chinaSample = results.filter((r) =>
      CHINA_LOCATIONS.some((c) => c.city === r.city)
    ).slice(0, 18);
    const worldSample = results.filter((r) =>
      WORLD_LOCATIONS.some((w) => w.city === r.city)
    ).slice(0, 8);
    return [...chinaSample, ...worldSample].slice(0, 26);
  }
  return results.slice(0, 30);
}

export const searchWorldLocations = searchChinaLocations;

export function findNearestLocation(lng, lat, maxDegDist = 8) {
  let best = null;
  let minD = Infinity;
  for (const item of ALL_LOCATIONS) {
    const dLng = Math.min(Math.abs(item.lng - lng), 360 - Math.abs(item.lng - lng));
    const dLat = item.lat - lat;
    const d = Math.hypot(dLng, dLat);
    if (d < minD) {
      minD = d;
      best = item;
    }
  }
  if (!best || minD > maxDegDist) return null;
  return best;
}

export function findNearestCity(lng, lat) {
  return findNearestLocation(lng, lat, Infinity) || ALL_LOCATIONS[0];
}
