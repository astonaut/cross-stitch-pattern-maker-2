import {Body,Questions,renderCopy} from './Reading';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import type {NativeRouteProps} from './registry';
import {StitchTool} from '../stitch/StitchTool';
import {uiStringsFor} from '../../lib/ui-strings';
import {imageDerivatives} from '../../lib/images';
function GuidePhoto({name,alt,wide=false}:{name:string;alt:string;wide?:boolean}){
 const src=`/images/${name}.jpg`;
 const image=imageDerivatives(src);
 const sizes=wide?'(max-width: 1200px) 100vw, 1136px':'(max-width: 740px) 100vw, 440px';
 return <picture>{image?.sources.map(source=><source key={source.type} {...source} sizes={sizes}/>)}<img className={wide?'guide-band':'guide-photo'} src={src} width={image?.width} height={image?.height} loading="lazy" alt={alt}/></picture>;
}
const guideDetails = {
 cloth: {src:'/images/fabric-count.svg', alt:'Fourteen crosses span one inch of 14-count fabric.'},
 floss: {src:'/images/symbol-key.svg', alt:'A paper chart key pairs symbol A with DMC 310 and symbol B with DMC 321.'},
};
function GuideDetail({name,alt}:{name:keyof typeof guideDetails;alt:string}){
 const detail=guideDetails[name];
 return <div className="guide-detail"><GuidePhoto name={name} alt={alt}/><img src={detail.src} width={560} height={152} loading="lazy" alt={detail.alt}/></div>;
}
export function HomePage({content,config}:NativeRouteProps){const u=uiStringsFor(config.language);return <><SiteHeader config={config}/><main id="main-content" className="container" ><div className="page-container"><div className="intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><StitchTool u={u}/><GuidePhoto name="hoop" wide alt="Hands guiding a needle and pink thread through an embroidery hoop"/><article className="stitch-guide illustrated">{content.sections?.map(s=><section key={s.id} id={s.id}><div><h2>{s.title}</h2><Body s={s}/></div>{s.id==='sizing'?<GuideDetail name="cloth" alt="Raised embroidery and openwork on white cloth"/>:s.id==='cleanup'?<figure className="guide-proof"><img src="/images/sunflower-proof.png" loading="lazy" width={700} height={830} alt="Sunflower mapped to sixteen thread colors, with individual stitch squares visible"/></figure>:<GuideDetail name="floss" alt="Thread bobbins sorted by shade in an organizer"/>}</section>)}</article><GuidePhoto name="detail" wide alt="Partially completed cross-stitch motif in a hoop"/><Questions content={content} u={u}/><section className="tool-close"><h2>{u.closingPrompt}</h2><a className="bodyAction" href="#tool">{u.choosePhoto}</a></section></div></main><SiteFooter config={config}/></>}
