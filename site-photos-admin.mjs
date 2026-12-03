import {BUCKET,OWNER_EMAIL,PROJECTS,slug,signedURL,MAX_PHOTOS,LINK_SECONDS} from './site-photo-common.mjs';
const by = id=>document.getElementById(id);
let api, bucket, user, generation=0, busy=false;
const selected=new Map();
const names=new Map(Object.entries(PROJECTS)), $site=by('site'), $photos=by('photos');
function say(s,error=false){const el=by('status');el.textContent=s;el.classList.toggle('error',error);}
function fail(e){say(e?.message || 'Something went wrong. Please try again.',true);}
function verify(u){return u?.id && u.email?.toLowerCase()===OWNER_EMAIL && !u.is_anonymous;}
function check(value){if(value.error)throw value.error;return value.data;}
function activeSite(){const key=$site.value;if(!names.has(key))throw Error('Choose a site first.');return key;}
function sitePath(key=activeSite()){return user.id+'/sites/'+key;}
function gate(u){user=verify(u)?u:null;by('login').hidden=!!user;by('manager').hidden=!user;}
function showCount(){by('selectionCount').textContent=selected.size+' photo(s) selected across '+new Set(selected.values()).size+' site(s).';}
function clearLink(){by('shareResult').hidden=true;by('shareLink').value='';by('preview').removeAttribute('href');}
function options(wanted=$site.value){$site.replaceChildren();for(const [key,title] of names){$site.add(new Option(title,key));}if(names.has(wanted))$site.value=wanted;}
function run(fn){if(busy)return;busy=true;const controls=[...document.querySelectorAll('button,select,input[type=file]')],previous=controls.map(x=>x.disabled);controls.forEach(x=>x.disabled=true);Promise.resolve().then(fn).catch(fail).finally(()=>{controls.forEach((x,i)=>x.disabled=previous[i]);busy=false;});}
async function list(path, args={}){return check(await bucket.list(path,{limit:100,...args}));}
async function refreshSites(){const folders=await list(user.id+'/sites');for(const f of folders){if(/^[a-z0-9-]{1,60}$/.test(f.name)&&!names.has(f.name)) names.set(f.name,f.name.replaceAll('-',' '));}options();}
async function loadPhotos(){
  const serial=++generation, key=activeSite(), directory=sitePath(key);
  $photos.replaceChildren();clearLink();say('Loading photos…');
  const rows=await list(directory,{sortBy:{column:'created_at',order:'desc'}});
  const files=rows.filter(f=>/^[0-9a-f-]{36}\.jpg$/i.test(f.name));
  const items=files.length ? check(await bucket.createSignedUrls(files.map(f=>directory+'/'+f.name),600)) : [];
  if(serial!==generation||key!==$site.value)return;
  for(const item of items){
    if(item.error||!item.signedUrl)continue;
    const figure=document.createElement('figure');figure.className='photo';
    const img=new Image();img.src=signedURL(item.signedUrl,'image');img.loading='lazy';img.alt='Site progress photo';
    const label=document.createElement('label'), cb=document.createElement('input');cb.type='checkbox';cb.value=item.path;cb.checked=selected.has(item.path);
    cb.onchange=()=>{if(cb.checked&&selected.size>=MAX_PHOTOS){cb.checked=false;say('Select no more than '+MAX_PHOTOS+' photos.',true);return;}
      if(cb.checked)selected.set(item.path,key);else selected.delete(item.path);showCount();clearLink();};
    label.append(cb,document.createTextNode('Include in gallery'));figure.append(img,label);$photos.append(figure);
  }
  say(items.length?'Select the photos to share.':'No photos for this site yet. Upload your first set above.');
}
async function compress(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)throw Error('Choose a JPG, PNG or WebP photo under 25 MB.');
  const image=await createImageBitmap(file);try{
    const scale=Math.min(1,1800/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
    if(!result||result.size>4*1024*1024)throw Error('This photo could not be resized. Try a smaller photo.');
    return result;
  }finally{image.close();}
}
async function start(){
  if(location.protocol==='file:'){say('Open this page through the website or a local HTTP server. It will not connect from a file preview.',true);return;}
  ({supabase:api}=await import('./supabase-config.js'));
  bucket=api.storage.from(BUCKET);
  const {data}=await api.auth.getSession();
  const current=data?.session ? (await api.auth.getUser()).data?.user : null;
  gate(current);
  if(user){await refreshSites();await loadPhotos();}else say('Sign in with the owner account.');
  api.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(event==='TOKEN_REFRESHED'&&!verify(session?.user))){gate(null);++generation;selected.clear();showCount();$photos.replaceChildren();clearLink();}});
}
by('login').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const password=by('password').value;by('password').value='';const data=check(await api.auth.signInWithPassword({email:OWNER_EMAIL,password}));gate(data.user);if(!user)throw Error('This account is not authorized.');await refreshSites();await loadPhotos();});});
by('logout').onclick=()=>run(async()=>{check(await api.auth.signOut());say('Signed out. Existing client links keep their original expiry.');});
$site.onchange=()=>run(loadPhotos);
by('add').onsubmit=e=>{e.preventDefault();run(async()=>{const title=by('newSite').value.trim(),key=slug(title);if(!key)throw Error('Enter a site name using letters or numbers.');if(!names.has(key))names.set(key,title);options(key);by('newSite').value='';await loadPhotos();});};
by('upload').onsubmit=e=>{e.preventDefault();run(async()=>{const list=[...by('files').files];if(!list.length||list.length>10)throw Error('Select 1 to 10 photos per upload.');const directory=sitePath();const images=[];for(const file of list)images.push(await compress(file));
  let uploaded=0;try{for(const image of images){say('Uploading '+(uploaded+1)+' of '+list.length+'…');check(await bucket.upload(directory+'/'+crypto.randomUUID()+'.jpg',image,{contentType:'image/jpeg',upsert:false,cacheControl:'60'}));uploaded++;}}
  catch(e){if(uploaded)throw Error(uploaded+' photo(s) saved; the remaining upload failed. Switch sites and back to refresh the list.');throw e;}
  by('files').value='';await loadPhotos();say(uploaded+' private photo(s) uploaded. Select the ones to share.');});};
by('share').onclick=()=>run(async()=>{const entries=[...selected], paths=entries.map(([path])=>path);
  if(paths.length<1||paths.length>MAX_PHOTOS||entries.some(([x,key])=>!names.has(key)||!x.startsWith(sitePath(key)+'/')||!/^[0-9a-f-]{36}\.jpg$/i.test(x.split('/').at(-1))))throw Error('Select between 1 and '+MAX_PHOTOS+' photos to share.');
  const expires=Date.now()+LINK_SECONDS*1000;
  const result=check(await bucket.createSignedUrls(paths,LINK_SECONDS));
  if(result.length!==paths.length || result.some(p=>p.error||!p.signedUrl))throw Error('Could not sign all selected photos. No link was created.');
  const signedByPath=new Map(result.map(p=>[p.path,signedURL(p.signedUrl,'image')])), groups=new Map();
  for(const [path,key] of entries){if(!signedByPath.has(path))throw Error('A selected photo could not be signed.');if(!groups.has(key))groups.set(key,{title:names.get(key),photos:[]});groups.get(key).photos.push(signedByPath.get(path));}
  const manifest=user.id+'/shares/'+crypto.randomUUID()+'.json';
  check(await bucket.upload(manifest,new Blob([JSON.stringify({v:2,expires,groups:[...groups.values()]})],{type:'application/json'}),{contentType:'application/json',upsert:false,cacheControl:'0'}));
  const signed=check(await bucket.createSignedUrl(manifest,LINK_SECONDS)).signedUrl, url=new URL('client-site-gallery.html',location.href);
  url.hash=new URLSearchParams({gallery:signedURL(signed,'manifest')}).toString();
  by('shareLink').value=url.href;by('preview').href=url.href;by('shareResult').hidden=false;say('Link ready. It expires in one week.');
});
by('clearSelection').onclick=()=>{selected.clear();showCount();clearLink();$photos.querySelectorAll('input:checked').forEach(x=>x.checked=false);};
by('copy').onclick=async()=>{try{await navigator.clipboard.writeText(by('shareLink').value);say('Link copied.');}catch{by('shareLink').focus();by('shareLink').select();say('Press Ctrl+C or tap and hold to copy the selected link.');}};
start().catch(fail);
