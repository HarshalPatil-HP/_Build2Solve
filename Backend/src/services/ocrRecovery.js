const sharp = require('sharp');
const Tesseract = require('tesseract.js');
const { canonical } = require('./fieldCompare');
const { MRP_TAX_PHRASE } = require('./extraction.service');

const MAX_LINES_PER_SCAN = 32;
const MIN_LINE_CONFIDENCE = 55;

// Collect dark connected letters against their local background, ignoring large graphics.
async function findLines(buffer) {
  const { data, info: { width, height } } = await sharp(buffer).resize(1600,1600,{fit:'inside',withoutEnlargement:true}).greyscale().raw().toBuffer({resolveWithObject:true});
  const bg = await sharp(data,{raw:{width,height,channels:1}}).blur(6).greyscale().raw().toBuffer();
  const mask = data.map((v,i)=> bg[i]-v>36 ? 1 : 0);
  const letters = [];
  for (let i=0; i<mask.length; i++) {
    if (!mask[i]) continue;
    const stack=[i];
    mask[i]=0;
    let left=width, right=0, top=Math.floor(i/width), bottom=top;
    while(stack.length) {
      const p=stack.pop(), x=p%width;
      left=Math.min(left,x); right=Math.max(right,x);
      bottom=Math.max(bottom, Math.floor(p/width));
      for(const next of [p-1,p+1,p-width,p+width]) {
        if (Math.abs(next-p)===1 && Math.floor(next/width)!==Math.floor(p/width)) continue;
        if(mask[next]) {mask[next]=0;stack.push(next);}
      }
    }
    const h=bottom-top+1;
    if (h>=7 && h<=70 && right-left<h*2 && right>left) letters.push({left,right,top,bottom,h});
    if (letters.length>5000) return {lines:[],data};
  }
  const lines=[];
  for (const c of letters.sort((a,b)=>a.left-b.left)) {
    let line=lines.find(l=>Math.abs(l.bottom-c.bottom)<l.h*.32 && c.h>=l.h*.48 && c.h<=l.h*1.6 && c.left-l.right<l.h*3);
    if(!line) {lines.push({...c,count:1});continue;}
    line.right=Math.max(c.right,line.right); line.top=Math.min(line.top,c.top);
    line.count++;
  }
  const ranked = lines.filter(l=>l.count>=4 && l.right-l.left>l.h*3).sort((a,b)=>b.h-a.h).slice(0,24);
  return {lines:ranked.map(line=>({...line,width,height})),data};
}

function candidate(text) {
  const line = text.trim();
  const qty = line.match(/^net\s*(?:wt|we[i1l]ght|qty?|quantity|contents?)\.?\s*:?\s*(\d+(?:\.\d+)?\s*(?:kg|gms?|g|ml|l))$/i);
  if (qty) {
    // Never let a second-pass crop alone grant the small-package exemption.
    const amount = parseFloat(qty[1]) * (/(?:kg|(?<!m)l)$/i.test(qty[1]) ? 1000 : 1);
    if (amount > 10) return ['netQuantity', qty[1]];
  }
  const price = line.match(/^(M\.?R\.?P\.?\s*:?\s*(?:₹|Rs\.?)?\s*\d+(?:\.\d{2})?(?:\/-)?)\s*\(?incl(?:usive)?\.? of all taxes\)?$/i);
  if (price && canonical('mrp',price[1]) && canonical('mrp',price[1]) !== '0') return ['mrp',price[1]];
  const date = line.match(/^(?:MFG|MFD|PKD|packed on)\.?\s*:?\s*(\d{1,2}[/-]\d{4}|\d{1,2}[ .-]*[a-z]{3}[ .-]*(?:\d{2}|\d{4}))$/i);
  if (date && canonical('mfgDate',date[1])) return ['mfgDate',date[1]];
  const contact = line.match(/^(?:or\s+)?(?:call us at|consumer care|customer care|email us at)\s*:?\s*(1800(?:[ -]?\d){6}|[6-9](?:[ -]?\d){9}|[\w.+-]+@[\w.-]+\.[a-z]{2,})$/i);
  if (contact) return ['consumerCare', contact[1]];
  return null;
}

// The second pass only reads complete lines with a printed heading. Two
// renderings of the same line are still just one OCR reader.
async function readLine(worker, buffer, line, second) {
  const pad = second ? Math.max(15,line.h) : line.h;
  const left = Math.max(0,line.left-pad);
  const top = Math.max(0,line.top-4);
  const width = Math.min(line.width,line.right+pad)-left;
  const height = Math.min(line.height,line.bottom+Math.ceil(line.h*.65))-top;
  const image = await sharp(buffer,{raw:{width:line.width,height:line.height,channels:1}}).extract({left,top,width,height})
    .resize({height:second ? 110 : 85}).greyscale().normalize().png().toBuffer();
  const {data} = await worker.recognize(image);
  if (!(data.confidence >= MIN_LINE_CONFIDENCE)) return null;
  const pair = candidate(data.text);
  return pair && {field:pair[0],value:pair[1],confidence:data.confidence,text:data.text.trim(),left,top,width,height};
}

// A printed heading and its value can be separated by a wide blank column.
// Retry only the adjacent numeric token, without guessing a unit or decimal.
function labelledTokens(blocks = []) {
  const targets = [];
  for (let i=0; i<blocks.length-1; i++) {
    const cue = blocks[i];
    const qty = /^net$/i.test(blocks[i-1]?.text) && /^(weight|wt|qty)[.:]*$/i.test(cue.text);
    const price = /^m\.?r\.?p[.:]*$/i.test(cue.text);
    const word = price && blocks[i+1].text==='~' ? blocks[i+2] : blocks[i+1];
    if (!word) continue;
    if (!(qty && /^\d{2,5}$/.test(word.text)) && !(price && /^[₹%]\d{3,6}$/.test(word.text))) continue;
    const gap = word.x - cue.x - cue.width;
    if (gap < 0 || gap > 14*cue.height || Math.abs(word.y-cue.y) > cue.height*.65) continue;
    targets.push({cue,word,field:qty?'netQuantity':'mrp'});
  }
  return targets;
}

async function retryToken(worker, buffer, panel, {cue,word,field}) {
  const price = field === 'mrp';
  const {width,height} = panel.dimensions;
  const {x,y,width:w,height:h} = word;
  if (x<5 || y<5 || x+w+5>width || y+h+5>height || h<10 || w<8) return;
  let skip = 0;
  if (price) {
    // Separate the currency glyph only at a real blank column.
    const pixels = await sharp(buffer).extract({left:x,top:y,width:w,height:h})
      .greyscale().normalize().raw().toBuffer();
    let end = 0;
    for (let col=1; col<w/2; col++) {
      let dark = false;
      for (let row=0; row<h; row++) if (pixels[row*w+col]<110) { dark=true; break; }
      if (!dark) continue;
      if (end && col-end>=3) {
        skip = Math.round((end+col)/2);
        break;
      }
      end = col+1;
    }
    if (skip<h*.25 || skip>h*.85 || skip+2>=w/2) return;
  }
  let value;
  for (const second of [false,true]) {
    const pad = price || !second ? 2 : 5;
    const crop = sharp(buffer).extract({left:x+skip-pad,top:y-pad,width:w-skip+2*pad,height:h+2*pad})
      .resize({height:110}).greyscale().normalize();
    if (price || second) crop.threshold(price ? (second?110:90) : 130);
    const image = await crop.extend({top:10,bottom:10,left:12,right:12,background:'white'}).png().toBuffer();
    const {data} = await worker.recognize(image);
    const text = data.text.trim();
    if (!(data.confidence>=75) || (second && text!==value)) return;
    if (price) {
      if (!/^\d+\.\d{2}$/.test(text) || Number(text)<=0 || text.replace('.','')!==word.text.slice(1)) return;
    } else {
      if (!candidate('NET WT '+text) || !/^\d+g$/i.test(text) || text.slice(0,-1)!==word.text.slice(0,-1)) return;
    }
    value = text;
  }
  const offset = panel.rawText?.indexOf(word.text) ?? -1;
  const missingTax = price && (offset<0 || !MRP_TAX_PHRASE.test(panel.rawText.slice(offset,offset+80)));
  return {field,value,missingTax,block:{...word,text:value,imageIndex:panel.imageIndex,imageHeightPx:height,
    confidence:Math.min(word.confidence,cue.confidence)}};
}

// Expiry helps locate the heading column but never supplies the packing date.
// Require an independent heading crop and a valid date on the preceding row.
async function retryStamp(worker, small, lines, panel) {
  const {width,height} = panel.dimensions;
  const anchor = panel.blocks?.find(b=>/^expiry$/i.test(b.text));
  if (!anchor || !lines.length) return;
  const sx = width/lines[0].width, sy = height/lines[0].height;
  const rows = lines.filter(l=>l.count>=6 && l.count<=9 && l.left>anchor.x/sx+6*l.h &&
    anchor.y/sy-l.top>1.25*l.h && anchor.y/sy-l.top<2.5*l.h);
  if (rows.length!==1) return;
  const row = rows[0], pad = Math.ceil(row.h/2);
  const heading = {left:Math.round(anchor.x/sx)-pad,top:row.top-pad,width:10*pad,height:row.h+pad+6};
  const value = {left:row.left-pad,top:row.top-3,width:row.right-row.left+2*pad,height:row.bottom-row.top+7};
  if (heading.left<0 || heading.top<0 || value.left<=heading.left+heading.width ||
      value.left+value.width>row.width || heading.top+heading.height>row.height) return;
  let stamp;
  for (const contrast of [false,true]) {
    for (const box of [value,heading]) {
      const crop = sharp(small,{raw:{width:row.width,height:row.height,channels:1}})
        .extract(box).resize({height:110}).normalize();
      if (contrast) crop.threshold(130);
      const {data} = await worker.recognize(await crop.png().toBuffer());
      const text = data.text.trim();
      if (box===heading) {
        if (!(data.confidence>=60) || !/^(?:PKD|MFG|MFD)[.:\s]*$/i.test(text)) return;
      } else {
        if (!(data.confidence>=80) || !/^\d{1,2}[a-z]{3}\d{2,4}$/i.test(text) ||
            !canonical('mfgDate',text) || (stamp && stamp.value!==text)) return;
        stamp = {field:'mfgDate',value:text,block:{text,confidence:data.confidence,
          imageIndex:panel.imageIndex,imageHeightPx:height,x:Math.round(row.left*sx),
          y:Math.round(row.top*sy),width:Math.round((row.right-row.left)*sx),height:Math.round(row.h*sy)}};
      }
    }
  }
  return stamp;
}

async function recoverMissing(files, panels, extracted) {
  const wanted = ['netQuantity','mrp','mfgDate','consumerCare'].filter(f=>!extracted.fields[f]);
  if (!wanted.length) return [];
  let worker;
  const found = new Map();
  function record(hit) {
    if (!hit) return;
    const prev = found.get(hit.field);
    if (prev === null || (prev && canonical(hit.field,prev.value)!==canonical(hit.field,hit.value))) {
      found.set(hit.field,null);
    } else found.set(hit.field,hit);
  }
  let budget = MAX_LINES_PER_SCAN;
  try {
    for (const [imageIndex,file] of files.entries()) {
      if (!budget) break;
      const {lines,data:small} = await findLines(file.buffer);
      const tokens = labelledTokens(panels[imageIndex].blocks).filter(t=>wanted.includes(t.field)).slice(0,2);
      if (!lines.length && !tokens.length) continue;
      if (!worker) {
        worker = await Tesseract.createWorker('eng');
        await worker.setParameters({tessedit_pageseg_mode:'7'});
      }
      const {width,height} = panels[imageIndex].dimensions;
      const share = Math.ceil(budget / (files.length-imageIndex));
      for (const token of tokens.slice(0,share)) {
        budget--;
        record(await retryToken(worker,file.buffer,panels[imageIndex],token));
      }
      if (!lines.length) continue;
      if (wanted.includes('mfgDate')) record(await retryStamp(worker,small,lines,panels[imageIndex]));
      for (const line of lines.slice(0,Math.max(0,share-tokens.length))) {
        budget--;
        const a = await readLine(worker,small,line,false);
        if (!a || !wanted.includes(a.field)) continue;
        const b = await readLine(worker,small,line,true);
        if (!b || a.field !== b.field || canonical(a.field,a.value) !== canonical(b.field,b.value)) continue;
        const sx = width/line.width, sy = height/line.height;
        // Keep text, confidence and region together from the clearer matching crop.
        const best = a.confidence >= b.confidence ? a : b;
        const block = { imageIndex, imageHeightPx:height, text:best.text, confidence:best.confidence,
          x:Math.floor(best.left*sx), y:Math.floor(best.top*sy),
          width:Math.round(best.width*sx), height:Math.round(best.height*sy) };
        record({...best,block});
      }
    }
  } finally {
    await worker?.terminate();
  }
  return [...found.values()].filter(Boolean);
}

function applyRecovered(extracted, recovered) {
  for (const {field,value,block,missingTax} of recovered) {
    if (extracted.fields[field] || extracted.conflicts[field]) continue;
    extracted.fields[field] = value;
    if (field === 'mrp') extracted.mrpTaxPhraseMissing = Boolean(missingTax);
    extracted.matchedBlocks[field] = block;
    extracted.fieldConfidence[field] = block.confidence;
    extracted.allDetectedValues[field] = [value];
  }
}

module.exports = { recoverMissing, applyRecovered, candidate };
