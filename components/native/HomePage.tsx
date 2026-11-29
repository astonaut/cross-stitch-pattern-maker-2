import {Body,Questions,renderCopy} from './Reading';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import type {NativeRouteProps} from './registry';
import {StitchTool} from '../stitch/StitchTool';
import {uiStringsFor} from '../../lib/ui-strings';
export function HomePage({content,config}:NativeRouteProps){return <><SiteHeader config={config}/><main id="main-content" className="container" ><div className="page-container"><div className="intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><StitchTool u={uiStringsFor(config.language)}/><article className="stitch-guide">{content.sections?.map(s=><section key={s.id} id={s.id}><h2>{s.title}</h2><Body s={s}/></section>)}</article><Questions content={content} u={uiStringsFor(config.language)}/></div></main><SiteFooter config={config}/></>}
