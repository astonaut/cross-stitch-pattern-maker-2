import type {Chart,Change} from '../../lib/stitch-engine';

// The same stitch neighbourhood in both frames; only the proposed stitch changes.
export function CleanupDetail({chart,change}:{chart:Chart;change:Change}) {
 const row=Math.floor(change.at/chart.w),col=change.at%chart.w;
 const left=Math.max(0,col-2),top=Math.max(0,row-2),right=Math.min(col+3,chart.w),bottom=Math.min(row+3,chart.h);
 const frame=(after:boolean)=>{const cells:React.ReactElement[]=[];for(let r=top;r<bottom;r++)for(let x=left;x<right;x++){
  const at=r*chart.w+x,focus=at===change.at,id=focus?(after?change.to:change.from):chart.cells[at];
  cells.push(<rect key={at} x={x-left+.04} y={r-top+.04} width=".92" height=".92" fill={chart.palette[id].hex} stroke={focus?'#3a1424':'none'} strokeWidth=".15"/>);
 }return <span><svg aria-hidden="true" width="52" height="52" viewBox={`0 0 ${right-left} ${bottom-top}`}>{cells}</svg>{after?'After':'Before'}</span>};
 return <figure className="cleanup-detail"><div>{frame(false)}<b aria-hidden="true">→</b>{frame(true)}</div><figcaption>Row {row+1}, column {col+1}<br/>DMC {chart.palette[change.from].code} → {chart.palette[change.to].code}</figcaption></figure>;
}
