export const BUCKET = 'sketch-private-site-photos';
export const STORAGE_ORIGIN = 'https://swaqwlilafdebynpnihq.supabase.co';
export const OWNER_EMAIL = 'sketchconstruction.in@gmail.com';
export const MAX_PHOTOS = 20;
export const LINK_SECONDS = 7*24*60*60;
export const PROJECTS = {
  'sector-12-vardaan':'Sector 12 – Vardaan',
  'sector-30-aarambh':'Sector 30 – Aarambh',
  'sector-12-duplex-villa':'Sector 12 – Duplex Villa (Naya Raipur)'
};
export function slug(s) {
  return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,'');
}
export function signedURL(value, kind) {
  if (!['image','manifest'].includes(kind) || typeof value !== 'string' || value.length > 1800) throw Error('Invalid gallery address.');
  const u = new URL(value);
  const path = '/storage/v1/object/sign/'+BUCKET+'/';
  if (u.origin!==STORAGE_ORIGIN || u.username || u.password || u.hash || !u.pathname.startsWith(path)
      || !u.searchParams.get('token') || [...u.searchParams.keys()].some(k=>k!=='token')) throw Error('Invalid gallery address.');
  const tail=u.pathname.slice(path.length);
  const owner='[0-9a-f-]{36}', id='[0-9a-f-]{36}';
  const rule=kind==='manifest' ? new RegExp('^'+owner+'/shares/'+id+'\\.json$','i')
    : new RegExp('^'+owner+'/sites/[a-z0-9-]{1,60}/'+id+'\\.jpg$','i');
  if (!rule.test(tail)) throw Error('Invalid gallery file.');
  return u.href;
}
export function readGallery(value, now = Date.now()) {
  if (!value || value.v!==2 || !Number.isFinite(value.expires) || value.expires<=now ||
      !Array.isArray(value.groups) || value.groups.length<1 || value.groups.length>MAX_PHOTOS) throw Error('This gallery is invalid or has expired.');
  let count=0;
  const groups=value.groups.map(group=>{
    if(!group || typeof group.title!=='string' || !group.title.trim() || group.title.length>100 ||
        !Array.isArray(group.photos) || !group.photos.length || (count+=group.photos.length)>MAX_PHOTOS) throw Error('Invalid set of photos.');
    return {title:group.title,photos:group.photos.map(photo=>signedURL(photo,'image'))};
  });
  return {expires:value.expires,groups};
}
