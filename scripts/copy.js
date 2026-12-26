const fs=require('fs'),p=require('path'),m='node_modules/',out='www/vendor/';
fs.mkdirSync(out,{recursive:true});
const cp=f=>fs.copyFileSync(m+f,out+p.basename(f));
['@capacitor/core/dist/capacitor.js','tesseract.js/dist/tesseract.min.js','tesseract.js/dist/worker.min.js','@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'].forEach(cp);
fs.readdirSync(m+'tesseract.js-core').filter(f=>f.startsWith('tesseract-core')).forEach(f=>cp('tesseract.js-core/'+f));
