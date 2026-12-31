// ==================== 關卡清單與三大聖域＋獨立魔王關配置（6 + 6 + 6 + 1，共 19 關） ====================
const LEVELS = [
  { id: 1, title: "三邊神之眼", subtitle: "直角三角形三邊辨識", island: "微風丘陵", sea: 1, icon: "👁️", color: "from-emerald-400 to-green-600", borderColor: "border-green-800" },
  { id: 2, title: "比值之密碼", subtitle: "銳角三角比定義", island: "珊瑚神殿", sea: 1, icon: "🧩", color: "from-teal-400 to-cyan-600", borderColor: "border-cyan-800" },
  { id: 3, title: "未知邊獵人", subtitle: "畢氏定理與比值", island: "迷霧洞窟", sea: 1, icon: "🔍", color: "from-indigo-400 to-blue-600", borderColor: "border-indigo-800" },
  { id: 4, title: "黃金神殿", subtitle: "30°, 45°, 60°特殊角", island: "太陽金字塔", sea: 1, icon: "☀️", color: "from-amber-400 to-yellow-600", borderColor: "border-yellow-800" },
  { id: 5, title: "三大關係試煉", subtitle: "餘角・平方・商數等式速配", island: "晨曦沙灘", sea: 1, icon: "🌅", color: "from-sky-400 to-blue-600", borderColor: "border-blue-800" },
  { id: 6, title: "知一求二聖殿", subtitle: "整數與根式三角比推導", island: "凱旋高台", sea: 1, icon: "📐", color: "from-emerald-500 to-teal-700", borderColor: "border-teal-900" },
  { id: 7, title: "廣義角舵手：象限航行", subtitle: "5° 旋鈕定向 × 象限與軸上角判別", island: "旋風群礁", sea: 2, icon: "🧭", color: "from-sky-400 to-indigo-600", borderColor: "border-indigo-800" },
  { id: 8, title: "同界角星爆", subtitle: "同界角星座一筆連", island: "星雲高台", sea: 2, icon: "🫧", color: "from-fuchsia-500 to-indigo-700", borderColor: "border-indigo-900" },
  { id: 9, title: "坐標網格建築師", subtitle: "(x, y, r) 拖曳建構廣義角", island: "星象群礁", sea: 2, icon: "🎯", color: "from-cyan-400 to-blue-600", borderColor: "border-blue-800" },
  { id: 10, title: "星象羅盤師", subtitle: "廣義特殊角與象限角旋轉推導", island: "星軌聖壇", sea: 2, icon: "🔭", color: "from-violet-500 to-indigo-700", borderColor: "border-indigo-900" },
  { id: 11, title: "正負傳送帶", subtitle: "象限定位與三角比正負", island: "四象限祭壇", sea: 2, icon: "⚡", color: "from-rose-500 to-indigo-700", borderColor: "border-indigo-900" },
  { id: 12, title: "廣轉銳密碼輪", subtitle: "廣義角化為銳角變換（四大公式）", island: "星海彼端", sea: 2, icon: "🔑", color: "from-amber-400 to-indigo-600", borderColor: "border-indigo-900" },
  { id: 13, title: "知一解碼終端", subtitle: "三區密鑰驗證 × IC 晶片解碼（廣義角知一求一）", island: "烈日火山", sea: 3, icon: "💻", color: "from-violet-600 to-purple-800", borderColor: "border-purple-950" },
  { id: 14, title: "極坐標對接站", subtitle: "星際飛船 [r,θ] × 無人機 (x,y) 雙坐標對接", island: "極光觀測站", sea: 3, icon: "🚀", color: "from-cyan-500 to-indigo-700", borderColor: "border-indigo-950" },
  { id: 15, title: "面積公式殿堂", subtitle: "鎖定兩鄰邊與夾角 • Δ = ½ab sin C", island: "翠光神殿", sea: 3, icon: "📐", color: "from-emerald-500 to-teal-700", borderColor: "border-teal-950" },
  { id: 16, title: "正弦定理殿堂", subtitle: "配對對邊與對角 • a/sinA = b/sinB = 2R", island: "星橋高台", sea: 3, icon: "🌉", color: "from-sky-500 to-indigo-700", borderColor: "border-indigo-950" },
  { id: 17, title: "餘弦定理殿堂", subtitle: "鄰邊夾角與對邊代入 • c² = a²+b²−2ab cos C", island: "黃金天平", sea: 3, icon: "⚖️", color: "from-amber-500 to-orange-700", borderColor: "border-amber-950" },
  { id: 18, title: "暗夜燈塔測繪師", subtitle: "探照燈掃海 × 巡航測繪車 × 雷達測距", island: "燈塔群島", sea: 3, icon: "🔦", color: "from-cyan-600 to-blue-800", borderColor: "border-blue-950" }
];

// 各關卡累積星數開放門檻（前三關直接開放，後續依累積總星數解鎖）
const LEVEL_STAR_REQUIREMENTS = {
  1: 0, 2: 1, 3: 2,
  4: 4, 5: 6, 6: 8,
  7: 10, 8: 12, 9: 14, 10: 16, 11: 18, 12: 19,
  13: 20, 14: 22, 15: 24, 16: 26, 17: 28, 18: 30,
  19: 32
};

export { LEVELS, LEVEL_STAR_REQUIREMENTS };
