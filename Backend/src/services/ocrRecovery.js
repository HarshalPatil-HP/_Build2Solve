const sharp = require('sharp');
const Tesseract = require('tesseract.js');
const { canonical } = require('./fieldCompare');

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
    if (letters.length>5000) return [];
  }
  const lines=[];
  for (const c of letters.sort((a,b)=>a.left-b.left)) {
    let line=lines.find(l=>Math.abs(l.bottom-c.bottom)<l.h*.32 && c.h>=l.h*.48 && c.h<=l.h*1.6 && c.left-l.right<l.h*3);
    if(!line) {lines.push({...c,count:1});continue;}
    line.right=Math.max(c.right,line.right); line.top=Math.min(line.top,c.top);
    line.count++;
  }
  return lines.filter(l=>l.count>=4 && l.right-l.left>l.h*3).sort((a,b)=>b.h-a.h).slice(0,24).map(line=>({...line,width,height}));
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
  const date = line.match(/^(?:MFG|MFD|PKD|packed on)\.?\s*:?\s*(\d{1,2}[/-]\d{4})$/i);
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
  const image = await sharp(buffer).extract({left,top,width,height})
    .resize({height:second ? 110 : 85}).greyscale().normalize().png().toBuffer();
  const {data} = await worker.recognize(image);
  if (!(data.confidence >= MIN_LINE_CONFIDENCE)) return null;
  const pair = candidate(data.text);
  return pair && {field:pair[0],value:pair[1],confidence:data.confidence,text:data.text.trim(),left,top,width,height};
}

async function recoverMissing(files, panels, extracted) {
  const wanted = ['netQuantity','mrp','mfgDate','consumerCare'].filter(f=>!extracted.fields[f]);
  if (!wanted.length) return [];
  let worker;
  const found = new Map();
  let budget = MAX_LINES_PER_SCAN;
  try {
    for (const [imageIndex,file] of files.entries()) {
      if (!budget) break;
      const lines = await findLines(file.buffer);
      if (!lines.length) continue;
      if (!worker) {
        worker = await Tesseract.createWorker('eng');
        await worker.setParameters({tessedit_pageseg_mode:'7'});
      }
      const {width,height} = panels[imageIndex].dimensions;
      const small = await sharp(file.buffer).resize(lines[0].width,lines[0].height).png().toBuffer();
      const share = Math.ceil(budget / (files.length-imageIndex));
      for (const line of lines.slice(0,share)) {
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
        const prev = found.get(a.field);
        if (prev === null || (prev && canonical(a.field,prev.value) !== canonical(a.field,a.value))) {
          found.set(a.field,null);
        } else found.set(a.field,{...best,block});
      }
    }
  } finally {
    await worker?.terminate();
  }
  return [...found.values()].filter(Boolean);
}

function applyRecovered(extracted, recovered) {
  for (const {field,value,block} of recovered) {
    if (extracted.fields[field] || extracted.conflicts[field]) continue;
    extracted.fields[field] = value;
    extracted.matchedBlocks[field] = block;
    extracted.fieldConfidence[field] = block.confidence;
    extracted.allDetectedValues[field] = [value];
  }
}

module.exports = { recoverMissing, applyRecovered, candidate };
