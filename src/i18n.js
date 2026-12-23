// 文言と言語の切り替え。どの言語で始めるかは index.html の先頭で決め、<html lang> に入れてある
const S = {
  ja: {
    title: 'つるツリー', bare: 'ただの木', newYear: '正月ツリー', lead: '好きな画像を吊るせるクリスマスツリー', visiting: 'シェアされたツリー', stage: '3Dのクリスマスツリー',
    xmas: '今日はクリスマス', eve: '今夜はクリスマスイブ', late: (d) => `もう${d}日ですが、飾っておきましょう`, jan: '年が明けても、飾っておきましょう', days: (n) => `イブまであと${n}日`,
    shapes: ['ボール', 'チェキ', 'メダル', 'はこ', 'ほし', 'アクキー'], sizes: ['小', '中', '大'], colors: ['パール', '金', '水色', 'ももいろ', 'しましま', '水玉', 'ギザギザ', '赤', '紺', '藤色'], hangColor: (c) => `${c}の飾りを選ぶ`,
    pick: '画像を吊るす', hand: 'つかむ', snow: '雪玉', shake: 'ゆらす', shakeHint: '押しつづけると飾りが落ちます', reset: '最初のツリーに戻す', resetAsk: '吊るした画像をすべて消して、最初のツリーに戻しますか?', own: '自分のツリーを飾る',
    lampOn: '部屋の明かりをつける', lampOff: '部屋の明かりを消す', mute: '音を消す', unmute: '音を出す', lang: '言語', rescue: (n) => `落ちた飾り ${n}個を吊るしなおす`,
    nav: '表示と保存', tag: '選んだ飾り', shape: '形', size: '大きさ', color: '色や柄', tools: '道具', remove: 'この飾りを消す', close: '閉じる', changeImg: '画像を変える', addImg: '画像を入れる',
    share: 'シェア', shareTitle: 'ツリーをシェア', photoAlt: 'いまのツリーの写真', withImg: '画像もリンクに入れる', withImgHint: '小さく縮めて入れます。リンクを開いた人に見えます', copy: 'リンクをコピー', copied: 'コピーしました', photo: '写真を保存', send: 'アプリで送る', postX: 'Xに投稿',
    xCopy: '写真もコピーします。投稿画面で貼り付けてください', xSend: '写真も付けるときは「アプリで送る」から', xSave: '写真は保存してから投稿画面で付けてください', xOver: (n) => `多すぎる分の${n}枚は、Xでは無地になります`, post: 'ツリーを飾りました', tagX: '#つるツリー',
    drop: '枝の上で離すと、そこに吊るします', full: '枝がいっぱいです', queue: (n) => (n > 1 ? `ツリーをタップして付ける(あと${n}枚)` : 'ツリーをタップして付ける'), queueAuto: 'おまかせ', hangHint: 'ツリーをタップすると、選んだ飾りが付きます', snowHint: 'ツリーをタップすると雪玉を投げます', noStore: 'この端末には保存できませんでした', notImg: '画像ファイルを選んでください', failN: (n) => `${n}枚は読み込めませんでした`, fail1: 'この画像は読み込めませんでした', linkFail: 'リンクを作れませんでした', badLink: 'このリンクは読み込めませんでした',
    mochi: '気の早い鏡餅になりました', mikan: 'みかんが出てきました', cat: 'においにつられて猫が来ます', santa: 'サンタが落とし物をしました',
  },
  en: {
    title: 'Tsuru Tree', bare: 'Just a Tree', newYear: 'New Year Tree', lead: 'Hang your own pictures on a Christmas tree', visiting: 'A tree shared with you', stage: '3D Christmas tree',
    xmas: "It's Christmas today", eve: "It's Christmas Eve tonight", late: (d) => `It's already the ${d}th, but let's keep it up`, jan: "It's a new year, but let's keep it up", days: (n) => `${n} ${n === 1 ? 'day' : 'days'} to Christmas Eve`,
    shapes: ['Ball', 'Photo', 'Medal', 'Gift', 'Star', 'Cutout'], sizes: ['S', 'M', 'L'], colors: ['Pearl', 'Gold', 'Light blue', 'Pink', 'Stripes', 'Dots', 'Zigzag', 'Red', 'Navy', 'Lilac'], hangColor: (c) => `Choose an ornament: ${c}`,
    pick: 'Hang pictures', hand: 'Grab', snow: 'Snowball', shake: 'Shake', shakeHint: 'Keep holding and ornaments fall off', reset: 'Start over', resetAsk: 'Remove all your pictures and go back to the first tree?', own: 'Decorate my own tree',
    lampOn: 'Turn the lights on', lampOff: 'Turn the lights off', mute: 'Mute', unmute: 'Unmute', lang: 'Language', rescue: (n) => `Hang ${n} fallen ${n === 1 ? 'ornament' : 'ornaments'} back up`,
    nav: 'View and save', tag: 'Selected ornament', shape: 'Shape', size: 'Size', color: 'Color or pattern', tools: 'Tool', remove: 'Delete this ornament', close: 'Close', changeImg: 'Change picture', addImg: 'Add a picture',
    share: 'Share', shareTitle: 'Share your tree', photoAlt: 'Photo of your tree', withImg: 'Include pictures in the link', withImgHint: 'They are shrunk to fit. Anyone with the link can see them', copy: 'Copy link', copied: 'Copied', photo: 'Save photo', send: 'Send to app', postX: 'Post on X',
    xCopy: 'The photo is copied too. Paste it into your post', xSend: 'To attach the photo, use “Send to app”', xSave: 'To attach the photo, save it first', xOver: (n) => `${n} ${n === 1 ? 'picture does' : 'pictures do'} not fit and will be plain on X`, post: 'I decorated a tree', tagX: '#TsuruTree',
    drop: 'Drop on a branch to hang it there', full: 'The branches are full', queue: (n) => (n > 1 ? `Tap the tree to hang it (${n} left)` : 'Tap the tree to hang it'), queueAuto: 'Auto', hangHint: 'Tap the tree to add this ornament', snowHint: 'Tap the tree to throw a snowball', noStore: 'Could not save on this device', notImg: 'Please choose an image file', failN: (n) => `Could not load ${n} ${n === 1 ? 'picture' : 'pictures'}`, fail1: 'Could not load this picture', linkFail: 'Could not make the link', badLink: 'Could not open this link',
    mochi: 'It became an early New Year mochi', mikan: 'A mandarin popped out', cat: 'The smell is luring a cat', santa: 'Santa dropped something',
  },
  'zh-Hans': {
    title: 'Tsuru Tree', bare: '只是一棵树', newYear: '新年树', lead: '把喜欢的图片挂上圣诞树', visiting: '分享给你的圣诞树', stage: '3D圣诞树',
    xmas: '今天是圣诞节', eve: '今晚是平安夜', late: (d) => `已经${d}号了，还是继续挂着吧`, jan: '新年到了，还是继续挂着吧', days: (n) => `距离平安夜还有${n}天`,
    shapes: ['圆球', '拍立得', '奖牌', '礼盒', '星星', '立牌'], sizes: ['小', '中', '大'], colors: ['珍珠白', '金色', '浅蓝', '粉色', '条纹', '圆点', '锯齿', '红色', '藏蓝', '淡紫'], hangColor: (c) => `选择挂饰：${c}`,
    pick: '挂上图片', hand: '抓取', snow: '雪球', shake: '摇一摇', shakeHint: '按住不放，挂饰会掉下来', reset: '恢复最初的树', resetAsk: '要删除所有挂上的图片，恢复最初的树吗？', own: '装饰我自己的树',
    lampOn: '开灯', lampOff: '关灯', mute: '静音', unmute: '打开声音', lang: '语言', rescue: (n) => `把掉落的${n}个挂饰挂回去`,
    nav: '显示与保存', tag: '选中的挂饰', shape: '形状', size: '大小', color: '颜色或图案', tools: '工具', remove: '删除这个挂饰', close: '关闭', changeImg: '更换图片', addImg: '放入图片',
    share: '分享', shareTitle: '分享圣诞树', photoAlt: '当前圣诞树的照片', withImg: '链接中包含图片', withImgHint: '图片会缩小。打开链接的人都能看到', copy: '复制链接', copied: '已复制', photo: '保存照片', send: '用应用发送', postX: '发布到X',
    xCopy: '照片也会复制，请在发帖页面粘贴', xSend: '想附上照片，请用“用应用发送”', xSave: '想附上照片，请先保存再添加', xOver: (n) => `有${n}张放不下，在X上会显示为纯色`, post: '我装饰了一棵圣诞树', tagX: '#TsuruTree',
    drop: '在树枝上松开，就会挂在那里', full: '树枝已经挂满了', queue: (n) => (n > 1 ? `点一下圣诞树挂上（还有${n}张）` : '点一下圣诞树挂上'), queueAuto: '自动', hangHint: '点一下圣诞树，就能挂上选中的挂饰', snowHint: '点一下圣诞树就能扔雪球', noStore: '无法保存到此设备', notImg: '请选择图片文件', failN: (n) => `有${n}张图片无法读取`, fail1: '无法读取这张图片', linkFail: '无法生成链接', badLink: '无法打开这个链接',
    mochi: '提前变成了新年镜饼', mikan: '蹦出了一个橘子', cat: '香味把猫引来了', santa: '圣诞老人掉了东西',
  },
  'zh-Hant': {
    title: 'Tsuru Tree', bare: '只是一棵樹', newYear: '新年樹', lead: '把喜歡的圖片掛上聖誕樹', visiting: '分享給你的聖誕樹', stage: '3D聖誕樹',
    xmas: '今天是聖誕節', eve: '今晚是平安夜', late: (d) => `已經${d}號了，還是繼續掛著吧`, jan: '新年到了，還是繼續掛著吧', days: (n) => `距離平安夜還有${n}天`,
    shapes: ['圓球', '拍立得', '獎牌', '禮盒', '星星', '立牌'], sizes: ['小', '中', '大'], colors: ['珍珠白', '金色', '淺藍', '粉紅', '條紋', '圓點', '鋸齒', '紅色', '深藍', '淡紫'], hangColor: (c) => `選擇吊飾：${c}`,
    pick: '掛上圖片', hand: '抓取', snow: '雪球', shake: '搖一搖', shakeHint: '按住不放，吊飾會掉下來', reset: '恢復最初的樹', resetAsk: '要刪除所有掛上的圖片，恢復最初的樹嗎？', own: '裝飾我自己的樹',
    lampOn: '開燈', lampOff: '關燈', mute: '靜音', unmute: '開啟聲音', lang: '語言', rescue: (n) => `把掉落的${n}個吊飾掛回去`,
    nav: '顯示與儲存', tag: '選取的吊飾', shape: '形狀', size: '大小', color: '顏色或圖案', tools: '工具', remove: '刪除這個吊飾', close: '關閉', changeImg: '更換圖片', addImg: '放入圖片',
    share: '分享', shareTitle: '分享聖誕樹', photoAlt: '目前聖誕樹的照片', withImg: '連結中包含圖片', withImgHint: '圖片會縮小。打開連結的人都看得到', copy: '複製連結', copied: '已複製', photo: '儲存照片', send: '用應用程式傳送', postX: '發佈到X',
    xCopy: '照片也會複製，請在發文畫面貼上', xSend: '想附上照片，請用「用應用程式傳送」', xSave: '想附上照片，請先儲存再加入', xOver: (n) => `有${n}張放不下，在X上會顯示為素色`, post: '我裝飾了一棵聖誕樹', tagX: '#TsuruTree',
    drop: '在樹枝上放開，就會掛在那裡', full: '樹枝已經掛滿了', queue: (n) => (n > 1 ? `點一下聖誕樹掛上（還有${n}張）` : '點一下聖誕樹掛上'), queueAuto: '自動', hangHint: '點一下聖誕樹，就能掛上選取的吊飾', snowHint: '點一下聖誕樹就能丟雪球', noStore: '無法儲存到此裝置', notImg: '請選擇圖片檔案', failN: (n) => `有${n}張圖片無法讀取`, fail1: '無法讀取這張圖片', linkFail: '無法建立連結', badLink: '無法打開這個連結',
    mochi: '提早變成了新年鏡餅', mikan: '蹦出了一顆橘子', cat: '香味把貓引來了', santa: '聖誕老人掉了東西',
  },
  ko: {
    title: 'Tsuru Tree', bare: '그냥 나무', newYear: '새해 트리', lead: '좋아하는 사진을 거는 크리스마스트리', visiting: '공유받은 트리', stage: '3D 크리스마스트리',
    xmas: '오늘은 크리스마스', eve: '오늘 밤은 크리스마스이브', late: (d) => `벌써 ${d}일이지만 계속 걸어 둬요`, jan: '새해가 됐지만 계속 걸어 둬요', days: (n) => `이브까지 ${n}일`,
    shapes: ['볼', '폴라로이드', '메달', '상자', '별', '아크릴'], sizes: ['소', '중', '대'], colors: ['진주색', '금색', '하늘색', '분홍색', '줄무늬', '물방울', '지그재그', '빨간색', '남색', '연보라'], hangColor: (c) => `장식 고르기: ${c}`,
    pick: '사진 걸기', hand: '잡기', snow: '눈덩이', shake: '흔들기', shakeHint: '계속 누르면 장식이 떨어져요', reset: '처음 트리로 되돌리기', resetAsk: '걸어 둔 사진을 모두 지우고 처음 트리로 되돌릴까요?', own: '내 트리 꾸미기',
    lampOn: '방 불 켜기', lampOff: '방 불 끄기', mute: '소리 끄기', unmute: '소리 켜기', lang: '언어', rescue: (n) => `떨어진 장식 ${n}개 다시 걸기`,
    nav: '보기와 저장', tag: '선택한 장식', shape: '모양', size: '크기', color: '색과 무늬', tools: '도구', remove: '이 장식 지우기', close: '닫기', changeImg: '사진 바꾸기', addImg: '사진 넣기',
    share: '공유', shareTitle: '트리 공유', photoAlt: '지금 트리의 사진', withImg: '링크에 사진도 넣기', withImgHint: '작게 줄여서 넣어요. 링크를 연 사람에게 보여요', copy: '링크 복사', copied: '복사했어요', photo: '사진 저장', send: '앱으로 보내기', postX: 'X에 올리기',
    xCopy: '트리 사진도 복사돼요. 글쓰기 화면에 붙여넣으세요', xSend: '트리 사진도 올리려면 “앱으로 보내기”로', xSave: '트리 사진은 저장한 뒤 직접 첨부하세요', xOver: (n) => `넘치는 ${n}장은 X에서 무지로 보여요`, post: '트리를 꾸몄어요', tagX: '#TsuruTree',
    drop: '가지 위에서 놓으면 그곳에 걸려요', full: '가지가 꽉 찼어요', queue: (n) => (n > 1 ? `트리를 눌러 거세요 (${n}장 남음)` : '트리를 눌러 거세요'), queueAuto: '자동', hangHint: '트리를 누르면 고른 장식이 걸려요', snowHint: '트리를 누르면 눈덩이를 던져요', noStore: '이 기기에 저장하지 못했어요', notImg: '이미지 파일을 골라 주세요', failN: (n) => `${n}장은 불러오지 못했어요`, fail1: '이 사진을 불러오지 못했어요', linkFail: '링크를 만들지 못했어요', badLink: '이 링크를 열지 못했어요',
    mochi: '성급한 새해 떡 장식이 됐어요', mikan: '귤이 나왔어요', cat: '냄새에 이끌려 고양이가 와요', santa: '산타가 선물을 떨어뜨렸어요',
  },
  es: {
    title: 'Tsuru Tree', bare: 'Solo un árbol', newYear: 'Árbol de Año Nuevo', lead: 'Cuelga tus imágenes en un árbol de Navidad', visiting: 'Un árbol compartido contigo', stage: 'Árbol de Navidad en 3D',
    xmas: 'Hoy es Navidad', eve: 'Esta noche es Nochebuena', late: (d) => `Ya es día ${d}, pero dejémoslo puesto`, jan: 'Ya es año nuevo, pero dejémoslo puesto', days: (n) => (n === 1 ? 'Falta 1 día para Nochebuena' : `Faltan ${n} días para Nochebuena`),
    shapes: ['Bola', 'Foto', 'Medalla', 'Regalo', 'Estrella', 'Silueta'], sizes: ['P', 'M', 'G'], colors: ['Perla', 'Dorado', 'Celeste', 'Rosa', 'Rayas', 'Lunares', 'Zigzag', 'Rojo', 'Azul marino', 'Lila'], hangColor: (c) => `Elegir un adorno: ${c}`,
    pick: 'Colgar imágenes', hand: 'Agarrar', snow: 'Bola de nieve', shake: 'Sacudir', shakeHint: 'Mantén pulsado y los adornos se caen', reset: 'Volver al árbol inicial', resetAsk: '¿Borrar todas tus imágenes y volver al árbol inicial?', own: 'Decorar mi árbol',
    lampOn: 'Encender la luz', lampOff: 'Apagar la luz', mute: 'Silenciar', unmute: 'Activar el sonido', lang: 'Idioma', rescue: (n) => (n === 1 ? 'Volver a colgar 1 adorno caído' : `Volver a colgar ${n} adornos caídos`),
    nav: 'Ver y guardar', tag: 'Adorno elegido', shape: 'Forma', size: 'Tamaño', color: 'Color o dibujo', tools: 'Herramienta', remove: 'Borrar este adorno', close: 'Cerrar', changeImg: 'Cambiar imagen', addImg: 'Poner una imagen',
    share: 'Compartir', shareTitle: 'Compartir el árbol', photoAlt: 'Foto de tu árbol', withImg: 'Incluir imágenes en el enlace', withImgHint: 'Se reducen de tamaño. Las verá quien abra el enlace', copy: 'Copiar enlace', copied: 'Copiado', photo: 'Guardar foto', send: 'Enviar', postX: 'Publicar en X',
    xCopy: 'También se copia la foto. Pégala en tu publicación', xSend: 'Para adjuntar la foto, usa «Enviar»', xSave: 'Para adjuntar la foto, guárdala primero', xOver: (n) => (n === 1 ? '1 imagen no cabe y saldrá lisa en X' : `${n} imágenes no caben y saldrán lisas en X`), post: 'He decorado un árbol', tagX: '#TsuruTree',
    drop: 'Suéltala sobre una rama para colgarla ahí', full: 'Las ramas están llenas', queue: (n) => (n > 1 ? `Toca el árbol para colgarla (quedan ${n})` : 'Toca el árbol para colgarla'), queueAuto: 'Auto', hangHint: 'Toca el árbol para poner este adorno', snowHint: 'Toca el árbol para lanzar una bola de nieve', noStore: 'No se pudo guardar en este dispositivo', notImg: 'Elige un archivo de imagen', failN: (n) => (n === 1 ? 'No se pudo cargar 1 imagen' : `No se pudieron cargar ${n} imágenes`), fail1: 'No se pudo cargar esta imagen', linkFail: 'No se pudo crear el enlace', badLink: 'No se pudo abrir este enlace',
    mochi: 'Ahora es un mochi de Año Nuevo adelantado', mikan: 'Ha salido una mandarina', cat: 'El olor atrae a un gato', santa: 'A Papá Noel se le ha caído algo',
  },
  fr: {
    title: 'Tsuru Tree', bare: 'Juste un arbre', newYear: 'Sapin du Nouvel An', lead: 'Accrochez vos images à un sapin de Noël', visiting: 'Un sapin partagé avec vous', stage: 'Sapin de Noël en 3D',
    xmas: "C'est Noël aujourd'hui", eve: "C'est le réveillon ce soir", late: (d) => `Déjà le ${d}, mais gardons-le encore`, jan: 'Bonne année, mais gardons-le encore', days: (n) => `${n} ${n === 1 ? 'jour' : 'jours'} avant le réveillon`,
    shapes: ['Boule', 'Photo', 'Médaille', 'Cadeau', 'Étoile', 'Découpe'], sizes: ['P', 'M', 'G'], colors: ['Perle', 'Or', 'Bleu ciel', 'Rose', 'Rayures', 'Pois', 'Zigzag', 'Rouge', 'Bleu marine', 'Lilas'], hangColor: (c) => `Choisir une décoration : ${c}`,
    pick: 'Accrocher des images', hand: 'Saisir', snow: 'Boule de neige', shake: 'Secouer', shakeHint: 'Maintenez appuyé pour faire tomber les décorations', reset: 'Revenir au sapin de départ', resetAsk: 'Supprimer toutes vos images et revenir au sapin de départ ?', own: 'Décorer mon sapin',
    lampOn: 'Allumer la lumière', lampOff: 'Éteindre la lumière', mute: 'Couper le son', unmute: 'Activer le son', lang: 'Langue', rescue: (n) => (n === 1 ? 'Raccrocher 1 décoration tombée' : `Raccrocher ${n} décorations tombées`),
    nav: 'Affichage et enregistrement', tag: 'Décoration choisie', shape: 'Forme', size: 'Taille', color: 'Couleur ou motif', tools: 'Outil', remove: 'Supprimer cette décoration', close: 'Fermer', changeImg: "Changer l'image", addImg: 'Ajouter une image',
    share: 'Partager', shareTitle: 'Partager le sapin', photoAlt: 'Photo de votre sapin', withImg: 'Inclure les images dans le lien', withImgHint: 'Elles sont réduites. Toute personne ayant le lien les verra', copy: 'Copier le lien', copied: 'Copié', photo: 'Enregistrer', send: 'Envoyer', postX: 'Publier sur X',
    xCopy: 'La photo est copiée aussi. Collez-la dans votre post', xSend: 'Pour joindre la photo, utilisez « Envoyer »', xSave: "Pour joindre la photo, enregistrez-la d'abord", xOver: (n) => (n === 1 ? '1 image en trop sera unie sur X' : `${n} images en trop seront unies sur X`), post: "J'ai décoré un sapin", tagX: '#TsuruTree',
    drop: "Lâchez sur une branche pour l'y accrocher", full: 'Les branches sont pleines', queue: (n) => (n > 1 ? `Touchez le sapin pour l'accrocher (reste ${n})` : "Touchez le sapin pour l'accrocher"), queueAuto: 'Auto', hangHint: 'Touchez le sapin pour y mettre cette décoration', snowHint: 'Touchez le sapin pour lancer une boule de neige', noStore: "Impossible d'enregistrer sur cet appareil", notImg: 'Choisissez un fichier image', failN: (n) => (n === 1 ? "1 image n'a pas pu être chargée" : `${n} images n'ont pas pu être chargées`), fail1: "Cette image n'a pas pu être chargée", linkFail: "Le lien n'a pas pu être créé", badLink: "Ce lien n'a pas pu être ouvert",
    mochi: 'Un mochi du Nouvel An, un peu en avance', mikan: 'Une mandarine est sortie', cat: "L'odeur attire un chat", santa: 'Le père Noël a laissé tomber quelque chose',
  },
  de: {
    title: 'Tsuru Tree', bare: 'Nur ein Baum', newYear: 'Neujahrsbaum', lead: 'Häng deine Bilder an einen Weihnachtsbaum', visiting: 'Ein Baum, der mit dir geteilt wurde', stage: '3D-Weihnachtsbaum',
    xmas: 'Heute ist Weihnachten', eve: 'Heute ist Heiligabend', late: (d) => `Schon der ${d}., aber er bleibt noch stehen`, jan: 'Neues Jahr, aber er bleibt noch stehen', days: (n) => `Noch ${n} ${n === 1 ? 'Tag' : 'Tage'} bis Heiligabend`,
    shapes: ['Kugel', 'Foto', 'Medaille', 'Paket', 'Stern', 'Figur'], sizes: ['S', 'M', 'L'], colors: ['Perle', 'Gold', 'Hellblau', 'Rosa', 'Streifen', 'Punkte', 'Zickzack', 'Rot', 'Marineblau', 'Flieder'], hangColor: (c) => `Schmuck wählen: ${c}`,
    pick: 'Bilder aufhängen', hand: 'Greifen', snow: 'Schneeball', shake: 'Schütteln', shakeHint: 'Gedrückt halten, dann fällt Schmuck herunter', reset: 'Zurück zum ersten Baum', resetAsk: 'Alle deine Bilder löschen und zum ersten Baum zurückkehren?', own: 'Eigenen Baum schmücken',
    lampOn: 'Licht einschalten', lampOff: 'Licht ausschalten', mute: 'Ton aus', unmute: 'Ton an', lang: 'Sprache', rescue: (n) => (n === 1 ? '1 gefallenes Teil wieder aufhängen' : `${n} gefallene Teile wieder aufhängen`),
    nav: 'Ansicht und Speichern', tag: 'Ausgewählter Schmuck', shape: 'Form', size: 'Größe', color: 'Farbe oder Muster', tools: 'Werkzeug', remove: 'Diesen Schmuck löschen', close: 'Schließen', changeImg: 'Bild ändern', addImg: 'Bild einfügen',
    share: 'Teilen', shareTitle: 'Baum teilen', photoAlt: 'Foto deines Baums', withImg: 'Bilder in den Link aufnehmen', withImgHint: 'Sie werden verkleinert. Wer den Link öffnet, sieht sie', copy: 'Link kopieren', copied: 'Kopiert', photo: 'Foto sichern', send: 'Senden', postX: 'Auf X posten',
    xCopy: 'Das Foto wird mitkopiert. Füge es in deinen Post ein', xSend: 'Mit Foto? Nutze „Senden“', xSave: 'Mit Foto? Sichere es zuerst', xOver: (n) => (n === 1 ? '1 Bild ist zu viel und erscheint auf X einfarbig' : `${n} Bilder sind zu viel und erscheinen auf X einfarbig`), post: 'Ich habe einen Baum geschmückt', tagX: '#TsuruTree',
    drop: 'Über einem Zweig loslassen, um es dort aufzuhängen', full: 'Die Zweige sind voll', queue: (n) => (n > 1 ? `Tippe auf den Baum zum Aufhängen (noch ${n})` : 'Tippe auf den Baum zum Aufhängen'), queueAuto: 'Auto', hangHint: 'Tippe auf den Baum, um diesen Schmuck aufzuhängen', snowHint: 'Tippe auf den Baum, um einen Schneeball zu werfen', noStore: 'Auf diesem Gerät nicht gespeichert', notImg: 'Bitte eine Bilddatei wählen', failN: (n) => (n === 1 ? '1 Bild konnte nicht geladen werden' : `${n} Bilder konnten nicht geladen werden`), fail1: 'Dieses Bild konnte nicht geladen werden', linkFail: 'Der Link konnte nicht erstellt werden', badLink: 'Dieser Link konnte nicht geöffnet werden',
    mochi: 'Jetzt ist es ein verfrühtes Neujahrs-Mochi', mikan: 'Eine Mandarine kam heraus', cat: 'Der Duft lockt eine Katze an', santa: 'Der Weihnachtsmann hat etwas verloren',
  },
};
export const LANGS = { ja: '日本語', en: 'English', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', ko: '한국어', es: 'Español', fr: 'Français', de: 'Deutsch' };
const root = document.documentElement, live = [];
export const lang = () => (S[root.lang] ? root.lang : 'en');
export const t = (k, ...a) => { const v = S[lang()][k] ?? S.en[k]; return typeof v === 'function' ? v(...a) : v; };
/** 文言を入れる処理。言語を変えたときにもう一度呼ばれる */
export const text = (fn) => { live.push(fn); fn(); };
export function setLang(l) {
  root.lang = l; try { localStorage.tsuruLang = l; } catch {}
  const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); }
  for (const fn of live) fn();
}
text(() => {
  document.title = `${t('title')} | ${t('lead')}`;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
});
if (import.meta.env.DEV) { const want = Object.keys(S.ja).sort().join(); for (const l in S) if (Object.keys(S[l]).sort().join() !== want) console.error('i18n: missing keys', l); }
