'use client';
import {Measurement} from './Measurement';
import {usePathname} from 'next/navigation';
import type {SiteConfig} from '../../lib/site-config';
import {uiStringsFor} from '../../lib/ui-strings';
type Props={config:SiteConfig;currentPath?:string};
function Brand({config}:Props){return <a className="brand" href="/">{config.brandLogo&&<img src={config.brandLogo} alt="" width="32" height="32"/>}{config.brandName}</a>}
export function SiteHeader({config}:Props){const currentPath=(usePathname()||'/').replace(/\/?$/, '/');const u=uiStringsFor(config.language);const links=config.nav.map(l=><a key={l.href} href={l.href} aria-current={l.href===currentPath?'page':undefined}>{l.label}</a>);return <header className="container sitebar"><Measurement path={currentPath}/><a className="skip" href="#main-content">{u.skipContent}</a><div className="bar-inner"><Brand config={config}/><nav className="desktop-nav" aria-label={u.navTitle}>{links}</nav><details className="phone-menu"><summary>{u.menuText}</summary><nav aria-label={u.navTitle}>{links}</nav></details></div></header>}
export function SiteFooter({config}:Props){return <footer><div className="container foot-inner"><div><Brand config={config}/>{config.footerNote&&<p>{config.footerNote}</p>}<a href="https://shipsite.ai">Made with ShipSite.ai</a></div>{config.footerGroups?.map(g=><div className="foot-group" key={g.title}><strong>{g.title}</strong>{g.links.map(l=><a key={l.href} href={l.href}>{l.label}</a>)}</div>)}</div></footer>}
