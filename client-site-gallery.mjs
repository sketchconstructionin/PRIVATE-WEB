import {signedURL,readGallery} from './site-photo-common.mjs';
const by=id=>document.getElementById(id);
async function main(){
  const manifest=signedURL(new URLSearchParams(location.hash.slice(1)).get('gallery'),'manifest');
  const res=await fetch(manifest,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('Unavailable');
  const raw=await res.text();
  if(raw.length>40000)throw Error('Unavailable');
  const data=readGallery(JSON.parse(raw));
  by('title').textContent=data.groups.length===1 ? data.groups[0].title : 'Project progress photos';
  by('status').textContent='Site progress photos selected by Sketch Construction. Link valid until '+new Date(data.expires).toLocaleString()+'.';
  data.groups.forEach(group=>{
    const section=document.createElement('section'), heading=document.createElement('h2'), grid=document.createElement('div');
    section.className='panel';heading.textContent=group.title;grid.className='grid';section.append(heading,grid);
    by('photos').append(section);
    group.photos.forEach((src,index)=>{
    const figure=document.createElement('figure');figure.className='photo';
    const link=document.createElement('a');link.href=src;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.title='Open full size';
    const image=new Image();image.alt='Site progress photo '+(index+1);image.loading='lazy';image.referrerPolicy='no-referrer';
    image.onerror=()=>{link.removeAttribute('href');figure.textContent='This photo is no longer available.';};
    image.src=src;link.append(image);figure.append(link);grid.append(figure);
    });
  });
}
main().catch(()=>{by('status').textContent='This gallery link is invalid or has expired. Please ask Sketch Construction for a new link.';by('status').classList.add('error');});
