import {mapChart,suggestions} from '../stitch-engine';
import threads from '../thread-colors.json';
self.onmessage=({data})=>{try{const {pixels,w,h,count,limit}=data;self.postMessage({progress:42});const chart=mapChart(new Uint8ClampedArray(pixels),w,h,count,limit,threads);self.postMessage({progress:84});self.postMessage({chart,candidates:suggestions(chart)});}catch{self.postMessage({error:true})}};
