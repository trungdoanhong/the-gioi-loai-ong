// Toàn bộ nội dung dạy học và nuôi ong. Sửa chữ ở đây là app đổi theo.
// Mỗi "voice id" trỏ tới một đoạn trong audio/voice-index.json.

// 84 tranh, xếp đúng thứ tự trong img/words-1.webp và img/words-2.webp (7 cột x 6 hàng).
export const PICS = [
  'ant shirt eat teapot cow fish cricket lamp baby frog hen flower marbles leaf honey mushroom bee snail chili battery apple turtle caterpillar nest papaya watermelon elephant van nurse duck egg grapes hat jam kite orange queen rain umbrella fox yoyo zebra',
  'dad sing teacher walk pear custardapple bow cicada grandma flag rock eggplant grass draw jar mom carrot basket log bud dog house starfruit rabbit pho corn listen tea chair gift seeds shrimp cake tunnel butterfly sun bed leg pig bug nut tree',
  'crow yarn teddy letter four ear deer whistle broom chopsticks swim bat bag mountain hand shoes cloud star cat candy greens mop buffalo tent axe sheep bath firefly ricebowl icecream night bird needle tower bike',
  'schoolbag shark tiger box classroom sandals stove tweezers camera lotus table guitar snake towel scale pants foot chick conicalhat ferret candle worm fan eye racket parrot centipede jackfruit mandarin pen blackboard moon teeth ball peacock',
  'river barrel dinosaur ginger shovel peanut musicnote gecko gacfruit squirrel toad cup daisy squid lemon glasses book calendar chain plate sugarcane crab horse banana mosquito pomelo net syringe bib sea swallow well gong myna card',
  'circustent sailboat dragonfly bell mouse hoe eel garden mirror luffa slide ruler comb lock lily ship sweetpotato pinwheel windingroad elbow train curlyhair peachblossom mosquitonet boat scarf muntjac toothpaste tv tophat snowflake jacket pot truck applecut'
].map(s => s.split(' '));

// ---------- Chữ cái ----------
// [chữ, giọng đọc âm, từ, giọng đọc từ, tranh]
export const LETTERS_VI = [
  ['a','l_a','áo','w_ao','shirt'],['ă','l_aw','ăn','w_an','eat'],['â','l_aa','ấm','w_am','teapot'],
  ['b','l_b','bò','v_bò','cow'],['c','l_c','cá','v_cá','fish'],['d','l_d','dế','v_dế','cricket'],
  ['đ','l_dd','đèn','w_den','lamp'],['e','l_e','em bé','w_embe','baby'],['ê','l_ee','ếch','w_ech','frog'],
  ['g','l_g','gà','v_gà','hen'],['h','l_h','hoa','w_hoa','flower'],['i','l_i','bi','v_bi','marbles'],
  ['k','l_k','kiến','v_kiến','ant'],['l','l_l','lá','v_lá','leaf'],['m','l_m','mật','v_mật','honey'],
  ['n','l_n','nấm','v_nấm','mushroom'],['o','l_o','ong','w_ong','bee'],['ô','l_oo','ốc','w_oc','snail'],
  ['ơ','l_ow','ớt','w_ot','chili'],['p','l_p','pin','w_pin','battery'],['q','l_q','quả táo','w_quatao','apple'],
  ['r','l_r','rùa','w_rua','turtle'],['s','l_s','sâu','v_sâu','caterpillar'],['t','l_t','tổ','v_tổ','nest'],
  ['u','l_u','đu đủ','w_dudu','papaya'],['ư','l_uw','dưa','w_dua','watermelon'],['v','l_v','voi','w_voi','elephant'],
  ['x','l_x','xe','v_xe','van'],['y','l_y','y tá','w_yta','nurse']
];
export const LETTERS_EN = [
  ['a','ant','ant'],['b','bee','bee'],['c','cow','cow'],['d','duck','duck'],['e','egg','egg'],['f','fish','fish'],
  ['g','grapes','grapes'],['h','hat','hat'],['i','insect','bug'],['j','jam','jam'],['k','kite','kite'],['l','leaf','leaf'],
  ['m','mushroom','mushroom'],['n','nest','nest'],['o','orange','orange'],['p','papaya','papaya'],['q','queen','queen'],
  ['r','rain','rain'],['s','snail','snail'],['t','turtle','turtle'],['u','umbrella','umbrella'],['v','van','van'],
  ['w','watermelon','watermelon'],['x','fox','fox'],['y','yo-yo','yoyo'],['z','zebra','zebra']
].map(([c, w, p]) => [c, 'p_' + c, w, 'e_' + w, p]);

// ---------- Nối vần ----------
export const TONES = [
  { id: 'ngang', name: 'ngang', mark: '',  color: '#6f7f86' },
  { id: 'huyen', name: 'huyền', mark: '\u0300', color: '#2c7fb8' },
  { id: 'sac',   name: 'sắc',   mark: '\u0301', color: '#d8432b' },
  { id: 'hoi',   name: 'hỏi',   mark: '\u0309', color: '#8a55b0' },
  { id: 'nga',   name: 'ngã',   mark: '\u0303', color: '#c9790c' },
  { id: 'nang',  name: 'nặng',  mark: '\u0323', color: '#3c8a4a' }
];
// "bà:b+a>ba`huyen:grandma" = tiếng : phụ âm + vần > tiếng ngang ` thanh : tranh
const V = s => s.trim().split(/\s+/).map(x => {
  const [w, how, pic] = x.split(':');
  const [parts, rest] = how.split('>');
  const [on, rime] = parts.split('+');
  const [flat, tone] = (rest || '').split('`');
  return { w, on, rime, flat: flat || w, tone: tone || 'ngang', pic, lang: 'vi' };
});
export const BLEND_VI = [
  V('ba:b+a:dad bi:b+i:marbles ca:c+a:sing cô:c+ô:teacher đi:đ+i:walk lê:l+ê:pear na:n+a:custardapple nơ:n+ơ:bow ve:v+e:cicada xe:x+e:van'),
  V('bà:b+a>ba`huyen:grandma bò:b+o>bo`huyen:cow cá:c+a>ca`sac:fish gà:g+a>ga`huyen:hen cờ:c+ơ>cơ`huyen:flag bé:b+e>be`sac:baby dế:d+ê>dê`sac:cricket lá:l+a>la`sac:leaf đá:đ+a>đa`sac:rock cà:c+a>ca`huyen:eggplant'),
  V('tổ:t+ô>tô`hoi:nest cỏ:c+o>co`hoi:grass mũ:m+u>mu`nga:hat vẽ:v+e>ve`nga:draw lọ:l+o>lo`nang:jar mẹ:m+e>me`nang:mom bọ:b+o>bo`nang:bug rổ:r+ô>rô`hoi:basket gỗ:g+ô>gô`nga:log nụ:n+u>nu`nang:bud'),
  V('chó:ch+o>cho`sac:dog nhà:nh+a>nha`huyen:house khế:kh+ê>khê`sac:starfruit thỏ:th+o>tho`hoi:rabbit phở:ph+ơ>phơ`hoi:pho ngô:ng+ô:corn nghe:ngh+e:listen trà:tr+a>tra`huyen:tea ghế:gh+ê>ghê`sac:chair quà:qu+a>qua`huyen:gift'),
  V('kiến:k+iên>kiên`sac:ant hạt:h+át>hát`nang:seeds mật:m+ất>mất`nang:honey sâu:s+âu:caterpillar tôm:t+ôm:shrimp bánh:b+anh>banh`sac:cake trứng:tr+ưng>trưng`sac:egg nấm:n+âm>nâm`sac:mushroom hang:h+ang:tunnel bướm:b+ươm>bươm`sac:butterfly')
];
export const ONSET_VOICE = { b:'l_b',c:'l_c',d:'l_d','đ':'l_dd',g:'l_g',h:'l_h',k:'l_c',l:'l_l',m:'l_m',n:'l_n',r:'l_r',s:'l_s',t:'l_t',v:'l_v',x:'l_x',
  gi:'l_gi',p:'l_p',ch:'l_ch',nh:'l_nh',kh:'l_kh',th:'l_th',ph:'l_ph',tr:'l_tr',ng:'l_ng',ngh:'l_ng',gh:'l_g',qu:'l_qu' };
export const RIME_VOICE = { a:'l_a',e:'l_e','ê':'l_ee',i:'l_i',o:'l_o','ô':'l_oo','ơ':'l_ow',u:'l_u','iên':'r_ien','át':'r_at','ất':'r_aat','âu':'r_au','ôm':'r_om','anh':'r_anh','ưng':'r_ung','âm':'r_am','ang':'r_ang','ươm':'r_uom' };
const E_ = s => s.trim().split(/\s+/).map(x => { const [w, parts, pic] = x.split(':'); return { w, parts: parts.split('+'), pic: pic || w, lang: 'en' }; });
export const BLEND_EN = [
  E_('ant:a+n+t hat:h+a+t jam:j+a+m van:v+a+n'),
  E_('bed:b+e+d leg:l+e+g pig:p+i+g red:r+e+d'),
  E_('dog:d+o+g fox:f+o+x log:l+o+g box:b+o+x:gift'),
  E_('sun:s+u+n bug:b+u+g cup:c+u+p:tea nut:n+u+t'),
  E_('bee:b+ee tree:t+r+ee leaf:l+ea+f fish:f+i+sh')
];
export const PHONE_VOICE = { ee: 'p_ee', ea: 'p_ee', sh: 'p_sh' };

export const TONE_SETS = ['ba bà bá bả bã bạ','ma mà má mả mã mạ','la là lá lả lã lạ','bo bò bó bỏ bõ bọ','be bè bé bẻ bẽ bẹ','đo đò đó đỏ đõ đọ'].map(s => s.split(' '));

// ---------- Tập đọc ----------
export const STORIES = [
  { id: 's1', vi: 'Điệu múa của ong', en: 'The bee dance', pic: 'flower', scene: 'flower', lines: [
    ['Ong bé bay ra vườn.', 'The little bee flies to the garden.'],
    ['A, một bông hoa vàng!', 'Look, a yellow flower!'],
    ['Ong hút mật no căng bụng.', 'She drinks until her tummy is full.'],
    ['Ong bay về tổ, lắc mình nhảy múa.', 'She flies home and does a wiggle dance.'],
    ['Bạn ơi, hoa ở phía kia kìa!', 'Friends, the flowers are over there!'],
    ['Cả đàn cùng bay ra vườn hoa.', 'They all fly out to the flowers.']] },
  { id: 's2', vi: 'Quả bí của ong', en: 'The pumpkin helper', pic: 'garden', scene: 'fruit', lines: [
    ['Hoa bí nở to như cái loa.', 'The pumpkin flower opens like a trumpet.'],
    ['Ong chui vào, phấn dính đầy lông.', 'The bee goes in and gets covered in pollen.'],
    ['Ong bay sang bông hoa khác.', 'She flies to another flower.'],
    ['Phấn rơi xuống. Hoa vui lắm!', 'The pollen falls off. The flower is happy!'],
    ['Hoa rụng, quả bí bé xíu mọc ra.', 'The petals drop and a tiny pumpkin grows.'],
    ['Cảm ơn ong đã giúp cây có quả.', 'Thank you, bee, for helping the plant!']] },
  { id: 's3', vi: 'Ong chúa và đàn con', en: 'The queen and her babies', pic: 'queen', scene: 'nest', lines: [
    ['Ong chúa đi từng ô sáp.', 'The queen walks from cell to cell.'],
    ['Mỗi ô, ong chúa đẻ một quả trứng.', 'She lays one egg in each cell.'],
    ['Trứng nở ra ấu trùng trắng tròn.', 'The eggs become round white larvae.'],
    ['Ong thợ cho ấu trùng ăn.', 'The workers feed the larvae.'],
    ['Ong thợ đậy nắp sáp cho em ngủ.', 'They close the cells so the babies can sleep.'],
    ['Rồi một chú ong mới chui ra!', 'Then a new bee climbs out!']] },
  { id: 's4', vi: 'Cả đàn giữ nhà', en: 'Guarding the hive', pic: 'bee', scene: 'hornet', lines: [
    ['Có con ong bắp cày to tới cửa tổ.', 'A big hornet comes to the hive.'],
    ['Ong gác cửa rung cánh báo tin.', 'The guard bees shake their wings to warn.'],
    ['Bạn ơi, mau ra đây!', 'Friends, come quickly!'],
    ['Cả đàn vây tròn như quả bóng.', 'The bees crowd around like a ball.'],
    ['Nóng quá! Ong bắp cày bay đi mất.', 'Too hot! The hornet flies away.'],
    ['Nhỏ mà cùng nhau thì rất khoẻ.', 'Small bees are strong together.']] }
];

// ---------- Bài hát ---------- (thời gian từng chữ nằm ở audio/voice-index.json)
export const SONGS = [
  { id: 'song_bees_vi', lang: 'vi', title: 'Đàn ong nhỏ', pic: 'bee', lines: ['Vo ve vo ve, ong bay ra cửa','Vo ve vo ve, ong tới vườn hoa','Hoa vàng hoa thơm, ong ngồi ong hút','Mật đầy một bụng, ong bay về nhà','Ong ơi, ong à, bay cùng ta','Vòng qua vườn cải, ghé vườn cà','Ong ơi, ong à, ta cùng ca','La lá la, là la la'] },
  { id: 'song_blend_vi', lang: 'vi', title: 'Nối vần vui', pic: 'grandma', lines: ['Bờ a ba, ba ba ba','Ba huyền bà, bà ơi bà','Hờ oa hoa, hoa hoa hoa','Lờ a la, la sắc lá','Nối vần nào, nối vần vui','Chữ bay hàng một, ong ơi','Ghép vào là thành tiếng rồi','Đọc to lên, bé ơi!'] },
  { id: 'song_bees_en', lang: 'en', title: 'Four little bees', pic: 'honey', lines: ['One little bee wakes up with the sun','Two little bees fly out for fun','Three little bees find a flower so sweet','Four little bees bring a golden treat','Buzz, buzz, carry it home','Fill up every honeycomb','Wiggle to the left, wiggle to the right','Show your friends where the flowers are bright!'] },
  { id: 'song_abc_en', lang: 'en', title: 'B is for bee', pic: 'flower', lines: ['B, B, B is for bee, bee','H, H, H is for hive, hive, hive','F, F, F is for flower, flower','See the bees arrive!','S, S, S is for sun, sun','W, W, W is for wing, wing','Q, Q, Q is for queen, queen','Listen, hear them sing!','Letters in the air, buzzing by','B, H, F, S, W, Q, flying up so high!'] }
];

// ---------- Hoa và các món ----------
// kind: nectar = hoa cho mật; pollen = hoa cho phấn; drink = uống tại chỗ; resin = lấy nhựa làm keo;
//       avoid = tránh xa; ignore = ngửi thử rồi bỏ đi. love: mức hấp dẫn 0..1. pollen: màu phấn.
export const FOODS = [
  { id:'longan', vi:'hoa nhãn', en:'longan flower', kind:'nectar', love:1, group:'nectar', color:0xf3e2a0, pollen:0xe9d28a, smell:11 },
  { id:'coffee', vi:'hoa cà phê', en:'coffee flower', kind:'nectar', love:.9, group:'nectar', color:0xffffff, pollen:0xf4e6b4, smell:11 },
  { id:'pomelo', vi:'hoa bưởi', en:'pomelo flower', kind:'nectar', love:.9, group:'nectar', color:0xfff7e0, pollen:0xf2b51d, smell:12 },
  { id:'lavender', vi:'hoa oải hương', en:'lavender', kind:'nectar', love:.95, group:'nectar', color:0x9a78dc, pollen:0xe58a3a, smell:11 },
  { id:'mustard', vi:'hoa cải', en:'mustard flower', kind:'nectar', love:.9, group:'nectar', color:0xffd92a, pollen:0xf7d02a, smell:9 },
  { id:'sunflower', vi:'hoa hướng dương', en:'sunflower', kind:'pollen', love:.95, group:'pollen', color:0xffb81c, pollen:0xf29a12, smell:9 },
  { id:'pumpkin', vi:'hoa bí', en:'pumpkin flower', kind:'pollen', love:.85, group:'pollen', color:0xff9a1c, pollen:0xf08a14, smell:9 },
  { id:'lotus', vi:'hoa sen', en:'lotus', kind:'pollen', love:.9, group:'pollen', color:0xf07aa4, pollen:0xf7c52c, smell:10 },
  { id:'daisy', vi:'hoa cúc', en:'daisy', kind:'pollen', love:.8, group:'pollen', color:0xfff3c0, pollen:0xf7c93a, smell:8 },
  { id:'maize', vi:'hoa ngô', en:'corn tassel', kind:'pollen', love:.7, group:'pollen', color:0xe9cf6a, pollen:0xf0d870, smell:7 },
  { id:'honey', vi:'giọt mật ong', en:'honey', kind:'drink', love:1, group:'sweet', color:0xf0a010, smell:12 },
  { id:'syrup', vi:'nước đường', en:'sugar water', kind:'drink', love:.9, group:'sweet', color:0xf6ecd0, smell:8 },
  { id:'watermelon', vi:'miếng dưa hấu', en:'watermelon', kind:'drink', love:.7, group:'sweet', color:0xe8413e, smell:8 },
  { id:'grape', vi:'quả nho', en:'grape', kind:'drink', love:.7, group:'sweet', color:0x6b2f86, smell:7 },
  { id:'water', vi:'đĩa nước', en:'water', kind:'drink', love:.6, group:'try', color:0x9fd8ee, smell:7 },
  { id:'resin', vi:'nhựa cây', en:'tree resin', kind:'resin', love:.5, group:'try', color:0xc8560e, pollen:0xc8560e, smell:7 },
  { id:'banana', vi:'lát chuối', en:'banana', kind:'avoid', love:0, group:'try', color:0xf7e08a, smell:8 },
  { id:'garlic', vi:'củ tỏi', en:'garlic', kind:'avoid', love:0, group:'try', color:0xfaf4ea, smell:8 },
  { id:'plastic', vi:'hoa nhựa', en:'plastic flower', kind:'ignore', love:0, group:'try', color:0xff2f8a, smell:8 },
  { id:'marble', vi:'viên bi', en:'marble', kind:'ignore', love:0, group:'try', color:0x3a7bd5, smell:6 }
];
export const FOOD_GROUPS = [['nectar','Hoa cho mật','Nectar'],['pollen','Hoa cho phấn','Pollen'],['sweet','Đồ ngọt','Sweet'],['try','Thử xem','Try it']];

export const FACTS = {
  food: {
    vi: ['Hoa nhãn bé li ti, nhưng cả chùm có rất nhiều mật.','Hoa cà phê nở trắng cả đồi, thơm lừng, ong bay tới rất đông.','Hoa bưởi thơm ngát, ong ngửi thấy từ xa.','Hoa oải hương màu tím. Ong rất thích màu tím và màu xanh!','Mỗi bông hoa cải có một giọt mật bé xíu, ong phải ghé thật nhiều bông.','Hoa hướng dương to như cái đĩa, ong đi vòng vòng để gom phấn.','Hoa bí mở to như cái loa, ong chui hẳn vào trong.','Hoa sen có nhiều nhị vàng, ong lăn mình trong phấn.','Hoa cúc có nhị vàng ở giữa, ong đậu xuống là phấn dính đầy chân.','Hoa ngô không có mật, nhưng có rất nhiều phấn.','Mật ong ngọt lịm, ong uống rồi mang về tổ cất lại.','Nước đường ngọt giống mật hoa, người nuôi ong hay cho ong uống.','Dưa hấu đã cắt sẵn, ong chỉ việc hút nước ngọt.','Ong không cắn thủng được vỏ nho. Bé chạm vào quả nho để giúp ong nhé!','Trời nóng, ong mang nước về rồi quạt cánh cho tổ mát.','Nhựa cây dính lắm, ong mang về làm keo để bít khe hở trong tổ.','Mùi chuối giống mùi ong báo động, nên ong bay tránh xa.','Tỏi có mùi hăng quá, ong quay đầu bay đi!','Hoa nhựa đẹp nhưng không có mùi thơm, cũng không có mật.','Viên bi tròn và nhẵn, ong ngửi thử rồi bay đi.'],
    en: ['Longan flowers are tiny, but a whole bunch has lots of nectar.','Coffee flowers turn the hills white and smell so good that many bees come.','Pomelo flowers smell lovely, bees notice them from far away.','Lavender is purple. Bees love purple and blue!','Each mustard flower has one tiny drop, so the bee visits many of them.','A sunflower is as big as a plate, the bee walks around it to gather pollen.','The pumpkin flower opens like a trumpet, and the bee climbs right in.','The lotus has many yellow stamens, the bee rolls in the pollen.','The daisy has a yellow centre, and pollen sticks to the bee\'s legs.','Corn flowers have no nectar, but they have lots of pollen.','Sweet honey! The bees drink it and store it at home again.','Sugar water is sweet like nectar, beekeepers sometimes give it to their bees.','The watermelon is already cut, so the bees can drink the sweet juice.','Bees cannot bite through grape skin. Tap the grape to help them!','On hot days, bees bring water home and fan their wings to cool the hive.','Tree resin is sticky, bees use it as glue to fill cracks in the hive.','Banana smells like a bee alarm, so the bees stay away.','Garlic smells too strong, the bees turn around!','The plastic flower is pretty, but it has no scent and no nectar.','The marble is round and smooth, the bee sniffs it and flies away.'] }
};
// Nơi trong tổ, bộ phận cơ thể, và các kiểu ong: [id, vi, en, câu vi, câu en]
export const INFO = [
  ['r_honey','kho mật','the honey store','Ong cất mật ở trên cao, đầy rồi thì đậy nắp sáp lại.','Honey is kept at the top, and full cells are closed with wax.'],
  ['r_pollen','kho phấn hoa','the pollen store','Mỗi loài hoa cho một màu phấn, nên kho này có nhiều màu.','Each flower has its own pollen color, so this place is colorful.'],
  ['r_brood','phòng em bé','the nursery','Mỗi em bé ong nằm trong một ô riêng, có ong thợ cho ăn.','Every baby bee has its own cell, and workers feed it.'],
  ['r_queen','phòng của ong chúa mới','the queen cells','Ong chúa mới lớn lên trong những ô sáp to như củ lạc.','New queens grow up in big wax cells shaped like peanuts.'],
  ['r_dance','sàn nhảy','the dance floor','Ong về tổ thì lắc mình nhảy múa, để chỉ cho bạn đường tới hoa.','Bees come home and do a wiggle dance to show where the flowers are.'],
  ['b_head','đầu','head','Đầu ong có mắt, có râu, có hàm và có vòi.','The head has eyes, antennae, jaws and a tongue.'],
  ['b_antenna','râu','antennae','Ong dùng râu để ngửi mùi hoa và để sờ.','Bees smell flowers and touch things with their antennae.'],
  ['b_eye','mắt','eyes','Ong có năm mắt, hai mắt to và ba mắt bé trên đỉnh đầu.','Bees have five eyes, two big ones and three small ones on top.'],
  ['b_tongue','vòi','tongue','Vòi giống cái ống hút, để hút mật hoa.','The tongue works like a straw to drink nectar.'],
  ['b_thorax','ngực','thorax','Chân và cánh đều mọc ra từ ngực, ngực có nhiều lông tơ.','Legs and wings grow from the furry thorax.'],
  ['b_wing','cánh','wings','Ong có bốn cánh, vỗ nhanh quá nên nghe tiếng vo ve.','Bees have four wings. They beat so fast that we hear a buzz.'],
  ['b_belly','bụng','belly','Trong bụng có một cái túi riêng để đựng mật mang về.','Inside the belly is a special bag to carry nectar home.'],
  ['b_sting','ngòi đốt','stinger','Ong mật chỉ đốt khi sợ hãi. Bé đứng yên thì ong sẽ bay đi.','Honeybees sting only when they are scared. Stay still and they fly away.'],
  ['b_basket','giỏ phấn','pollen baskets','Chân sau có cái giỏ để đựng phấn hoa.','The back legs have baskets for carrying pollen.'],
  ['k_worker','ong thợ','worker','Ong thợ là con gái, làm hết mọi việc trong tổ.','Workers are girls, and they do all the jobs in the hive.'],
  ['k_drone','ong đực','drone','Ong đực có mắt rất to và không có ngòi đốt.','Drones are boys with very big eyes and no stinger.'],
  ['k_queen','ong chúa','queen','Ong chúa là mẹ của cả đàn, bụng dài nhất tổ.','The queen is the mother of all, with the longest belly.'],
  ['k_egg','trứng','egg','Trứng ong bé như hạt gạo tí hon, đứng trong ô sáp.','A bee egg looks like a tiny grain of rice standing in its cell.'],
  ['k_larva','ấu trùng','larva','Ấu trùng trắng tròn, không có chân, ăn suốt ngày.','The larva is round and white, has no legs and eats all day.'],
  ['k_pupa','nhộng','pupa','Nhộng nằm im dưới nắp sáp, đang biến thành ong lớn.','The pupa lies still under a wax lid while it turns into a bee.']
];
export const SAY = [
  ['welcome','Chào bé, đây là nhà của đàn ong!','Hello, welcome to the bee house!'],
  ['feed','Bé chọn một loài hoa, rồi chạm xuống vườn để trồng cho ong nhé!','Pick a flower, then tap the garden to plant it for the bees!'],
  ['like','Ong thích lắm!','The bees love it!'],
  ['trail','Ong gọi thêm bạn bay tới kìa!','Look, more bees are coming to the flowers!'],
  ['dance','Ong đang nhảy múa để chỉ đường tới chỗ hoa đấy!','The bee is dancing to show the way to the flowers!'],
  ['fruit','Nhờ ong mà hoa đã thành quả rồi!','Thanks to the bees, the flowers made fruit and seeds!'],
  ['skin','Vỏ nho dai quá, bé chạm vào quả nho để giúp ong nhé!','The skin is too tough. Tap the grape to help the bees!'],
  ['dislike','Ôi, ong không thích mùi này!','Oh, the bees do not like this smell!'],
  ['ignore','Ong không ăn cái này đâu.','The bees do not want this.'],
  ['find','Bé tìm giúp ong nhé!','Can you help the bees find it?'],
  ['born','Một chú ong mới vừa ra đời!','A new bee is born!'],
  ['nest','Mình cùng xem trong tổ ong nào!',"Let's look inside the hive!"],
  ['model','Đây là một chú ong phóng to.','This is a bee, made very big.'],
  ['sing','Cùng hát với đàn ong nào!',"Let's sing with the bees!"],
  ['join','Chạm vào từng chú ong để nghe, rồi ghép lại nhé!','Tap each bee to hear its sound, then put them together!'],
  ['alarm','Có kẻ lạ! Ong gác cửa gọi cả đàn ra giữ nhà!','Danger! The guard bees call everyone to protect the hive!'],
  ['caught','Ôi, một bạn ong bị nhện bắt rồi! Mau cứu bạn!','Oh no, the spider caught a bee! Hurry, save her!'],
  ['saved','Bạn ong được cứu rồi!','The bee is safe now!'],
  ['won','Đàn ong giỏi quá! Kẻ lạ đi mất rồi!','Well done, bees! The stranger is gone!'],
  ['hungry','Vườn chưa có hoa, bé trồng hoa cho ong nhé!','The garden has no flowers yet, please plant some for the bees!'],
  // dùng lại giọng đã thu
  ['repeat','Bé đọc theo nào!','Now you say it!'],['great','Giỏi quá!','Great job!'],['right','Đúng rồi!',"That's right!"],['again','Mình thử lại nhé!',"Let's try again!"],
  ['tone','Nghe xem tiếng này đi lên hay đi xuống nào.','Listen, does the sound go up or down?'],['tapword','Chạm vào một từ để nghe lại nhé.','Tap a word to hear it again.']
];
