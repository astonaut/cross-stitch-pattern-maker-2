import {Body,Questions,renderCopy} from './Reading';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import type {NativeRouteProps} from './registry';
import {StitchTool} from '../stitch/StitchTool';
import {uiStringsFor} from '../../lib/ui-strings';
export function HomePage({content,config}:NativeRouteProps){const u=uiStringsFor(config.language);return <><SiteHeader config={config}/><main id="main-content" className="container" ><div className="page-container"><div className="intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><StitchTool u={u}/><article className="stitch-guide">{content.sections?.map(s=><section key={s.id} id={s.id}><h2>{s.title}</h2><Body s={s}/></section>)}</article><Questions content={content} u={u}/><section className="tool-close"><h2>{u.closingPrompt}</h2><a className="bodyAction" href="#tool">{u.choosePhoto}</a></section></div></main><SiteFooter config={config}/></>}
