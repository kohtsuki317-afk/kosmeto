let sb, aiOn = false;
const MAKE = ["ベース","アイ","アイブロウ","チーク","リップ","カラコン","ネイル","香水"];
const SKIN = ["洗顔・クレンジング","化粧水","美容液","乳液・クリーム","日焼け止め","パック","ボディ・ヘア"];
const CATS = [...MAKE, ...SKIN, "スキンケア", "その他"]; // 「スキンケア」は旧データ用
const PAO = {"洗顔・クレンジング":6,"化粧水":12,"美容液":6,"乳液・クリーム":12,"日焼け止め":12,"パック":6,"ベース":12,"アイ":12,"アイブロウ":12,"カラコン":1,"チーク":12,"リップ":12,"ネイル":12,"香水":36};
const ST = {stock:"未開封", using:"使用中", finished:"使い切り", wish:"ほしい物"};
let items = [], tab = "list", filter = "全て", group = "全て", user = null, aiText = "";
const $ = s => document.querySelector(s);
const esc = s => (s ?? "").toString().replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const today = () => new Date().toISOString().slice(0,10);
const daysLeft = d => d ? Math.ceil((new Date(d) - new Date(today())) / 864e5) : null;

function calcExpiry(o) { // 開封日+PAO(月)。手入力の期限があればそれを優先
  if (o.expires_on) return o.expires_on;
  if (o.opened_on && o.pao_months) { const d = new Date(o.opened_on); d.setMonth(d.getMonth() + +o.pao_months); return d.toISOString().slice(0,10); }
  return null;
}
function expBadge(it) {
  if (it.status === "finished" || it.status === "wish") return "";
  const n = daysLeft(calcExpiry(it)); if (n === null) return "";
  if (n < 0) return `<span class="badge danger">期限切れ ${-n}日</span>`;
  if (n <= 30) return `<span class="badge warn">あと${n}日</span>`;
  return `<span class="badge">あと${n}日</span>`;
}

async function boot() {
  try {
    const c = await (await fetch("/api/config")).json(); aiOn = c.ai;
    if (!c.url) throw 0; sb = supabase.createClient(c.url, c.anon);
  } catch (e) { $("#main").innerHTML = '<div class="empty">Supabaseの接続設定が見つかりません。<br>VercelのEnvironment Variablesを確認してください</div>'; return; }
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  sb.auth.onAuthStateChange((_, s) => { user = s?.user || null; render(); if (user) load(); });
  render(); if (user) load();
}
async function load() {
  const { data, error } = await sb.from("cosmetics").select("*").order("created_at", { ascending: false });
  if (error) return alert("読み込みエラー: " + error.message);
  items = data; render();
}

function render() {
  const main = $("#main");
  $("#who").textContent = user ? user.email : "";
  if (!user) { $("#nav").style.display = $("#fab").style.display = "none"; return authView(main); }
  $("#nav").style.display = "flex"; $("#fab").style.display = (tab === "list" || tab === "rebuy") ? "block" : "none";
  $("#fab").onclick = () => openForm(null, tab === "rebuy" ? "wish" : null);
  $("#nav").innerHTML = [["list","📋","一覧"],["exp","⏰","期限"],["rebuy","🛒","ほしい物"],["ai","✨","AI提案"],["set","⚙️","設定"]]
    .map(([k,i,l]) => `<button class="${tab===k?"on":""}" onclick="tab='${k}';render()"><span>${i}</span>${l}</button>`).join("");
  ({ list: listView, exp: expView, rebuy: rebuyView, ai: aiView, set: setView })[tab](main);
}

function authView(m) {
  m.innerHTML = `<div class="card" style="display:block"><h3>ログイン / 新規登録</h3>
  <label>メールアドレス</label><input id="em" type="email"><label>パスワード（6文字以上）</label><input id="pw" type="password">
  <div class="row"><button onclick="auth('in')">ログイン</button><button class="sub" onclick="auth('up')">新規登録</button></div></div>`;
}
async function auth(mode) {
  const email = $("#em").value, password = $("#pw").value;
  const { error } = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
  if (error) alert(error.message); else if (mode === "up") alert("登録しました。確認メールが届いた場合はリンクを開いてからログインしてください。");
}

function card(it) {
  const img = it.photo ? `<img src="${it.photo}">` : `<div class="ph">💄</div>`;
  return `<div class="card" onclick="openForm('${it.id}')">${img}<div class="info">
  <div class="t">${esc(it.name)}</div><div class="s">${esc(it.brand||"")} ${esc(it.color||"")}</div>
  <div style="margin-top:4px"><span class="badge">${ST[it.status]}</span>${it.category?`<span class="badge">${esc(it.category)}</span>`:""}${expBadge(it)}${it.rebuy?`<span class="badge warn">買い足し</span>`:""}${it.status==="wish"&&it.price?`<span class="badge">${it.price.toLocaleString()}円</span>`:""}</div>
  ${it.status==="using"?`<div class="bar"><i style="width:${it.remaining}%"></i></div>`:""}</div></div>`;
}
function listView(m) {
  const grp = c => MAKE.includes(c) ? "メイク" : c ? "スキンケア" : "";
  const gi = i => i.category === "その他" || !i.category ? "" : grp(i.category);
  const cats = ["全て", ...(group==="メイク" ? MAKE : group==="スキンケア" ? [...SKIN,"スキンケア"] : CATS), "未開封","使用中","使い切り"];
  const list = items.filter(i => i.status!=="wish" && (group==="全て" || gi(i)===group) && (filter==="全て" || i.category===filter || ST[i.status]===filter));
  m.innerHTML = `<div class="chips">${["全て","メイク","スキンケア"].map(g=>`<button class="${group===g?"":"sub"}" onclick="group='${g}';filter='全て';render()">${g==="全て"?"すべて":g}</button>`).join("")}</div>
  <div class="chips">${cats.map(c=>`<button class="${filter===c?"":"sub"}" onclick="filter='${c}';render()">${c}</button>`).join("")}</div>`
    + (list.length ? list.map(card).join("") : `<div class="empty">まだ登録がありません<br>右下の ＋ から追加しましょう</div>`)
    + `<div class="s" style="text-align:center;color:var(--sub);font-size:12px">合計 ${items.filter(i=>i.status!=="finished"&&i.status!=="wish").length} 点 / 手持ち総額 ${items.filter(i=>i.status!=="finished"&&i.status!=="wish").reduce((a,i)=>a+(i.price||0),0).toLocaleString()}円</div>`;
}
function expView(m) {
  const l = items.filter(i => i.status!=="finished" && i.status!=="wish" && calcExpiry(i)).sort((a,b)=>calcExpiry(a).localeCompare(calcExpiry(b)));
  m.innerHTML = `<h3>使用期限が近い順</h3>` + (l.length ? l.map(card).join("") : `<div class="empty">期限の登録されたコスメがありません</div>`);
}
function rebuyView(m) {
  const re = items.filter(i => i.status!=="wish" && (i.rebuy || i.status==="finished"));
  const wi = items.filter(i => i.status==="wish");
  const tot = wi.reduce((a,i)=>a+(i.price||0),0);
  m.innerHTML = `<h3>🛒 買い足し</h3>` + (re.length ? re.map(card).join("") : `<div class="empty" style="padding:16px 0">使い切り or 「買い足し」にチェックしたものがここに出ます</div>`)
    + `<h3>🎁 ほしい物</h3>` + (wi.length ? wi.map(card).join("") + `<div class="s" style="text-align:center;color:var(--sub);font-size:12px">${wi.length} 点 / 合計 ${tot.toLocaleString()}円</div>` : `<div class="empty" style="padding:16px 0">右下の ＋ から、ほしい物を追加できます</div>`);
}
function setView(m) {
  m.innerHTML = `<div class="card" style="display:block"><h3>アカウント</h3><div class="s" style="margin-bottom:10px">${esc(user.email)}</div>
  <button class="sub" onclick="sb.auth.signOut()">ログアウト</button></div>`;
}
function aiView(m) {
  m.innerHTML = `<div class="card" style="display:block"><h3>今日のメイク提案</h3>
  <label>シーン・気分</label><input id="scene" placeholder="例：仕事、ナチュラル、デート、ピンク系">
  <button onclick="suggest()">手持ちのコスメから提案</button></div>${aiText?`<div class="ai">${esc(aiText)}</div>`:""}`;
}
async function suggest() {
  if (!aiOn) return alert("AI機能が未設定です（VercelにANTHROPIC_API_KEYを入れてください）");
  const have = items.filter(i => i.status!=="finished" && i.status!=="wish" && !(daysLeft(calcExpiry(i)) < 0))
    .map(i => `- ${i.category||""} / ${i.brand||""} ${i.name} ${i.color||""}`).join("\n");
  if (!have) return alert("先にコスメを登録してください");
  aiText = "考え中…"; render();
  try {
    const { data: ss } = await sb.auth.getSession();
    const r = await fetch("/api/ai", { method:"POST", headers:{ "content-type":"application/json", Authorization:"Bearer " + ss.session.access_token },
      body: JSON.stringify({ prompt:`以下は私の手持ちコスメ（期限切れ除く）です。\n${have}\n\nシーン・気分: ${$("#scene")?.value||"おまかせ"}\n手持ちだけで、ベースからリップまでのメイクを手順つきで提案してください。使うアイテム名を明記し、使用期限が近いものを優先してください。` }) });
    const j = await r.json(); aiText = j.text || ("エラー: " + (j.error||"") + " " + (j.detail||""));
  } catch (e) { aiText = "通信エラー: " + e.message; }
  render();
}

function resize(file) { return new Promise(res => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => {
  const s = 480 / Math.max(im.width, im.height, 480), c = document.createElement("canvas");
  c.width = im.width * s; c.height = im.height * s; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", .7)); }; im.src = r.result; }; r.readAsDataURL(file); }); }

let photoData = null;
function openForm(id, preset) {
  const it = items.find(i => i.id === id) || { status:preset||"stock", remaining:100 }; photoData = it.photo || null;
  $("#modal").innerHTML = `<div class="modal" onclick="if(event.target===this)closeForm()"><div class="sheet">
  <h3 style="margin-top:0">${id?"編集":it.status==="wish"?"ほしい物を追加":"新規登録"}</h3>
  <label>写真</label><input type="file" accept="image/*" onchange="pickPhoto(this)">
  <img id="pv" src="${it.photo||""}" style="width:90px;border-radius:14px;${it.photo?"":"display:none"}">
  <label>商品名 *</label><input id="f_name" value="${esc(it.name)}">
  <div class="row"><div><label>ブランド</label><input id="f_brand" value="${esc(it.brand)}"></div><div><label>色番号・色名</label><input id="f_color" value="${esc(it.color)}"></div></div>
  <div class="row"><div><label>カテゴリ</label><select id="f_cat" onchange="autoPao()"><option value="">-</option><optgroup label="メイク">${MAKE.map(c=>`<option ${it.category===c?"selected":""}>${c}</option>`).join("")}</optgroup><optgroup label="スキンケア">${SKIN.map(c=>`<option ${it.category===c?"selected":""}>${c}</option>`).join("")}</optgroup><optgroup label="その他"><option ${it.category==="スキンケア"?"selected":""}>スキンケア</option><option ${it.category==="その他"?"selected":""}>その他</option></optgroup></select></div>
  <div><label>状態</label><select id="f_st">${Object.entries(ST).map(([k,v])=>`<option value="${k}" ${it.status===k?"selected":""}>${v}</option>`).join("")}</select></div></div>
  <div class="row"><div><label>価格(円)</label><input id="f_price" type="number" value="${it.price??""}"></div><div><label>購入日</label><input id="f_pur" type="date" value="${it.purchased_on||""}"></div></div>
  <div class="row"><div><label>開封日</label><input id="f_open" type="date" value="${it.opened_on||""}"></div><div><label>開封後の期限(月)</label><input id="f_pao" type="number" placeholder="例:12" value="${it.pao_months??""}"></div></div>
  <label>使用期限（直接指定。空なら開封日+月数で自動計算）</label><input id="f_exp" type="date" value="${it.expires_on||""}">
  <label>残量 <span id="rv">${it.remaining}</span>%</label><input id="f_rem" type="range" min="0" max="100" step="10" value="${it.remaining}" oninput="$('#rv').textContent=this.value">
  <label style="display:flex;align-items:center"><input id="f_rebuy" type="checkbox" ${it.rebuy?"checked":""}>買い足しリストに入れる</label>
  <label style="display:block;margin-top:8px">メモ</label><textarea id="f_memo" rows="2">${esc(it.memo)}</textarea>
  <div class="row"><button onclick="save('${id||""}')">保存</button><button class="sub" onclick="closeForm()">閉じる</button></div>
  ${id&&it.status==="wish"?`<button style="width:100%;margin-top:10px" onclick="buyIt('${id}')">購入した（手持ちに移す）</button>`:""}
  ${id?`<button class="danger" style="width:100%;margin-top:10px" onclick="del('${id}')">削除</button>`:""}
  </div></div>`;
}
function autoPao() { const p = $("#f_pao"); if (!p.value && PAO[$("#f_cat").value]) p.placeholder = "目安:" + PAO[$("#f_cat").value]; }
const closeForm = () => $("#modal").innerHTML = "";
async function pickPhoto(inp) { if (!inp.files[0]) return; photoData = await resize(inp.files[0]); $("#pv").src = photoData; $("#pv").style.display = "block"; }
async function save(id) {
  const v = k => $("#f_" + k).value || null, name = v("name"); if (!name) return alert("商品名を入力してください");
  const st = v("st"), row = { name, brand:v("brand"), color:v("color"), category:v("cat"), status:st, photo:photoData,
    price:v("price")?+v("price"):null, purchased_on:v("pur"), opened_on:v("open")||(st==="using"?today():null),
    pao_months:v("pao")?+v("pao"):null, expires_on:v("exp"), remaining:st==="finished"?0:+$("#f_rem").value, rebuy:$("#f_rebuy").checked, memo:v("memo") };
  const { error } = id ? await sb.from("cosmetics").update(row).eq("id", id) : await sb.from("cosmetics").insert(row);
  if (error) return alert("保存エラー: " + error.message);
  closeForm(); load();
}
async function buyIt(id) {
  const { error } = await sb.from("cosmetics").update({ status:"stock", purchased_on:today() }).eq("id", id);
  if (error) return alert("エラー: " + error.message);
  closeForm(); tab = "list"; load();
}
async function del(id) { if (!confirm("削除しますか？")) return; await sb.from("cosmetics").delete().eq("id", id); closeForm(); load(); }

boot();
