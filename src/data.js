import { resolvePhoto, nativePhoto } from "./photos.js";
import { TABLE, toRow, fromRow, publicConfigValid, warsawDate, validateDailyPicks } from "./core.js";
import { normalizeDailyPicks, validatePicksExpiry } from './daily-picks.js';
import { normalizeQuickFields } from './admin-catalog-core.js';
import { validateAnalyticsDates } from './analytics-core.js';
let client;
export let currentUserId = null;
export const ready = publicConfigValid(window.HUGO_CONFIG || {});
export const authCallback =
  /(?:[?#&]type=(?:invite|recovery)(?:&|$)|[?&]code=[^&]+)/.test(location.href);
export async function connect() {
  if (!ready) throw Error("configuration");
  if (!client) {
    const { createClient } =
      await import("https://esm.sh/@supabase/supabase-js@2.57.4");
    client = createClient(
      window.HUGO_CONFIG.supabaseUrl,
      window.HUGO_CONFIG.supabaseKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: "hmg-catalog-auth",
        },
      },
    );
  }
  return client;
}
// Share a single request during public initialization. Admin reads stay uncached.
let pendingStore;
export function publicStore() {
  pendingStore ??= fetch('/api/catalog?view=store', {signal:AbortSignal.timeout(10000)})
    .then(async response=>{
      if (!response.ok) throw Error('store unavailable');
      const data=await response.json();
      if (!data.settings || !Array.isArray(data.reviews)) throw Error('invalid store');
      return {...data,picks:normalizeDailyPicks(data.picks)};
    }).finally(()=>{pendingStore=undefined;});
  return pendingStore;
}
export let snapshotDate='';
export async function listPublicProducts() {
  const response = await fetch('/api/catalog', {cache:'no-store', credentials:'same-origin'});
  if (!response.ok) throw Error('catalog unavailable');
  const rows = await response.json();
  if (!Array.isArray(rows)) throw Error('invalid catalog response');
  snapshotDate=response.headers.get('X-HMG-Snapshot')||'';
  return rows.map(fromRow);
}
export async function listProducts() {
  const c = await connect();
  const products = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await c
      .from(TABLE)
      .select("*")
      .order("id", { ascending: false })
      .range(start, start + 499);
    if (error) throw error;
    products.push(...data.map(fromRow));
    if (data.length < 500) break;
  }
  return products;
}
export async function listDailyPicks() {
  const c = await connect();
  const date = warsawDate();
  const { data, error } = await c.from("hmg_catalog_daily_picks")
    .select("for_date,product_ids,expires_at").lte("for_date", date)
    .order("for_date", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return normalizeDailyPicks(data);
}
export async function saveDailyPicks(ids, endsAt) {
  if (!(await isAdmin())) throw Error("notAdmin");
  validateDailyPicks(ids);
  const expiresAt = validatePicksExpiry(endsAt);
  const c = await connect();
  const { data, error } = await c.from("hmg_catalog_daily_picks")
    .upsert({ for_date: warsawDate(), product_ids: ids, expires_at: expiresAt }, { onConflict: "for_date" })
    .select("for_date,product_ids,expires_at").single();
  if (error) throw error;
  return data;
}
export async function isAdmin() {
  const c = await connect();
  const {
    data: { session },
  } = await c.auth.getSession();
  currentUserId = session?.user?.id || null;
  if (!session) return false;
  const { data, error } = await c.rpc("hmg_catalog_is_admin");
  if (error) throw error;
  return data === true;
}
export async function isOwner() {
  const c = await connect();
  const { data, error } = await c.rpc("hmg_catalog_is_owner");
  if (error) throw error;
  return data === true;
}
export async function listAudit() {
  if (!(await isOwner())) throw Error("notOwner");
  const c = await connect();
  const { data, error } = await c.from("hmg_catalog_audit")
    .select("id,created_at,actor_email,entity,entity_id,action,before_data,after_data")
    .order("id", { ascending: false }).limit(200);
  if (error) throw error;
  return data || [];
}
export async function signIn(email, password) {
  const c = await connect();
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!(await isAdmin())) {
    await c.auth.signOut();
    throw Error("notAdmin");
  }
}
export async function signOut() {
  const c = await connect();
  const { error } = await c.auth.signOut({ scope: "local" });
  if (error) throw error;
}
export async function updatePassword(password) {
  const c = await connect();
  const { error } = await c.auth.updateUser({ password });
  if (error) throw error;
}
export function photoUrl(path, small = false) {
  return resolvePhoto(path, window.HUGO_CONFIG, small);
}
async function uploadPhoto(c, blob) {
  const {data, error} = await c.auth.getSession();
  if (error || !data.session?.access_token) throw Error("notAdmin");
  if (blob?.type !== "image/webp" || blob.size > 4194304) throw Error("imageError");
  const response = await fetch("/api/photo", {
    method:"POST", redirect:"error", body:blob,
    headers:{"Content-Type":"application/octet-stream", "X-Photo-Type":blob.type,
      Authorization:"Bearer " + data.session.access_token}
  });
  if ([401,403].includes(response.status)) throw Error("notAdmin");
  if (!response.ok) throw Error("imageError");
  const {path} = await response.json();
  if (!nativePhoto.test(path)) throw Error("imageError");
  return path;
}
export async function compressPhoto(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error("imageError");
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 60000000) throw Error("imageError");
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("imageError"))),
        "image/webp",
        0.84,
      ),
    );
  } finally {
    bitmap.close();
  }
}
export async function saveProduct(p, pictures) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const {
    data: { user },
    error: userError,
  } = await c.auth.getUser();
  if (userError || !user) throw Error("notAdmin");
  // Validate the editor fields before uploading photos, so a rejected form never uploads files.
  toRow({ ...p, images: pictures.map((image) => typeof image === "string" ? image : "pending-photo") });
  const paths = [];
  for (const image of pictures) {
    if (typeof image === "string") {
      paths.push(image);
      continue;
    }
    paths.push(await uploadPhoto(c, image.blob));
  }
  const values = toRow({ ...p, images: paths });
  let request = p.id
    ? c.from(TABLE).update(values).eq("id", p.id)
    : c.from(TABLE).insert(values);
  if (p.id && p.updated_at) request = request.eq("updated_at", p.updated_at);
  const { data, error } = await request.select().maybeSingle();
  if (error) throw error;
  if (!data) throw Error("editConflict");
  return fromRow(data);
}
export async function setStatus(id, status) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const { data, error } = await c
    .from(TABLE)
    .update({ status })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return fromRow(data);
}
export async function deleteProduct(id) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const { data, error } = await c
    .from(TABLE)
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
  return data;
}
export async function trackEvent(event) {
  if (!ready) return;
  const c = await connect();
  const { error } = await c.from("hmg_catalog_events").insert(event);
  if (error) throw error;
}
export async function listAnalytics(days = 7) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const range = typeof days === "object" ? validateAnalyticsDates(days) : null;
  const normalizedDays = [1, 7, 30].includes(Number(days)) ? Number(days) : 7;
  const { data: window, error } = await c.rpc(range ? "hmg_catalog_analytics_date_window" : "hmg_catalog_analytics_window",
    range ? {p_from:range.from,p_to:range.to} : {p_days:normalizedDays});
  if (error) throw error;
  return readAnalyticsSince(c, window.since, window.until);
}
async function readAnalyticsSince(client, since, until) {
  const rows = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await client
      .from("hmg_catalog_events")
      .select("created_at,visitor_id,session_id,event_type,product_id,path,referrer_host,traffic_source,device_type,destination,placement,campaign,order_items")
      .gte("created_at", since)
      .lt("created_at", until)
      .order("created_at", { ascending: false })
      .range(start, start + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}
export async function getAnalyticsReport(days = 7) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const range = typeof days === "object" ? validateAnalyticsDates(days) : null;
  const normalizedDays = [1, 7, 30].includes(Number(days)) ? Number(days) : 7;
  const { data, error } = await c.rpc(range ? "hmg_catalog_analytics_date_report" : "hmg_catalog_analytics_report",
    range ? {p_from:range.from,p_to:range.to} : {p_days:normalizedDays});
  if (error) throw error;
  return data;
}

export async function listReviews() {
  const c = await connect();
  const { data, error } = await c
    .from("hmg_catalog_reviews")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}
export async function saveReview(review, picture) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const {
    data: { user },
    error: userError,
  } = await c.auth.getUser();
  if (userError || !user) throw Error("notAdmin");
  let imagePath = typeof picture === "string" ? picture : "";
  const values = {
    customer_name: String(review.customer_name || "").trim(),
    purchased_model: String(review.purchased_model || "").trim(),
    text_uk: String(review.text_uk || ""),
    text_pl: String(review.text_pl || ""),
    rating: Number(review.rating),
    image_path: imagePath,
    is_published: review.is_published === true,
  };
  if (
    !values.customer_name ||
    values.customer_name.length > 80 ||
    values.purchased_model.length > 140 ||
    values.text_uk.length > 1200 ||
    values.text_pl.length > 1200 ||
    !Number.isInteger(values.rating) ||
    values.rating < 1 ||
    values.rating > 5
  )
    throw Error("validation");
  if (picture && typeof picture !== "string") values.image_path = await uploadPhoto(c, picture.blob);
  const request = review.id
    ? c.from("hmg_catalog_reviews").update(values).eq("id", review.id)
    : c.from("hmg_catalog_reviews").insert(values);
  const { data, error } = await request.select().single();
  if (error) throw error;
  return data;
}
export async function deleteReview(id) {
  if (!(await isAdmin())) throw Error("notAdmin");
  const c = await connect();
  const { data, error } = await c
    .from("hmg_catalog_reviews")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
  return data;
}
// Photos aren't deleted automatically: archive/duplicates may share a file.
// The admin can explicitly clean unattached files via the storage dashboard.

export async function readSettings() {
 const c=await connect(); const {data,error}=await c.from('hmg_catalog_settings').select('*').eq('id',1).single();
 if(error) throw error; return data;
}
export async function saveSettings(value) {
 if(!(await isAdmin())) throw Error('notAdmin');
 const c=await connect(); const {data,error}=await c.from('hmg_catalog_settings').update({links:value.links,trust:value.trust,homepage:value.homepage,...(value.seo!==undefined?{seo:value.seo}:{})}).eq('id',1).eq('updated_at',value.updated_at).select().maybeSingle();
 if(error) throw error; if(!data) throw Error('editConflict'); return data;
}
export async function listVersions(productId) {
 if(!(await isAdmin())) throw Error('notAdmin');
 const c=await connect(); const {data,error}=await c.from('hmg_catalog_versions').select('id,product_id,saved_at,snapshot').eq('product_id',productId).order('id',{ascending:false}).limit(50);
 if(error) throw error; return data || [];
}
export async function restoreVersion(id,updatedAt) {
 if(!(await isAdmin())) throw Error('notAdmin');
 const c=await connect(); const {data,error}=await c.rpc('hmg_catalog_restore_version',{version_id:id,expected_updated_at:updatedAt});
 if(error) throw error; return fromRow(data);
}

export async function quickUpdateProducts(changes) {
 if (!(await isAdmin())) throw Error('notAdmin');
 if (!Array.isArray(changes) || !changes.length || changes.length>100) throw Error('validation');
 const ids=new Set();
 const plan=changes.map(change=>{
  if(!Number.isSafeInteger(change.id)||change.id<1||ids.has(change.id)||!change.expected_updated_at||!Number.isFinite(Date.parse(change.expected_updated_at)))throw Error('validation');
  ids.add(change.id);
  return {id:change.id,expected_updated_at:change.expected_updated_at,fields:normalizeQuickFields(change.fields)};
 });
 const c=await connect();
 const {data,error}=await c.rpc('hmg_catalog_quick_update',{p_changes:plan});
 if(error)throw error;
 if(!Array.isArray(data)||data.length!==plan.length||new Set(data.map(row=>Number(row.id))).size!==ids.size||data.some(row=>!ids.has(Number(row.id))))throw Error('saveUnconfirmed');
 return data.map(fromRow);
}

export async function getTelegramReportSettings() {
 if (!(await isAdmin())) throw Error('notAdmin');
 const c=await connect(),{data,error}=await c.rpc('hmg_catalog_telegram_report_settings');
 if(error)throw error;return data;
}
export async function saveTelegramReportSettings({token='',chatId='',enabled=false}={}) {
 if (!(await isOwner())) throw Error('notOwner');
 const c=await connect(),{data,error}=await c.rpc('hmg_catalog_save_telegram_report_settings',{
  p_token:String(token).trim()||null,p_chat_id:String(chatId).trim()||null,p_enabled:!!enabled});
 if(error)throw error;return data;
}
async function telegramReportAction(action) {
 if (!(await isOwner())) throw Error('notOwner');
 const c=await connect(),{data,error}=await c.functions.invoke('hmg-daily-report',{body:{action}});
 if(error){
  let safe='reportUnavailable';
  try{const value=await error.context?.json?.();if(value?.error&&/^[a-z_]{1,80}$/.test(value.error))safe=value.error;}catch{}
  throw Error(safe);
 }
 if(data?.ok!==true)throw Error(data?.error&&/^[a-z_]{1,80}$/.test(data.error)?data.error:'reportUnavailable');
 return data;
}
export async function testTelegramReport() {return telegramReportAction('test');}
export async function sendTelegramReport() {return telegramReportAction('send');}

// Supabase RLS restricts both order details and costs to the shop owner.
export async function listSales(){
  const c=await connect(), rows=[];
  for(let offset=0;;offset+=500){
    const {data,error}=await c.from('hmg_catalog_sales').select('code,entry,revision').order('code').range(offset,offset+499);
    if(error)throw error;
    rows.push(...data);
    if(data.length<500)return rows;
  }
}
export async function saveSale(entry,revision=0){
  const c=await connect(),table=c.from('hmg_catalog_sales');
  const op=revision
    ? table.update({entry,revision:revision+1}).eq('code',entry.code).eq('revision',revision)
    : table.insert({code:entry.code,entry});
  const {data,error}=await op.select('revision').maybeSingle();
  if(error||!data)throw Error('saleConflict');
  return data.revision;
}
