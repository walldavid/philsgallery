(function () {
'use strict';
const $=id=>document.getElementById(id);
const labels={available:'Available',reserved:'Reserved',sold:'Sold',private:'Private collection'};
let artworks=[],visible=[],current=null,returnFocus=null,touch=null;
const viewer=$('viewer');
const yearEl=$('year');
if(yearEl)yearEl.textContent=new Date().getFullYear();
const nav=document.querySelector('.site-nav');
if(nav){
  const onScroll=()=>nav.classList.toggle('scrolled',window.scrollY>window.innerHeight*0.6);
  window.addEventListener('scroll',onScroll,{passive:true});
  onScroll();
}
function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
function safeImage(path){return typeof path==='string'&&/^images\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|avif)$/i.test(path)?'../'+path:''}
function availabilityLabel(a){return labels[a.availability]||'Availability on enquiry'}
function price(a){return typeof a.price==='number'&&Number.isFinite(a.price)&&a.price>=0?new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(a.price):''}
function artworkLink(a){const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('painting',a.id);return url.href}
function enquiry(a){if(viewer.open)viewer.close();const topic=$('c-topic');topic.value='Buying a painting';$('c-message').value='Hello Phil, I would like to enquire about “'+a.title+'”.';$('contact').scrollIntoView();$('c-name').focus({preventScroll:true})}
function el(tag, className, text) { return node(tag, text, className); }
  // ---------- Masonry: each card spans enough 4px rows to fit its height ----------
  const ROW = 4;
  function sizeCard(card) {
    if (!card.parentElement?.classList.contains('masonry-ready')) return;
    const h = card.firstElementChild.getBoundingClientRect().height;
    if (!Number.isFinite(h) || h <= 0) return;
    const gap = parseFloat(getComputedStyle(card).marginBottom) || 0;
    card.style.gridRowEnd = `span ${Math.ceil((h + gap) / ROW)}`;
  }
  const ro = 'ResizeObserver' in window
    ? new ResizeObserver((entries) => entries.forEach((e) => sizeCard(e.target.parentElement)))
    : null;

  // ---------- Card ----------
  function buildCard(art) {
    const li = el('li', 'card');
    const title = art.title || 'Untitled';

    // A focusable div (not <button>) so the back's headings/lists stay readable by screen readers.
    const button = el('div', 'card-button');
    button.tabIndex = 0;
    button.setAttribute('aria-expanded', 'false');
    button.title = 'Show details';
    button.setAttribute('aria-label', 'Show details for ' + title);

    const inner = el('div', 'card-inner');

    // Front
    const front = el('div', 'card-face card-front');
    const img = el('img');
    img.src = safeImage(art.thumbnail) || safeImage(art.src);
    img.alt = art.alt || title;
    if (safeImage(art.thumbnail) && safeImage(art.mediumImage)) {
      img.srcset = safeImage(art.thumbnail) + ' 480w, ' + safeImage(art.mediumImage) + ' 960w';
      img.sizes = '(max-width: 720px) 90vw, 33vw';
    }
    if (art.width && art.height) { img.width = art.width; img.height = art.height; }
    img.loading = 'lazy';
    img.decoding = 'async';
    const caption = el('div', 'card-caption');
    caption.append(el('span', 'title', title));
    const meta = art.year || art.medium;
    if (meta) caption.append(el('span', 'meta', meta));
    front.append(img, caption);

    // Back
    const back = el('div', 'card-face card-back');
    back.setAttribute('aria-hidden', 'true');
    back.inert = true;
    back.append(el('h3', null, title));
    const dl = el('dl');
    [['Year', art.year], ['Medium', art.medium], ['Size', art.dimensions]].forEach(([k, v]) => {
      if (v) dl.append(el('dt', null, k), el('dd', null, v));
    });
    if (dl.children.length) back.append(dl);
    if (art.availability || price(art)) back.append(el('p', 'availability', [art.availability ? availabilityLabel(art) : '', price(art)].filter(Boolean).join(' · ')));
    if (art.description) back.append(el('p', 'description', art.description));
    const actions = el('div', 'back-actions');
    const view = el('button', 'view-btn', 'View full size');
    view.type = 'button';
    view.addEventListener('click', (e) => { e.stopPropagation(); openArtwork(art); });
    const ask = el('button', 'view-btn', 'Enquire');
    ask.type = 'button';
    ask.addEventListener('click', (e) => { e.stopPropagation(); enquiry(art); });
    actions.append(view, ask, el('span', 'hint', 'Tap to turn back'));
    back.append(actions);

    inner.append(front, back);
    button.append(inner);
    li.append(button);

    function flip() {
      const flipped = li.classList.toggle('is-flipped');
      button.setAttribute('aria-expanded', String(flipped));
      button.title = flipped ? 'Hide details' : 'Show details';
      button.setAttribute('aria-label', button.title + ' for ' + title);
      back.setAttribute('aria-hidden', String(!flipped));
      back.inert = !flipped;
      front.setAttribute('aria-hidden', String(flipped));
    }
    button.addEventListener('click', flip);
    button.addEventListener('keydown', (e) => {
      if (e.target !== button) return; // let the inner "View full size" button handle its own keys
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    });

    return li;
  }


function render() {
  visible = artworks;
  const frag = document.createDocumentFragment();
  for (const art of visible) frag.append(buildCard(art));
  const gallery = $('gallery');
  gallery.replaceChildren(frag);
  try {
  gallery.classList.add('masonry-ready');
  for (const card of gallery.children) {
    sizeCard(card);
    if (ro) ro.observe(card.firstElementChild);
    card.querySelector('img').addEventListener('load', () => sizeCard(card));
  }
  } catch (error) {
    console.warn('Masonry layout unavailable; using regular grid', error);
    gallery.classList.remove('masonry-ready');
    for (const card of gallery.children) card.style.gridRowEnd = '';
  }
  $('status').textContent = visible.length ? '' : 'New paintings coming soon.';
}
if (!ro) window.addEventListener('resize', () => Array.from($('gallery').children).forEach(sizeCard));

function openArtwork(a){if(!a)return;current=a;if(!viewer.open){returnFocus=document.activeElement;viewer.showModal()}$('viewer-image').src=safeImage(a.src);$('viewer-image').alt=a.alt||a.title;$('viewer-title').textContent=a.title;$('viewer-meta').textContent=[a.medium,a.dimensions,a.year].filter(Boolean).join(' · ');$('viewer-availability').textContent=[availabilityLabel(a),price(a)].filter(Boolean).join(' · ');$('viewer-description').textContent=a.description||'';$('share-status').textContent='';$('image-stage').classList.remove('zoomed');$('zoom').textContent='Zoom in';const list=visible.includes(a)?visible:artworks;const i=list.indexOf(a);$('counter').textContent=(i+1)+' of '+list.length;$('previous').disabled=i===0;$('next').disabled=i===list.length-1}
function move(delta){const list=visible.includes(current)?visible:artworks;openArtwork(list[list.indexOf(current)+delta])}
$('previous').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('close').onclick=()=>viewer.close();viewer.addEventListener('close',()=>returnFocus?.focus());viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});viewer.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}});$('zoom').onclick=()=>{$('zoom').textContent=$('image-stage').classList.toggle('zoomed')?'Zoom out':'Zoom in'};$('image-stage').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0].clientX:null},{passive:true});$('image-stage').addEventListener('touchend',e=>{if(touch!==null&&!$('image-stage').classList.contains('zoomed')){const dx=e.changedTouches[0].clientX-touch;if(Math.abs(dx)>70)move(dx<0?1:-1)}touch=null},{passive:true});$('enquire').onclick=()=>enquiry(current);$('share').onclick=async()=>{try{await navigator.clipboard.writeText(artworkLink(current));$('share-status').textContent='Painting link copied.'}catch{$('share-status').textContent=artworkLink(current)}};$('recognition-view').onclick=()=>openArtwork(artworks.find(a=>a.id==='heading-home'));
const cfg=window.SITE_CONFIG||{};if(!cfg.contactEndpoint&&!cfg.contactEmail){$('contact-note').textContent='Enquiries are not enabled in this preview yet. You can try preparing an enquiry, but messages cannot be sent.';$('c-send').disabled=true}
async function load(){try{const res=await fetch('../gallery.json',{cache:'no-cache'});if(!res.ok)throw Error('Gallery HTTP '+res.status);const base=await res.json();let meta={};try{const metaRes=await fetch('metadata.json',{cache:'no-cache'});if(metaRes.ok){const parsed=await metaRes.json();if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))meta=parsed}}catch(error){console.warn('Optional gallery metadata unavailable',error)}if(!Array.isArray(base))throw Error('Invalid gallery');artworks=base.filter(a=>a.id&&a.title&&safeImage(a.src)).reverse().map(a=>{const m=Object.prototype.hasOwnProperty.call(meta,a.id)&&meta[a.id]&&typeof meta[a.id]==='object'?meta[a.id]:{};return {...a,availability:m.availability,price:m.price,category:m.category,alt:m.alt,featured:m.featured,order:m.order,thumbnail:m.thumbnail,mediumImage:m.mediumImage}}).sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured))||(a.order??9999)-(b.order??9999));render();const id=new URLSearchParams(location.search).get('painting');if(id)openArtwork(artworks.find(a=>a.id===id))}catch(e){console.error(e);$('status').textContent='The paintings could not be loaded. Please refresh to try again.'}}load();
})();
