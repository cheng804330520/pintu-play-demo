/**
 * 200 关「二十卷时光相册」完整配置表（3:4 竖版钢笔淡彩 · 波浪式难度曲线 + 紧凑心跳倒计时）
 * - 第 1~10 卷（1~100 关）：童年夏日、大院顽童、老街初遇、田园牧歌、人间烟火、家里家外、百工匠心、胡同暮色、农家四时、岁时团圆
 * - 第 11~20 卷（101~200 关）：课间沸腾、九零青春、放学路上、巷口美味、老味人间、大院猫狗、乡野灵趣、旧城记忆、筒子楼影、灯火团圆
 * - 9 个本地分包（pkg_levels_1 ~ pkg_levels_9），单包均 < 2.9MB，全量 200 关总包体 < 27MB（稳居 30MB 红线内）
 */
(function (root) {
  var THEMES = [
    { id: 'summer', name: '童年夏日', desc: '蝉鸣、冰棍、校园课间与清凉夏夜', unlockCost: 0, color: '#558B5B' },
    { id: 'courtyard', name: '暖阳院落', desc: '大院猫狗、老土院与九零青春记忆', unlockCost: 80, color: '#D9822B' },
    { id: 'festival', name: '岁时年俗', desc: '老味道美食、腊月年货与万家团圆', unlockCost: 120, color: '#C84B31' },
    { id: 'market', name: '老街烟火', desc: '供销社、老街市集与绿皮车旧城光影', unlockCost: 160, color: '#8C6239' },
    { id: 'farm', name: '四季田园', desc: '插秧晒谷、乡野灵趣与满院丰收金黄', unlockCost: 200, color: '#A8762F' }
  ];

  var CHAPTERS = [
    { id: 'ch1', index: 1, name: '蝉鸣夏日', desc: '泥塘摸鱼、冰棍西瓜与夏夜露天电影', startLevel: 1, endLevel: 10, unlockCost: 0, color: '#558B5B' },
    { id: 'ch2', index: 2, name: '大院顽童', desc: '偷吃麦乳精、跨二八杠与院里疯玩的午后', startLevel: 11, endLevel: 20, unlockCost: 100, color: '#D9822B' },
    { id: 'ch3', index: 3, name: '老街初遇', desc: '供销社糖果、小人书摊与赶大集的喧闹', startLevel: 21, endLevel: 30, unlockCost: 120, color: '#8C6239' },
    { id: 'ch4', index: 4, name: '田园牧歌', desc: '小鸡羊羔、骑牛吹笛与荷塘麦场的乡野诗意', startLevel: 31, endLevel: 40, unlockCost: 140, color: '#6A8D39' },
    { id: 'ch5', index: 5, name: '人间烟火', desc: '爆米花、烤红薯、瓦罐煨汤与半程团圆饭', startLevel: 41, endLevel: 50, unlockCost: 160, color: '#C84B31' },
    { id: 'ch6', index: 6, name: '家里家外', desc: '缝纫机写作业、手摇拖拉机与四季院落日常', startLevel: 51, endLevel: 60, unlockCost: 180, color: '#B87333' },
    { id: 'ch7', index: 7, name: '百工匠心', desc: '修鞋弹棉花、打铁竹编与老茶馆的慢时光', startLevel: 61, endLevel: 70, unlockCost: 200, color: '#7A5C43' },
    { id: 'ch8', index: 8, name: '胡同暮色', desc: '石桌象棋、摇橹水巷、老戏台与夏夜大排档', startLevel: 71, endLevel: 80, unlockCost: 220, color: '#4F6D7A' },
    { id: 'ch9', index: 9, name: '农家四时', desc: '春耕插秧、采茶扬谷与晒秋满院的丰收红', startLevel: 81, endLevel: 90, unlockCost: 240, color: '#A8762F' },
    { id: 'ch10', index: 10, name: '岁时团圆', desc: '雪地捕雀、贴窗花包饺子与万家归林的晚霞', startLevel: 91, endLevel: 100, unlockCost: 260, color: '#B83B2A' },
    { id: 'ch11', index: 11, name: '课间沸腾', desc: '土操场、红白机与校门口的小摊车', startLevel: 101, endLevel: 110, unlockCost: 260, color: '#4E7B9E' },
    { id: 'ch12', index: 12, name: '九零青春', desc: '铅笔转磁带、纸飞机与跳房子的放学后', startLevel: 111, endLevel: 120, unlockCost: 260, color: '#5A7F5E' },
    { id: 'ch13', index: 13, name: '放学路上', desc: '被窝手电、糖炒栗子与热腾腾的铜火锅', startLevel: 121, endLevel: 130, unlockCost: 280, color: '#C26635' },
    { id: 'ch14', index: 14, name: '巷口美味', desc: '摇元宵、老街炸串、橘子汽水与烤白薯', startLevel: 131, endLevel: 140, unlockCost: 280, color: '#C84B31' },
    { id: 'ch15', index: 15, name: '老味人间', desc: '大花馍、绿皮车烧鸡与除夕年夜大圆桌', startLevel: 141, endLevel: 150, unlockCost: 300, color: '#B83B2A' },
    { id: 'ch16', index: 16, name: '大院猫狗', desc: '灶台橘猫、追车黄狗与屋檐燕子窝', startLevel: 151, endLevel: 160, unlockCost: 300, color: '#B87333' },
    { id: 'ch17', index: 17, name: '乡野灵趣', desc: '草垛小奶狗、夏夜荷塘蛙鸣与庭院鸽哨', startLevel: 161, endLevel: 170, unlockCost: 320, color: '#5E8A42' },
    { id: 'ch18', index: 18, name: '旧城记忆', desc: '绿皮火车月台、老照相馆与公园鸭子船', startLevel: 171, endLevel: 180, unlockCost: 320, color: '#4F6D7A' },
    { id: 'ch19', index: 19, name: '筒子楼影', desc: '冬储大白菜、旱冰场接龙与元宵花灯街', startLevel: 181, endLevel: 190, unlockCost: 340, color: '#7A5C43' },
    { id: 'ch20', index: 20, name: '灯火团圆', desc: '踩高跷、迎亲车队与古镇万家烟火团圆', startLevel: 191, endLevel: 200, unlockCost: 360, color: '#A63024' }
  ];

  var APPROVED_POOL = [
    'assets/levels/001.jpg',
    'subpackages/levels_1/002.jpg',
    'subpackages/levels_1/003.jpg',
    'subpackages/levels_1/004.jpg',
    'subpackages/levels_1/005.jpg',
    'subpackages/levels_1/007.jpg'
  ];

  var RAW_LEVELS = [
    // 第1卷《蝉鸣夏日》（前2关4x3保留存，第3-5关4x4首个卡点，第6-10关5x4线性爬坡）
    { id: 1, assetId: 1, chapterId: 'ch1', name: '村头大公鸡', rows: 4, cols: 3, hard: false, themeId: 'summer', ready: true, story: '端着半块窝窝头路过晒谷场，被村头护食的大红公鸡追得满院子哭喊。' },
    { id: 2, assetId: 3, chapterId: 'ch1', name: '泥塘捉泥鳅', rows: 4, cols: 3, hard: false, themeId: 'summer', ready: true, story: '裤腿卷到大腿根，满脸泥巴抓起滑溜溜的泥鳅，铁皮桶里装着一整个夏天。' },
    { id: 3, assetId: 5, chapterId: 'ch1', name: '三分钱冰棍', rows: 4, cols: 4, hard: false, themeId: 'summer', ready: true, story: '二八大杠后座的木箱掀开白棉被，冒出的丝丝冷气比神仙洞府还让人眼馋。' },
    { id: 4, assetId: 9, chapterId: 'ch1', name: '井水冰西瓜', rows: 4, cols: 4, hard: false, themeId: 'summer', ready: true, story: '老井木桶刚提上来的大西瓜咔嚓切开，埋头啃得满脸西瓜汁和黑瓜子。' },
    { id: 5, assetId: 15, chapterId: 'ch1', name: '压水井冲凉', rows: 4, cols: 4, hard: false, themeId: 'summer', ready: true, story: '盛夏午后按动铁铸压水井，清冽的井水哗啦冲在脑门上，从头凉快到脚底板。' },
    { id: 6, assetId: 18, chapterId: 'ch1', name: '树杈弹弓王', rows: 5, cols: 4, hard: false, themeId: 'summer', ready: true, story: '眯着一只眼拉满皮筋弹弓瞄准树上的知了，丝毫没察觉爷爷拎着小竹条已经站在身后。' },
    { id: 7, assetId: 22, chapterId: 'ch1', name: '竹竿粘知了', rows: 5, cols: 4, hard: false, themeId: 'summer', ready: true, story: '竹竿尖裹一团揉好的面筋，屏住呼吸踮起脚尖，轻轻往老榆树干上的大黑蝉翅膀上一粘。' },
    { id: 8, assetId: 20, chapterId: 'ch1', name: '河湾打水漂', rows: 5, cols: 4, hard: true, themeId: 'summer', ready: true, story: '挑一片最薄的青瓦片贴着水面甩出去，一二三四五六个水圈，大黄狗在岸边跟着欢叫。' },
    { id: 9, assetId: 8, chapterId: 'ch1', name: '捅了马蜂窝', rows: 5, cols: 4, hard: false, themeId: 'summer', ready: true, story: '一根竹竿捅下去，顶着破草帽抱头鼠窜，额头上的大包要肿好几天。' },
    { id: 10, assetId: 13, chapterId: 'ch1', name: '露天看电影', rows: 5, cols: 4, hard: true, themeId: 'summer', ready: true, story: '搬着小板凳挤在放映机光束下，趁电影还没开场伸手在白幕布上比划手影小狗。' },
    // 第2卷《大院顽童》（11-20关：温和进阶 5x4，困难关 5x5）
    { id: 11, assetId: 4, chapterId: 'ch2', name: '偷吃麦乳精', rows: 5, cols: 4, hard: false, themeId: 'courtyard', ready: true, story: '踩着小板凳偷挖一勺麦乳精干吃，还没咽下去就被推门进屋的妈妈抓了个正着。' },
    { id: 12, assetId: 12, chapterId: 'ch2', name: '跨二八大杠', rows: 5, cols: 4, hard: false, themeId: 'courtyard', ready: true, story: '人还没有车把高，把腿伸进大三角梁里斜着身子“掏裆骑车”，摇摇晃晃满村跑。' },
    { id: 13, assetId: 10, chapterId: 'ch2', name: '院里跳皮筋', rows: 5, cols: 4, hard: false, themeId: 'courtyard', ready: true, story: '“马兰开花二十一”，单腿高高跃起勾住最高一档皮筋，赢得满院小伙伴喝彩。' },
    { id: 14, assetId: 11, chapterId: 'ch2', name: '扇洋画拍啪叽', rows: 5, cols: 4, hard: false, themeId: 'courtyard', ready: true, story: '跪在土院地上高举巴掌用力一扇，地面尘土飞扬，谁把对方洋画扇翻面谁就赢走。' },
    { id: 15, assetId: 27, chapterId: 'ch2', name: '麦场捉迷藏', rows: 5, cols: 4, hard: false, themeId: 'summer', ready: true, story: '晒谷场大麦秸垛和木板车后面藏着笑出声的小伙伴，蒙着花手绢找人的孩子正摸过来。' },
    { id: 16, assetId: 29, chapterId: 'ch2', name: '斗鸡撞膝盖', rows: 5, cols: 4, hard: false, themeId: 'summer', ready: true, story: '单腿蹦着抱紧膝盖迎面猛撞，输的人一屁股跌进软绵绵的稻草堆里哈哈大笑。' },
    { id: 17, assetId: 24, chapterId: 'ch2', name: '铁环滚得欢', rows: 5, cols: 4, hard: false, themeId: 'courtyard', ready: true, story: '铁钩推着铁环哗啦啦一路狂奔，眼看要撞上村道上摇摇摆摆散步的老母鸡群。' },
    { id: 18, assetId: 6, chapterId: 'ch2', name: '村医打屁股针', rows: 5, cols: 5, hard: true, themeId: 'courtyard', ready: true, story: '老村医推一下玻璃针管冒出一颗水珠，趴在妈妈腿上的小胖墩还没扎就已经哭破音。' },
    { id: 19, assetId: 32, chapterId: 'ch2', name: '拔河绳绷紧', rows: 5, cols: 4, hard: false, themeId: 'courtyard', ready: true, story: '农家大院左右两队拽紧粗麻绳往后仰，红绸带绷得笔直，爷爷摇着蒲扇在旁呐喊助威。' },
    { id: 20, assetId: 19, chapterId: 'ch2', name: '黑白电视雪花', rows: 5, cols: 5, hard: true, themeId: 'courtyard', ready: true, story: '爸爸爬上房顶转鱼骨天线，小孩在屋里盯着黑白电视屏幕大喊：“有了！别动！”' },
    // 第3卷《老街初遇》（21-30关：稳定过渡 5x5，困难关 6x5；31关起线性拉升难度）
    { id: 21, assetId: 51, chapterId: 'ch3', name: '供销社百货柜', rows: 5, cols: 5, hard: false, themeId: 'market', ready: true, story: '扒着供销社的玻璃柜看半天，最后只买了两颗水果糖，糖纸都要留着夹在课本里。' },
    { id: 22, assetId: 54, chapterId: 'ch3', name: '书报亭连环画', rows: 5, cols: 5, hard: false, themeId: 'market', ready: true, story: '两分钱租一本小人书，几个人挤在长凳上共看一页，摊主爷爷的蒲扇一停，我们就知道该翻页了。' },
    { id: 23, assetId: 59, chapterId: 'ch3', name: '棉花糖转出丝', rows: 5, cols: 5, hard: false, themeId: 'market', ready: true, story: '脚踩踏板转啊转，一小勺白糖就变成一大团云，吃到最后嘴上糊一圈粉，舍不得洗。' },
    { id: 24, assetId: 65, chapterId: 'ch3', name: '冰糖葫芦红艳', rows: 5, cols: 5, hard: false, themeId: 'market', ready: true, story: '糖衣在冷风里冻得亮晶晶，先舔一口再咬，山楂酸得眯眼，还是舍不得快吃。' },
    { id: 25, assetId: 17, chapterId: 'ch3', name: '走街磨剪子', rows: 5, cols: 5, hard: false, themeId: 'courtyard', ready: true, story: '“磨剪子嘞戗菜刀——”，老匠人骑在长板凳上推磨火星微溅，小孩蹲在旁边看入迷。' },
    { id: 26, assetId: 30, chapterId: 'ch3', name: '吹糖人老汉', rows: 5, cols: 5, hard: false, themeId: 'festival', ready: true, story: '鼓圆腮帮顺着温热的麦芽糖管使劲一吹，木模打开，一只晶莹透亮的大糖公鸡活灵活现。' },
    { id: 27, assetId: 69, chapterId: 'ch3', name: '捏面人彩塑摊', rows: 5, cols: 5, hard: false, themeId: 'market', ready: true, story: '一小团面在老人手里转两下就成了孙悟空，我盯着看，忘了回家吃饭。' },
    { id: 28, assetId: 73, chapterId: 'ch3', name: '拉洋片看西洋', rows: 6, cols: 5, hard: true, themeId: 'market', ready: true, story: '眼睛贴着小圆孔往里看，画片一张张换过去，锣一响，外面的世界就来了。' },
    { id: 29, assetId: 36, chapterId: 'ch3', name: '老理发馆剃头', rows: 5, cols: 5, hard: false, themeId: 'courtyard', ready: true, story: '大铁椅扶手上架一块木板坐上去，老剃头匠咔嚓咔嚓推着手动推子，小男孩委屈得眼泪打转。' },
    { id: 30, assetId: 56, chapterId: 'ch3', name: '赶大集热闹街', rows: 6, cols: 5, hard: true, themeId: 'market', ready: true, story: '逢集那天路都走不动，糖葫芦、花布、蹦跳的鸡，攥着两毛钱在人群里挤半天也没想好买什么。' },
    // 第4卷《田园牧歌》（31-40关）
    { id: 31, assetId: 83, chapterId: 'ch4', name: '喂小鸡撒米粒', rows: 6, cols: 5, hard: false, themeId: 'farm', ready: true, story: '一把小米撒下去，十几只小鸡扑棱棱围上来，啄得手心痒痒的。' },
    { id: 32, assetId: 94, chapterId: 'ch4', name: '小羊羔喝奶瓶', rows: 6, cols: 6, hard: false, themeId: 'farm', ready: true, story: '奶瓶一举起来，两只小羊就拱上来抢，前蹄搭在膝盖上，痒得人直笑。' },
    { id: 33, assetId: 78, chapterId: 'ch4', name: '骑牛背吹竹笛', rows: 6, cols: 6, hard: false, themeId: 'farm', ready: true, story: '牛背一晃一晃，笛子吹得五音不全，牛照样低头蹚水，白鹭被惊得飞起来。' },
    { id: 34, assetId: 80, chapterId: 'ch4', name: '桑叶喂蚕宝宝', rows: 6, cols: 6, hard: false, themeId: 'farm', ready: true, story: '蚕吃桑叶沙沙响，像下雨；一夜之间就胖了一圈，最后结出白胖胖的茧。' },
    { id: 35, assetId: 88, chapterId: 'ch4', name: '挖春笋背竹篓', rows: 7, cols: 6, hard: false, themeId: 'farm', ready: true, story: '锄头一落，白嫩的笋尖就露出来，抱着沉甸甸的笋，一路小跑回家报功。' },
    { id: 36, assetId: 92, chapterId: 'ch4', name: '竹林捡松塔果', rows: 7, cols: 6, hard: false, themeId: 'farm', ready: true, story: '松塔捡满一篓，回家放在炉边烤，噼啪一响，松子香得满屋都是。' },
    { id: 37, assetId: 86, chapterId: 'ch4', name: '捉萤火虫装瓶', rows: 7, cols: 6, hard: false, themeId: 'farm', ready: true, story: '瓶子举过头顶，萤火虫一亮一暗，像把星星装进了口袋，睡觉都要放在枕头边。' },
    { id: 38, assetId: 91, chapterId: 'ch4', name: '池塘群鸭戏水', rows: 7, cols: 7, hard: true, themeId: 'farm', ready: true, story: '竹竿一甩，鸭子嘎嘎地扑腾着过桥，水花溅得满身都是，回家又要挨骂。' },
    { id: 39, assetId: 79, chapterId: 'ch4', name: '荷塘采莲划船', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '木盆船钻进荷叶丛，莲蓬掰开是清甜的莲子心，荷叶顶在头上当伞。' },
    { id: 40, assetId: 76, chapterId: 'ch4', name: '晒谷场收麦忙', rows: 8, cols: 8, hard: true, themeId: 'farm', ready: true, story: '木锨一扬，金黄的谷子在空中散开，风一吹，瘪壳全飘到一边去了。' },
    // 第5卷《人间烟火》（41-50关）
    { id: 41, assetId: 2, chapterId: 'ch5', name: '老式爆米花', rows: 6, cols: 6, hard: false, themeId: 'festival', ready: true, story: '黑铁葫芦转停的一刻，全村小孩都死死捂住耳朵，等着那声震天响的香甜。' },
    { id: 42, assetId: 14, chapterId: 'ch5', name: '烤焦红薯香', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '田埂土窑里扒出黑乎乎的烤红薯，烫得两只手来回倒腾，吃得嘴角一圈黑炭。' },
    { id: 43, assetId: 34, chapterId: 'ch5', name: '煤球炉烤馒头', rows: 7, cols: 6, hard: false, themeId: 'festival', ready: true, story: '蜂窝煤炉铁丝网上烤着滋滋冒香的焦黄馒头片，翻个面撒点盐，比什么点心都香。' },
    { id: 44, assetId: 25, chapterId: 'ch5', name: '铝盒蒸米饭', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '学校大蒸笼揭开白雾腾腾，用袖口垫着手拿出磕瘪的铝饭盒，腊肉拌饭香飘整间教室。' },
    { id: 45, assetId: 16, chapterId: 'ch5', name: '灶台烧火娃', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '蹲在土灶前拿着吹火筒使劲一吹，反扑出来的柴火烟呛得眼泪汪汪直咳嗽。' },
    { id: 46, assetId: 43, chapterId: 'ch5', name: '大锅炸麻花', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '大铁锅里热油翻滚，金黄酥脆的麻花刚捞进竹箕，小手就迫不及待伸过去偷捏一根。' },
    { id: 47, assetId: 74, chapterId: 'ch5', name: '瓦罐煨汤飘香', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '一罐一罐在陶缸里排着队，揭开盖子的那一下，整条街都香得走不动路。' },
    { id: 48, assetId: 53, chapterId: 'ch5', name: '早点摊炸油条', rows: 8, cols: 8, hard: true, themeId: 'market', ready: true, story: '端着一锅豆浆排到最后，眼睛却盯着油锅里翻个儿的油条，师傅一捞，金黄得能听见脆响。' },
    { id: 49, assetId: 33, chapterId: 'ch5', name: '竹匾晒柿饼', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '秋阳下大竹匾铺满橙红流蜜的软柿子，贪嘴的小橘猫跳上木架偷闻，被拿扫帚虚晃赶走。' },
    { id: 50, assetId: 50, chapterId: 'ch5', name: '除夕全家福', rows: 9, cols: 9, hard: true, themeId: 'festival', ready: true, story: '三脚架老式相机前一家老小整整齐齐端坐院中，随着摄影师捏响皮球，定格最暖的团圆年。' },
    // 第6卷《家里家外》（51-60关）
    { id: 51, assetId: 26, chapterId: 'ch6', name: '缝纫机写作业', rows: 6, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '妈妈踩着蝴蝶牌脚踏缝纫机哒哒补裤子，小女孩趴在缝纫机木台面上咬着铅笔头算算术。' },
    { id: 52, assetId: 23, chapterId: 'ch6', name: '尿床晒棉被', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '晴朗小院竹竿上晾晒着红绿牡丹花棉被，小男孩不好意思地蹲在木盆边帮妈妈递木夹子。' },
    { id: 53, assetId: 28, chapterId: 'ch6', name: '大盆洗头哭', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '按在牡丹花大搪瓷盆前搓满胰子肥皂沫，生怕泡沫进眼睛哭得手脚乱扑腾。' },
    { id: 54, assetId: 21, chapterId: 'ch6', name: '猪圈喂大猪', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '大黑猪前蹄扒着矮石墙哼哼抢食，端着大木瓢猪食的小姑娘吓得直往后缩。' },
    { id: 55, assetId: 7, chapterId: 'ch6', name: '手摇拖拉机', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '铁摇把使劲一摇，红头拖拉机突突突喷出黑烟圈，院里的小黄狗吓得连退三步。' },
    { id: 56, assetId: 35, chapterId: 'ch6', name: '雨后踩水坑', rows: 7, cols: 7, hard: false, themeId: 'summer', ready: true, story: '穿上黄胶鞋专挑最大的泥水坑高高跳起踩下去，哗啦一声溅了旁边姐姐一裤腿泥点子。' },
    { id: 57, assetId: 31, chapterId: 'ch6', name: '暴雨收衣忙', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '雷阵雨说来就来，大风吹得花床单满院翻飞，娘俩顶着斗笠手忙脚乱往屋里抢收衣服。' },
    { id: 58, assetId: 37, chapterId: 'ch6', name: '手电筒照壁虎', rows: 8, cols: 7, hard: true, themeId: 'summer', ready: true, story: '夏夜乘凉握着两节大电池的铁皮手电筒照向土墙，光圈里一只小壁虎正悄悄逼近飞蛾。' },
    { id: 59, assetId: 38, chapterId: 'ch6', name: '蜂窝煤搬家', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '入冬前全家齐上阵往屋檐下搬蜂窝煤，抬煤筐的姐弟俩互相一看，鼻子脸蛋全蹭成了黑花猫。' },
    { id: 60, assetId: 40, chapterId: 'ch6', name: '屋檐打冰溜', rows: 8, cols: 8, hard: true, themeId: 'festival', ready: true, story: '冬日瓦房檐下挂满晶莹剔透的长冰凌，竹竿轻轻一敲掉下来，戴着棉手套当宝剑比划。' },
    // 第7卷《百工匠心》（61-70关）
    { id: 61, assetId: 52, chapterId: 'ch7', name: '修鞋匠老摊位', rows: 6, cols: 6, hard: false, themeId: 'market', ready: true, story: '鞋底开了嘴不敢回家，蹲在树荫下看老匠人摇补鞋机，那根黑线走一圈，鞋就又能跑了。' },
    { id: 62, assetId: 55, chapterId: 'ch7', name: '弹棉花弓弦响', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '绷——绷——的弦声震得耳朵发麻，白棉絮在阳光里飞，像下了一场只落在屋里的雪。' },
    { id: 63, assetId: 57, chapterId: 'ch7', name: '配钥匙修手表', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '老匠人夹着黑放大镜一坐一下午，说手表里那点小齿轮，比人的脾气还难伺候。' },
    { id: 64, assetId: 61, chapterId: 'ch7', name: '箍桶匠刨木花', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '刨花一卷一卷落下来，像金黄的面条，我们抢着戴在头上当假发，被师傅笑着赶。' },
    { id: 65, assetId: 63, chapterId: 'ch7', name: '裁缝铺量新衣', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '站上小木台张开胳膊，软尺从肩上绕过，妈妈说做宽一点，能多穿两年。' },
    { id: 66, assetId: 66, chapterId: 'ch7', name: '打铁铺火星飞', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '叮当叮当一整天，火星子溅到脚边，铁匠胳膊上的青筋鼓得像绳子。' },
    { id: 67, assetId: 68, chapterId: 'ch7', name: '竹编铺巧手艺', rows: 8, cols: 7, hard: false, themeId: 'market', ready: true, story: '青竹一劈开满街都是清香味，竹篾在手里翻飞，一个晌午就编出一只大筐。' },
    { id: 68, assetId: 72, chapterId: 'ch7', name: '修自行车补胎', rows: 8, cols: 7, hard: true, themeId: 'market', ready: true, story: '内胎按进水里转一圈，冒泡的地方就是漏气的地方，补好了打足气，能疯骑一下午。' },
    { id: 69, assetId: 70, chapterId: 'ch7', name: '杂货铺酱油缸', rows: 8, cols: 7, hard: false, themeId: 'market', ready: true, story: '拎着空瓶去打酱油，竹提子一提一漏，回来的路上总忍不住先抿一口。' },
    { id: 70, assetId: 58, chapterId: 'ch7', name: '老茶馆说书人', rows: 8, cols: 8, hard: true, themeId: 'market', ready: true, story: '醒木一拍，满堂都不嗑瓜子了；说到关键处他偏要喝口茶，馋得我们直跺脚。' },
    // 第8卷《胡同暮色》（71-80关）
    { id: 71, assetId: 62, chapterId: 'ch8', name: '胡同口下象棋', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '棋子拍在石桌上啪啪响，观战的人比下棋的还急，一局能吵到日头偏西。' },
    { id: 72, assetId: 67, chapterId: 'ch8', name: '邮递员绿单车', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '远远听见车铃响，全巷子的人都往外探头，一封信念完，能说上三天。' },
    { id: 73, assetId: 71, chapterId: 'ch8', name: '老浴室大茶壶', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '老虎灶的白汽一整条街都看得见，拎着两个暖水瓶排队，顺手还能听一耳朵闲话。' },
    { id: 74, assetId: 60, chapterId: 'ch8', name: '石拱桥水乡集', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '桥上是挑担的、桥下是摇橹的，一声吆喝从水上飘上来，整个水乡都醒着。' },
    { id: 75, assetId: 98, chapterId: 'ch8', name: '摇橹船过水巷', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '船从窗下过，橹声吱呀，岸上晾的衣裳滴着水，一条巷子就是一条河。' },
    { id: 76, assetId: 84, chapterId: 'ch8', name: '河边棒槌洗衣', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '棒槌捶在青石板上啪啪响，水花溅一脸，鸭子在旁边游来游去，一点也不怕人。' },
    { id: 77, assetId: 85, chapterId: 'ch8', name: '编草帽纳鞋底', rows: 8, cols: 7, hard: false, themeId: 'farm', ready: true, story: '麦秆在妈妈手里变成帽檐，奶奶的针脚一行行密密的，一双鞋底能纳半个月。' },
    { id: 78, assetId: 39, chapterId: 'ch8', name: '稻田赶麻雀', rows: 9, cols: 8, hard: true, themeId: 'summer', ready: true, story: '举着绑满红布条和破铁罐的长竹竿在金黄稻田边使劲摇晃，惊起一大群偷吃稻谷的麻雀。' },
    { id: 79, assetId: 64, chapterId: 'ch8', name: '老戏台演社戏', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '戏台下的长凳挤得没缝，我们爬上槐树杈看武生翻跟头，锣鼓一响，手心全是汗。' },
    { id: 80, assetId: 75, chapterId: 'ch8', name: '夜市大排档灯', rows: 9, cols: 9, hard: true, themeId: 'market', ready: true, story: '竹床搬到街上，西瓜切成一牙牙，蒲扇摇到半夜，谁也不肯先回家睡觉。' },
    // 第9卷《农家四时》（81-90关）
    { id: 81, assetId: 77, chapterId: 'ch9', name: '春田插秧排排', rows: 7, cols: 6, hard: false, themeId: 'farm', ready: true, story: '光脚踩进水田，泥从脚趾缝里挤出来，退一步插一株，回头一看，绿了一大片。' },
    { id: 82, assetId: 81, chapterId: 'ch9', name: '老磨坊推石磨', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '两个人推一根横杆，转一圈又一圈，白豆浆顺着石槽流下来，闻着就甜。' },
    { id: 83, assetId: 89, chapterId: 'ch9', name: '茅草屋搭瓜棚', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '丝瓜垂下来碰脑袋，黄瓜还带着刺，摘一根在衣服上蹭蹭就啃。' },
    { id: 84, assetId: 95, chapterId: 'ch9', name: '水车踩水灌田', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '扶着横杆一脚一脚踩，水顺着木槽往上爬，浇进田里，秧苗立刻精神了。' },
    { id: 85, assetId: 97, chapterId: 'ch9', name: '采茶女满山翠', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '手指在茶垄上飞快地掐，一芽一叶，竹篓沉了，山风一吹满身都是茶香。' },
    { id: 86, assetId: 90, chapterId: 'ch9', name: '手摇风车扬谷', rows: 8, cols: 7, hard: false, themeId: 'farm', ready: true, story: '风轮越摇越快，谷子落进筐，瘪壳从风口飞出去，谷场上全是金黄色。' },
    { id: 87, assetId: 82, chapterId: 'ch9', name: '果园摘红苹果', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '梯子架到树顶，树下举着筐接，接不住的那个摔在地上，照样被抢着啃了。' },
    { id: 88, assetId: 87, chapterId: 'ch9', name: '秋收剥玉米棒', rows: 9, cols: 8, hard: true, themeId: 'farm', ready: true, story: '玉米堆成小山，剥到手指发疼，脱粒机一摇，金黄粒子哗啦啦地往下淌。' },
    { id: 89, assetId: 99, chapterId: 'ch9', name: '老牛车拉稻草', rows: 8, cols: 7, hard: false, themeId: 'farm', ready: true, story: '稻草堆得比房子还高，坐在顶上晃着脚，牛一走一颠，笑得停不下来。' },
    { id: 90, assetId: 93, chapterId: 'ch9', name: '晒红辣椒满院', rows: 9, cols: 9, hard: true, themeId: 'farm', ready: true, story: '院里院外一片红，辣椒串挂在墙上像鞭炮，晒干了磨成粉，一个冬天都够吃。' },
    // 第10卷《岁时团圆》（91-100关）
    { id: 91, assetId: 96, chapterId: 'ch10', name: '雪地竹筛捕雀', rows: 7, cols: 6, hard: false, themeId: 'farm', ready: true, story: '绳子拉在手里不敢动，麻雀一跳进去，心也跟着跳到嗓子眼。' },
    { id: 92, assetId: 42, chapterId: 'ch10', name: '擦玻璃贴窗花', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '腊月廿八爬上木桌对着玻璃哈一口白气擦得亮堂堂，贴上红彤彤的剪纸大牡丹。' },
    { id: 93, assetId: 44, chapterId: 'ch10', name: '新衣试穿美', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '大衣柜圆镜前穿上盼了一整年的红灯芯绒新衣服，美滋滋转个圈舍不得脱下来。' },
    { id: 94, assetId: 45, chapterId: 'ch10', name: '石臼捣年糕', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '大木槌高高举起砸进青石臼，案板上切好热气腾腾的年糕滚上黄豆粉，满院都是糯米香。' },
    { id: 95, assetId: 46, chapterId: 'ch10', name: '包饺子吃硬币', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '咬开白胖饺子哎哟一声硌到牙，吐出来一看是枚亮晶晶的硬币，高高举起引来全家欢笑。' },
    { id: 96, assetId: 41, chapterId: 'ch10', name: '点鞭炮捂耳跑', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '手里燃香刚凑近红鞭炮捻子冒出白烟，立马捂紧耳朵转身狂奔，门口的小伙伴也探头围观。' },
    { id: 97, assetId: 47, chapterId: 'ch10', name: '灯笼照夜路', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '穿着厚花棉袄提着红纸圆灯笼走过除夕青石巷，暖黄烛光把小脸映得红扑扑。' },
    { id: 98, assetId: 48, chapterId: 'ch10', name: '磕头领压岁', rows: 9, cols: 8, hard: true, themeId: 'festival', ready: true, story: '大年初一趴在堂屋红毡垫上给爷爷奶奶规规矩矩磕个响头，双手接过塞着崭新纸币的红纸包。' },
    { id: 99, assetId: 49, chapterId: 'ch10', name: '舞龙进村来', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '锣鼓喧天里彩布巨龙翻腾进村，骑在爸爸脖子上的小男孩兴奋得伸手去摸翘起的龙须。' },
    { id: 100, assetId: 100, chapterId: 'ch10', name: '百鸟归林晚霞', rows: 9, cols: 9, hard: true, themeId: 'farm', ready: true, story: '炊烟一起来，全村都在喊孩子回家吃饭，鸟也一群群往树上落，天红得像烧着了。' },
    // 第11卷《课间沸腾》（101-110关）
    { id: 101, assetId: 101, chapterId: 'ch11', name: '课间操场沸腾', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '下课铃一响，红砖教学楼前的土操场瞬间沸腾，踢毽子、跳山羊、拍球各占一角。' },
    { id: 102, assetId: 102, chapterId: 'ch11', name: '水泥台乒乓球', rows: 7, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '一排红砖横在水泥台中间当球网，背着书包也能狠狠抽上十几回合。' },
    { id: 103, assetId: 103, chapterId: 'ch11', name: '同桌三八界线', rows: 7, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '课桌正中一条白粉笔线，胳膊肘刚越界半厘米，就被同桌气鼓鼓瞪回来。' },
    { id: 104, assetId: 104, chapterId: 'ch11', name: '围玩红白机乐', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '四个孩子挤在电视机前，手柄都按得冒火星，身体跟着屏幕里的角色一起左右歪。' },
    { id: 105, assetId: 105, chapterId: 'ch11', name: '校门口小摊车', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '放学铃是冲锋号，搅搅糖、炸串和彩色玻璃弹珠摊前围得水泄不通。' },
    { id: 106, assetId: 106, chapterId: 'ch11', name: '泥地趴打弹珠', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '大树下挖个小土坑，眯起一只眼弹出猫眼玻璃珠，膝盖沾满泥巴也不在乎。' },
    { id: 107, assetId: 107, chapterId: 'ch11', name: '黑板报画花边', rows: 8, cols: 8, hard: false, themeId: 'courtyard', ready: true, story: '踩在长木凳上用彩色粉笔画向日葵与和平鸽，手上袖口全蹭成了五颜六色。' },
    { id: 108, assetId: 108, chapterId: 'ch11', name: '木箱鞍马跳山羊', rows: 8, cols: 8, hard: true, themeId: 'courtyard', ready: true, story: '弯腰撑膝当“山羊”，小伙伴助跑撑背凌空飞跃，体育老师的哨声响彻操场。' },
    { id: 109, assetId: 109, chapterId: 'ch11', name: '脚踏风琴唱歌', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '老师双脚踩着木风琴琴键起伏，窗外麻雀叽喳，全班仰头大声合唱。' },
    { id: 110, assetId: 110, chapterId: 'ch11', name: '春游野餐分食', rows: 8, cols: 8, hard: true, themeId: 'summer', ready: true, story: '草坡上铺开格子塑料布，铝水壶、茶叶蛋、橘子和麻花你分我一半我分你一半。' },
    // 第12卷《九零青春》（111-120关）
    { id: 111, assetId: 111, chapterId: 'ch12', name: '铅笔转磁带听', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '为了省随身听的两节五号电池，用六棱铅笔插进卡带孔里哗啦啦手动倒带。' },
    { id: 112, assetId: 112, chapterId: 'ch12', name: '鸡毛毽子翻飞', rows: 7, cols: 7, hard: false, themeId: 'summer', ready: true, story: '五彩公鸡毛铜钱毽子在脚背翻飞，围观小伙伴拍着手帮她一路数到五十。' },
    { id: 113, assetId: 113, chapterId: 'ch12', name: '铁皮铅笔盒宝', rows: 7, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '双层小鹿铁皮文具盒里藏着香味橡皮和折叠尺，一打开就引来同桌羡慕目光。' },
    { id: 114, assetId: 114, chapterId: 'ch12', name: '值日生洒水扫', rows: 8, cols: 8, hard: false, themeId: 'courtyard', ready: true, story: '夕阳斜照进翻叠起课桌的教室，提着铁皮桶洒水压尘，高粱扫帚沙沙作响。' },
    { id: 115, assetId: 115, chapterId: 'ch12', name: '老鹰捉小鸡队', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '六七个孩子死死拽住前一个人的衣角甩成一条长龙，在操场上尖叫大笑。' },
    { id: 116, assetId: 116, chapterId: 'ch12', name: '煤球炉暖教室', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '下课铃一响全班围住教室中央的长烟囱煤炉，炉顶还热着香喷喷的铝饭盒。' },
    { id: 117, assetId: 117, chapterId: 'ch12', name: '折纸飞机大赛', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '投出去前先对着机头哈一口热气，五六架纸飞机在走廊阳光里划出漂亮弧线。' },
    { id: 118, assetId: 118, chapterId: 'ch12', name: '翻花绳巧手变', rows: 8, cols: 8, hard: true, themeId: 'courtyard', ready: true, story: '一根红毛线在两双巧手之间翻出降落伞、面条和星星，能玩掉整整一个午休。' },
    { id: 119, assetId: 119, chapterId: 'ch12', name: '打陀螺鞭子抽', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '彩圈木陀螺在泥地上嗡嗡飞转，小木鞭啪啪抽上去，谁的陀螺先倒谁就输。' },
    { id: 120, assetId: 120, chapterId: 'ch12', name: '跳房子画粉笔', rows: 8, cols: 8, hard: true, themeId: 'courtyard', ready: true, story: '青石板巷口用粉笔画满方格，单脚稳稳落地弯腰捡起沙包，一路跳向夕阳。' },
    // 第13卷《放学路上》（121-130关）
    { id: 121, assetId: 121, chapterId: 'ch13', name: '被窝手电看书', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '熄灯后躲在花棉被支起的小帐篷里，打着铁皮手电筒偷偷追完一整本武侠连环画。' },
    { id: 122, assetId: 122, chapterId: 'ch13', name: '广播体操整齐', rows: 7, cols: 7, hard: false, themeId: 'summer', ready: true, story: '清晨操场上三排小学生伸展踢腿，偏偏前排总有个小迷糊左右方向做反逗笑大家。' },
    { id: 123, assetId: 123, chapterId: 'ch13', name: '雨天共撑油伞', rows: 7, cols: 7, hard: false, themeId: 'summer', ready: true, story: '泥泞放学路上，姐姐把黄油布大伞大半倾向弟弟，自己半边肩膀悄悄被雨打湿。' },
    { id: 124, assetId: 124, chapterId: 'ch13', name: '手工课糊风筝', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '爷爷手把手教扎竹篾骨架、刷浆糊贴彩纸，一只沙燕风筝眼看就要振翅起飞。' },
    { id: 125, assetId: 125, chapterId: 'ch13', name: '放学排队出校', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '晚霞映红石桥，两列放学路队迎着炊烟走来，桥头摇蒲扇的爷爷奶奶早已等候多时。' },
    { id: 126, assetId: 126, chapterId: 'ch13', name: '爆炒栗子铁锅', rows: 8, cols: 7, hard: false, themeId: 'market', ready: true, story: '黑砂与油亮板栗在大铁锅里翻炒冒烟，捧着滚烫牛皮纸袋边吹气边剥，甜到心坎。' },
    { id: 127, assetId: 127, chapterId: 'ch13', name: '街头烤羊肉串', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '炭火槽上肉串滋滋冒油，蒲扇一扇满街孜然香，小孩吃得满嘴油光还不肯松手。' },
    { id: 128, assetId: 128, chapterId: 'ch13', name: '铜火锅涮羊肉', rows: 8, cols: 8, hard: true, themeId: 'festival', ready: true, story: '紫铜火锅高烟囱滚着白汽，羊肉卷、冻豆腐和白菜围满圆桌，冬夜暖得发烫。' },
    { id: 129, assetId: 129, chapterId: 'ch13', name: '清晨推车豆腐脑', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '大保温木桶一掀盖热气扑面，平勺舀起白嫩豆腐脑淋上卤汁葱花，满巷吸溜声。' },
    { id: 130, assetId: 130, chapterId: 'ch13', name: '老式奶油蛋糕', rows: 8, cols: 8, hard: true, themeId: 'festival', ready: true, story: '粉红奶油玫瑰花配绿叶红樱桃，寿星闭眼许愿的空当，弟弟已经偷偷舔了一指头奶油。' },
    // 第14卷《巷口美味》（131-140关）
    { id: 131, assetId: 131, chapterId: 'ch14', name: '搪瓷缸摇元宵', rows: 7, cols: 6, hard: false, themeId: 'festival', ready: true, story: '大竹笸箩前后摇晃，黑芝麻馅在糯米粉里滚成一个个白胖圆润的元宵。' },
    { id: 132, assetId: 132, chapterId: 'ch14', name: '老街炸串小摊', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '土豆片、年糕和火腿肠在热油锅里滋滋冒泡，刷上一层红亮甜面酱香飘半条胡同。' },
    { id: 133, assetId: 133, chapterId: 'ch14', name: '磨豆腐点卤水', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '热豆浆刚点入卤水凝成嫩豆花，大人们忙着压豆腐，小孩先盛一碗甜豆花解馋。' },
    { id: 134, assetId: 134, chapterId: 'ch14', name: '灌香肠晒腊肉', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '屋檐竹竿挂满油亮红润的腊肠咸肉，小花猫蹲在竹架下仰头直喵喵叫。' },
    { id: 135, assetId: 135, chapterId: 'ch14', name: '大锅铁瓢爆米花', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '长麻袋一倒，金黄香脆的玉米花堆满大竹筐，孩子们迫不及待伸手抓一把塞进嘴里。' },
    { id: 136, assetId: 136, chapterId: 'ch14', name: '夏日冰镇橘汽水', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '凉水大木盆里捞出一瓶玻璃瓶橘子汽水，“啵”一声撬开瓶盖，冒泡的清凉直冲天灵盖。' },
    { id: 137, assetId: 137, chapterId: 'ch14', name: '街角现摊煎饼', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '大铁鏊子一圈摊开金黄面糊，磕鸡蛋撒葱花卷上脆薄脆，早起排队的街坊满脸期待。' },
    { id: 138, assetId: 138, chapterId: 'ch14', name: '大铁锅炖杀猪菜', rows: 9, cols: 8, hard: true, themeId: 'festival', ready: true, story: '掀开大木锅盖白气冲天，五花肉、酸菜与冻豆腐咕嘟翻滚，还没上桌就先偷夹一块。' },
    { id: 139, assetId: 139, chapterId: 'ch14', name: '老式桃酥糕点铺', rows: 8, cols: 7, hard: false, themeId: 'market', ready: true, story: '草纸包起金黄裂纹大桃酥与绿豆糕，麻利系上红纸绳，拎在手里沉甸甸的满是酥香。' },
    { id: 140, assetId: 140, chapterId: 'ch14', name: '巷口铁桶烤白薯', rows: 8, cols: 8, hard: true, themeId: 'festival', ready: true, story: '雪后街角大铁桶掀盖，焦糖蜜油的胖红薯掰成两半，暖手又暖胃。' },
    // 第15卷《老味人间》（141-150关）
    { id: 141, assetId: 141, chapterId: 'ch15', name: '胡同推车卖凉皮', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '盛夏槐树荫下，雪白凉皮切条拌上黄瓜丝与红油，街坊端着大瓷碗站着唠家常。' },
    { id: 142, assetId: 142, chapterId: 'ch15', name: '柴火灶蒸大花馍', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '巨大竹蒸笼揭开白雾，点着红枣的小刺猬馒头与大莲花馍胖乎乎挤满笼屉。' },
    { id: 143, assetId: 143, chapterId: 'ch15', name: '绿皮车厢啃烧鸡', rows: 7, cols: 7, hard: false, themeId: 'market', ready: true, story: '硬座小桌板上摆开油亮烧鸡、茶叶蛋与橘子，素不相识的旅客一路欢声笑语分干粮。' },
    { id: 144, assetId: 144, chapterId: 'ch15', name: '小巷现炸萝卜糕', rows: 8, cols: 7, hard: false, themeId: 'market', ready: true, story: '铁勺舀满面糊萝卜丝下锅炸得金黄酥脆，放学小孩踮着脚盯着漏勺直咽口水。' },
    { id: 145, assetId: 145, chapterId: 'ch15', name: '大院晒面条挂帘', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '高木架上垂落万千银丝手工挂面，阳光穿过面帘泛出暖金光泽，小孩钻来钻去嬉戏。' },
    { id: 146, assetId: 146, chapterId: 'ch15', name: '铁勺熬麦芽糖稀', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '两根小竹签挑起琥珀色麦芽糖稀，越拉越白、越绕越甜，嘴角沾满糖丝舍不得擦。' },
    { id: 147, assetId: 147, chapterId: 'ch15', name: '乡间大席流水宴', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '院里摆开七八张大圆木桌，红烧肘子、整鸡与八宝饭流水般端上来，满村欢声笑语。' },
    { id: 148, assetId: 148, chapterId: 'ch15', name: '夜宵摊煮馄饨香', rows: 8, cols: 8, hard: true, themeId: 'market', ready: true, story: '秋夜暖黄灯泡下铜锅冒汽，薄皮馄饨撒上紫菜虾皮，晚归父子俩热乎乎喝完连汤带水。' },
    { id: 149, assetId: 149, chapterId: 'ch15', name: '老式冰室刨冰沙', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '手摇铸铁刨冰机削出雪白冰山，淋上绿豆汤和玫瑰糖浆，电风扇慢悠悠吹散暑气。' },
    { id: 150, assetId: 150, chapterId: 'ch15', name: '除夕年夜大圆桌', rows: 9, cols: 9, hard: true, themeId: 'festival', ready: true, story: '三代同堂八口人举杯欢笑，满桌鱼肉饺子与窗花红灯笼，定格最丰盛的团圆年夜饭。' },
    // 第16卷《大院猫狗》（151-160关）
    { id: 151, assetId: 151, chapterId: 'ch16', name: '灶台烤火大橘猫', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '冬日土灶台余温暖烘烘，胖橘猫带着两只小奶猫蜷在草垫上眯眼打呼噜。' },
    { id: 152, assetId: 152, chapterId: 'ch16', name: '大黄狗追二八车', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '夕阳油菜花小路上，爸爸骑二八大杠载着儿子回家，忠诚的大黄狗一路欢腾相迎。' },
    { id: 153, assetId: 153, chapterId: 'ch16', name: '屋檐燕子喂雏鸟', rows: 7, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '青瓦木梁下四只嫩黄小嘴探出泥窝叽喳待哺，院里小女孩仰着脖子看了一整个上午。' },
    { id: 154, assetId: 154, chapterId: 'ch16', name: '偷瞄鱼干三花猫', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '三花猫踩上旧木凳直起身子够竹竿上的小鱼干，奶奶在窗后摇着蒲扇笑眯眯看着它。' },
    { id: 155, assetId: 155, chapterId: 'ch16', name: '老院满地萌犬跑', rows: 8, cols: 8, hard: false, themeId: 'courtyard', ready: true, story: '春日暖阳小院里，五只毛茸茸小土狗追着滚落的竹筐满院打滚，争抢小木碗里的米汤。' },
    { id: 156, assetId: 156, chapterId: 'ch16', name: '瓦顶晒阳懒白猫', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '老胡同青灰瓦顶上，雪白猫与狸花猫并排晒着暖阳互相舔毛，身旁石榴花开得火红。' },
    { id: 157, assetId: 157, chapterId: 'ch16', name: '小溪石头摸螃蟹', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '山间清澈鹅卵石溪水里，孩子们卷起裤腿弯腰翻石块，玻璃瓶里已经抓了好几只小河蟹。' },
    { id: 158, assetId: 158, chapterId: 'ch16', name: '竹笼画眉枝头唱', rows: 8, cols: 8, hard: true, themeId: 'market', ready: true, story: '清晨老槐树下挂满精致圆竹鸟笼，画眉鸟清脆亮嗓，树下小狸猫瞪圆眼睛仰头好奇。' },
    { id: 159, assetId: 159, chapterId: 'ch16', name: '菜园草丛捉蛐蛐', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '初秋傍晚菜园墙根，拿狗尾巴草轻轻逗引石缝大黑蟋蟀，小竹笼屏息一扣稳稳到手。' },
    { id: 160, assetId: 160, chapterId: 'ch16', name: '池塘白鹅巡领地', rows: 9, cols: 9, hard: true, themeId: 'farm', ready: true, story: '三只昂首大白鹅带着一队黄绒小鹅崽大摇大摆过石桥，路过小黄狗夹着尾巴远远绕道。' },
    // 第17卷《乡野灵趣》（161-170关）
    { id: 161, assetId: 161, chapterId: 'ch17', name: '书桌陪读小狸猫', rows: 7, cols: 6, hard: false, themeId: 'courtyard', ready: true, story: '午后洒满阳光的木书桌前，调皮小狸猫干脆窝在作业本角上伸爪拨弄晃动的铅笔尾。' },
    { id: 162, assetId: 162, chapterId: 'ch17', name: '稻草垛里藏奶狗', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '金黄暖和的稻草垛掏出小草窝，三只胖乎乎小奶狗挤着打盹，小姑娘轻轻盖上手帕。' },
    { id: 163, assetId: 163, chapterId: 'ch17', name: '田埂牧童放羊群', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '夕阳绿坡上小牧童挥着柳枝赶羊归家，两只小羊羔顶角嬉戏，黑背牧羊犬忠实护航。' },
    { id: 164, assetId: 164, chapterId: 'ch17', name: '门墩守门老花猫', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '朱红大门青石门墩上，胖橘白花猫端坐得像尊威风石狮子，只等门缝伸出小鱼干。' },
    { id: 165, assetId: 165, chapterId: 'ch17', name: '院里母鸡护雏忙', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '老母鸡蓬松羽毛张开双翅护住七八只黄毛小鸡仔，警觉瞪着凑近张望的贪玩橘猫。' },
    { id: 166, assetId: 166, chapterId: 'ch17', name: '夏夜荷塘听蛙鸣', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '明月清辉洒满碧绿荷塘，翠绿青蛙在荷叶上鼓肚欢唱，萤火虫绕着木桥上的爷孙俩飞舞。' },
    { id: 167, assetId: 167, chapterId: 'ch17', name: '菜地篱笆小刺猬', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '竹篱笆落叶堆里缩成刺球的小刺猬偷偷探出小黑鼻闻红枣，两个小孩蹲在旁边大气不敢出。' },
    { id: 168, assetId: 168, chapterId: 'ch17', name: '老树洞口小松鼠', rows: 8, cols: 8, hard: true, themeId: 'farm', ready: true, story: '秋日老核桃树洞口，两只大尾巴红松鼠正忙着往里囤青核桃，树下小孩笑着往上抛野榛子。' },
    { id: 169, assetId: 169, chapterId: 'ch17', name: '庭院鸽哨飞满天', rows: 8, cols: 8, hard: false, themeId: 'courtyard', ready: true, story: '四合院大爷轻挥红布竹竿，一大群绑着竹鸽哨的白鸽振翅冲上晴空，哨声悠扬回荡。' },
    { id: 170, assetId: 170, chapterId: 'ch17', name: '水缸金鱼猫眼馋', rows: 9, cols: 9, hard: true, themeId: 'courtyard', ready: true, story: '桂花树下青花荷花缸里红白金鱼悠哉摆尾，小黄猫前爪扒着缸沿盯得眼睛都不眨。' },
    // 第18卷《旧城记忆》（171-180关）
    { id: 171, assetId: 171, chapterId: 'ch18', name: '竹林草叶粘螳螂', rows: 7, cols: 6, hard: false, themeId: 'summer', ready: true, story: '绿油油豆角架叶片上停着一只威风翠绿大刀螳螂与彩蝶，小孩举着捕虫网又喜又舍不得扣。' },
    { id: 172, assetId: 172, chapterId: 'ch18', name: '屋后泥塘小花猪', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '石砌小院里猪妈妈带着六只黑白小花猪崽哼哼抢食嫩南瓜藤，小姑娘提桶笑得合不拢嘴。' },
    { id: 173, assetId: 173, chapterId: 'ch18', name: '暖炕被窝猫狗伴', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '窗外大雪纷飞结满冰花，大红牡丹棉被暖炕上左拥小白猫、右抱小黄狗，赛过神仙日子。' },
    { id: 174, assetId: 174, chapterId: 'ch18', name: '雨后屋檐蜗牛爬', rows: 8, cols: 7, hard: false, themeId: 'summer', ready: true, story: '夏雨初停的青苔矮墙上小蜗牛慢慢伸出触角，穿雨鞋的小女孩拿嫩菜叶轻声跟它说话。' },
    { id: 175, assetId: 175, chapterId: 'ch18', name: '夕阳百鸟归老树', rows: 8, cols: 8, hard: false, themeId: 'farm', ready: true, story: '金红晚霞映红村口百年大榕树，群鸟归巢、老牛黄狗与放学归家的孩子汇成诗意画卷。' },
    { id: 176, assetId: 176, chapterId: 'ch18', name: '绿皮火车月台', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '墨绿老式火车停靠月台，车窗里伸出铝水壶买烤鸡橘子，提大包小包返乡的人们笑脸盈盈。' },
    { id: 177, assetId: 177, chapterId: 'ch18', name: '大院邻里包粽', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '端午四合院里邻居大婶围坐大木盆卷苇叶包红枣粽，系着五彩绳的孩子满院追逐。' },
    { id: 178, assetId: 178, chapterId: 'ch18', name: '中秋月下分饼', rows: 9, cols: 8, hard: true, themeId: 'festival', ready: true, story: '桂花飘香的中秋夜，圆木桌摆满五仁月饼石榴柿子，一家老小抬头赏圆月话家常。' },
    { id: 179, assetId: 179, chapterId: 'ch18', name: '老照相馆布景', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '手绘山水布景前，穿着海军领新衣的兄妹笔直站好，摄影师钻在黑布相机后招手逗笑。' },
    { id: 180, assetId: 180, chapterId: 'ch18', name: '公园划鸭子船', rows: 9, cols: 9, hard: true, themeId: 'summer', ready: true, story: '碧波湖面上大白鹅与黄鸭子脚踏游船排开，爸妈带着孩子踩船喂鱼，石桥垂柳如画。' },
    // 第19卷《筒子楼影》（181-190关）
    { id: 181, assetId: 181, chapterId: 'ch19', name: '老百货买玩具', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '玻璃柜台里摆着铁皮青蛙与绿皮小火车，小男孩双手贴着玻璃眼巴巴看了半天不肯走。' },
    { id: 182, assetId: 182, chapterId: 'ch19', name: '阳台种太阳花', rows: 7, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '老筒子楼砖砌阳台上，旧搪瓷盆开满五彩太阳花，爷爷拿小喷壶浇水、孙女趴栏杆数花朵。' },
    { id: 183, assetId: 183, chapterId: 'ch19', name: '冬日储大白菜', rows: 7, cols: 7, hard: false, themeId: 'festival', ready: true, story: '北方胡同里三轮车拉来成山白胖大白菜，街坊们杆秤称菜、窗台下整齐码起冬储白菜墙。' },
    { id: 184, assetId: 184, chapterId: 'ch19', name: '旱冰场拉手滑', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '露天水泥旱冰场上，脚踩四轮铁底旱冰鞋拉手接龙滑行，中间总有个新手手舞足蹈保持平衡。' },
    { id: 185, assetId: 185, chapterId: 'ch19', name: '搬家大板车队', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '平板三轮车拉着大木衣柜、缝纫机与花棉被卷，小男孩抱紧金鱼缸坐车尾告别老胡同。' },
    { id: 186, assetId: 186, chapterId: 'ch19', name: '新华书店静读', rows: 8, cols: 8, hard: false, themeId: 'market', ready: true, story: '阳光透过高窗洒满高大木书架，大人和孩子或站或坐在木梯台阶上，沉浸在静谧书海里。' },
    { id: 187, assetId: 187, chapterId: 'ch19', name: '大院露天乘凉', rows: 8, cols: 8, hard: false, themeId: 'summer', ready: true, story: '夏夜杂院摆开竹凉床，摇着蒲扇切西瓜、听老人讲古、仰头数满天繁星，舍不得进屋睡觉。' },
    { id: 188, assetId: 188, chapterId: 'ch19', name: '老式公用电话', rows: 8, cols: 8, hard: true, themeId: 'market', ready: true, story: '巷口小卖部窗台红色拨盘公用电话旁，攥着零钱硬币排队打电话，一通家书满脸笑意。' },
    { id: 189, assetId: 189, chapterId: 'ch19', name: '手摇留声听曲', rows: 8, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '唱针轻落黑胶唱片，铜喇叭飘出悠扬老戏曲，爷爷奶奶摇扇打拍，孙子好奇往喇叭口张望。' },
    { id: 190, assetId: 190, chapterId: 'ch19', name: '元宵花灯古街', rows: 9, cols: 9, hard: true, themeId: 'festival', ready: true, story: '古街挂满金鱼灯、荷花灯与走马灯，大人们牵着提兔子灯的孩童漫步灯海，满街流光溢彩。' },
    // 第20卷《灯火团圆》（191-200关）
    { id: 191, assetId: 191, chapterId: 'ch20', name: '筒子楼道做饭', rows: 7, cols: 6, hard: false, themeId: 'market', ready: true, story: '傍晚红砖筒子楼长走廊煤炉飘香，东家端碗红烧肉西家送盘饺子，满楼道都是邻里烟火气。' },
    { id: 192, assetId: 192, chapterId: 'ch20', name: '老渡口木帆船', rows: 7, cols: 7, hard: false, themeId: 'farm', ready: true, story: '江南江畔老渡口石阶，木渡船靠岸放下跳板，推二八自行车与挑菜担的乡亲鱼贯登船。' },
    { id: 193, assetId: 193, chapterId: 'ch20', name: '缝纫补丁花布', rows: 7, cols: 7, hard: false, themeId: 'courtyard', ready: true, story: '暖黄台灯下妈妈戴着顶针给磨破膝盖的蓝裤子缝上花布补丁，孩子托腮听着睡前故事。' },
    { id: 194, assetId: 194, chapterId: 'ch20', name: '划旱船赶毛驴', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '新春社火表演热闹开场，姑娘腰系花旱船碎步翩跹，老汉持桨滑稽配合逗笑满街孩童。' },
    { id: 195, assetId: 195, chapterId: 'ch20', name: '踩高跷扭秧歌', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '彩衣艺人脚绑高木跷挥舞绸扇大步走演，锣鼓喧天里孩子们仰头追着队伍拍手欢呼。' },
    { id: 196, assetId: 196, chapterId: 'ch20', name: '腊月赶写春联', rows: 8, cols: 7, hard: false, themeId: 'festival', ready: true, story: '村口大槐树下红木桌铺开洒金红纸，老先生挥毫添吉祥，街坊们捧着红纸满心欢喜。' },
    { id: 197, assetId: 197, chapterId: 'ch20', name: '雪夜围炉守岁', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '除夕雪夜温暖堂屋里，炭火铜盆烘着橘子花生，一家老小围桌守岁唠家常，小狗炉边安睡。' },
    { id: 198, assetId: 198, chapterId: 'ch20', name: '大年初一拜年', rows: 9, cols: 8, hard: true, themeId: 'festival', ready: true, story: '雪后青砖胡同铺满喜庆碎红炮仗纸，穿新棉袄的乡亲提着点心盒互相作揖拱手拜大年。' },
    { id: 199, assetId: 199, chapterId: 'ch20', name: '迎亲自行车队', rows: 8, cols: 8, hard: false, themeId: 'festival', ready: true, story: '六七辆绑着大红绸花的二八大杠排成迎亲车队穿过胡同，孩子们一路欢笑着追捡喜糖。' },
    { id: 200, assetId: 200, chapterId: 'ch20', name: '万家灯火团圆', rows: 9, cols: 9, hard: true, themeId: 'festival', ready: true, story: '除夕夜古镇青瓦民居透出万家暖黄灯光，小桥流水映着夜空绽放的绚丽烟花，二百关圆满收官。' }
  ];

  var themeNameMap = {
    summer: '童年夏日',
    courtyard: '暖阳院落',
    festival: '岁时年俗',
    market: '老街烟火',
    farm: '四季田园'
  };

  function pad3(n) {
    if (n < 10) return '00' + n;
    if (n < 100) return '0' + n;
    return String(n);
  }

  function dirOf(assetId) {
    if (assetId === 1) return 'assets/levels';
    if (assetId <= 17) return 'subpackages/levels_1';
    if (assetId <= 33) return 'subpackages/levels_2';
    if (assetId <= 50) return 'subpackages/levels_3';
    if (assetId <= 75) return 'subpackages/levels_4';
    if (assetId <= 100) return 'subpackages/levels_5';
    if (assetId <= 125) return 'subpackages/levels_6';
    if (assetId <= 150) return 'subpackages/levels_7';
    if (assetId <= 175) return 'subpackages/levels_8';
    return 'subpackages/levels_9';
  }

  function pkgOf(assetId) {
    if (assetId === 1) return null;
    if (assetId <= 17) return 'pkg_levels_1';
    if (assetId <= 33) return 'pkg_levels_2';
    if (assetId <= 50) return 'pkg_levels_3';
    if (assetId <= 75) return 'pkg_levels_4';
    if (assetId <= 100) return 'pkg_levels_5';
    if (assetId <= 125) return 'pkg_levels_6';
    if (assetId <= 150) return 'pkg_levels_7';
    if (assetId <= 175) return 'pkg_levels_8';
    return 'pkg_levels_9';
  }

  function thumbOf(assetId) {
    return 'assets/thumbs/' + pad3(assetId) + '.jpg';
  }

  function calcTimeSec(rows, cols, hard, id) {
    // 前 10 关精准平衡留存与商业化：第1关90s零压教学，第2关68s巩固，第3关首次4x4给72s平滑过渡，第4-5关60/54s收紧，第6-10关5x4线性爬坡
    if (id === 1) return 90;
    if (id === 2) return 68;
    if (id === 3) return 72;
    if (id === 4) return 60;
    if (id === 5) return 54;
    if (id >= 6 && id <= 10) return Math.max(58, 68 - (id - 6) * 2);

    var tiles = rows * cols;
    if (tiles <= 12) return 55;
    if (tiles <= 16) return 55;
    if (tiles <= 20) return 68;
    if (tiles <= 25) return 85;
    if (tiles <= 30) return 100;
    if (tiles <= 36) return 120;
    if (tiles <= 42) return 140;
    if (tiles <= 49) return 160;
    return 180;
  }

  // 31~200 关平滑波浪难度曲线：全游封顶 7×7（49 块），保证手机竖屏单块清晰、不误触，每卷自带轻松喘息关
  function calcRebalancedGrid(id, rows, cols) {
    if (id <= 30) return { rows: rows, cols: cols };
    var ch = Math.floor((id - 1) / 10) + 1; // 4..20
    var pos = ((id - 1) % 10) + 1;          // 1..10
    var table;
    if (ch === 4) {
      table = [[5,5],[6,5],[6,5],[6,5],[6,5],[6,5],[6,5],[6,6],[6,5],[6,6]];
    } else if (ch <= 7) {
      table = [[5,5],[6,5],[6,5],[6,6],[6,6],[6,5],[6,6],[6,6],[6,5],[7,6]];
    } else if (ch <= 12) {
      table = [[6,5],[6,6],[6,6],[6,6],[7,6],[6,5],[7,6],[7,6],[6,6],[ch === 10 ? 7 : 7, ch === 10 ? 7 : 6]];
    } else if (ch <= 17) {
      table = [[6,5],[6,6],[6,6],[7,6],[7,6],[6,6],[7,6],[7,6],[6,6],[7,7]];
    } else {
      table = [[6,5],[6,6],[7,6],[7,6],[7,6],[6,6],[7,6],[7,7],[6,6],[7,7]];
    }
    var g = table[pos - 1];
    return { rows: g[0], cols: g[1] };
  }

  // 已取消「时光显影 / 夜幕掌灯」未合并变色遮挡模式，全关卡保持水彩原色清晰显示
  var LANTERN_LEVELS = {};

  var chapterMap = {};
  for (var c = 0; c < CHAPTERS.length; c++) {
    chapterMap[CHAPTERS[c].id] = CHAPTERS[c];
  }

  var LEVELS = [];
  for (var i = 0; i < RAW_LEVELS.length; i++) {
    var item = RAW_LEVELS[i];
    var aid = item.assetId || item.id;
    var targetPath = dirOf(aid) + '/' + pad3(aid) + '.jpg';
    var fallbackPath = APPROVED_POOL[i % APPROVED_POOL.length];

    var specialMode = null;

    var isChapterFinale = (item.id % 10 === 0);
    var chObj = chapterMap[item.chapterId] || CHAPTERS[0];
    var reward = (item.id === 50 || item.id === 100 || item.id === 150 || item.id === 200)
      ? 50
      : (isChapterFinale ? 35 : (item.hard ? 30 : 20));

    var grid = calcRebalancedGrid(item.id, item.rows, item.cols);

    LEVELS.push({
      id: item.id,
      assetId: aid,
      chapterId: chObj.id,
      chapterIndex: chObj.index,
      chapterName: chObj.name,
      isChapterFinale: isChapterFinale,
      name: item.name,
      img: item.ready ? targetPath : fallbackPath,
      targetImg: targetPath,
      fallbackImg: fallbackPath,
      thumb: thumbOf(aid),
      artReady: !!item.ready,
      subpackage: pkgOf(aid),
      rows: grid.rows,
      cols: grid.cols,
      timeSec: calcTimeSec(grid.rows, grid.cols, item.hard, item.id),
      hard: item.hard,
      specialMode: specialMode,
      themeId: item.themeId,
      theme: themeNameMap[item.themeId] || '童年夏日',
      reward: reward,
      story: item.story
    });
  }

  function getLevelById(id) {
    for (var j = 0; j < LEVELS.length; j++) {
      if (LEVELS[j].id === id) return LEVELS[j];
    }
    return null;
  }

  function getThemeById(themeId) {
    for (var j = 0; j < THEMES.length; j++) {
      if (THEMES[j].id === themeId) return THEMES[j];
    }
    return THEMES[0];
  }

  function getLevelsByTheme(themeId) {
    var out = [];
    for (var j = 0; j < LEVELS.length; j++) {
      if (LEVELS[j].themeId === themeId) out.push(LEVELS[j]);
    }
    return out;
  }

  function getChapterById(chapterId) {
    return chapterMap[chapterId] || CHAPTERS[0];
  }

  function getChapterForLevel(levelId) {
    var idx = Math.floor(Math.max(0, (levelId || 1) - 1) / 10);
    return CHAPTERS[Math.min(CHAPTERS.length - 1, idx)] || CHAPTERS[0];
  }

  var api = {
    THEMES: THEMES,
    CHAPTERS: CHAPTERS,
    LEVELS: LEVELS,
    getLevelById: getLevelById,
    getThemeById: getThemeById,
    getLevelsByTheme: getLevelsByTheme,
    getChapterById: getChapterById,
    getChapterForLevel: getChapterForLevel
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.levels = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
