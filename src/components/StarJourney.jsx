import React from 'react';

// 首頁以向量插畫呈現同一座星盤，無須先啟動 WebGL。
export function StarJourney({ pieces = [] }) {
  return <div className="journey">
    <div className="wordmark">
      <h1>尋弦紀</h1>
      <div><i/>三角比聖域<i/></div>
    </div>
    <svg aria-hidden="true" viewBox="0 0 480 320" className="frontispiece">
      <defs>
        <radialGradient id="dawn"><stop stopColor="#ffda93" stopOpacity=".96"/><stop offset=".24" stopColor="#ed9f96" stopOpacity=".57"/><stop offset=".68" stopColor="#6976eb" stopOpacity=".29"/><stop offset="1" stopColor="#596bdf" stopOpacity="0"/></radialGradient>
        <radialGradient id="lamp"><stop stopColor="#fffbd0"/><stop offset=".21" stopColor="#ffcb5d" stopOpacity=".72"/><stop offset="1" stopColor="#fc713e" stopOpacity="0"/></radialGradient>
        <linearGradient id="basalt" x2=".35" y2="1"><stop stopColor="#47599b"/><stop offset="1" stopColor="#0a152e"/></linearGradient>
        <linearGradient id="steps" x2="1" y2="0"><stop stopColor="#b4effb"/><stop offset="1" stopColor="#ffe8af"/></linearGradient>
        <g id="spire">
          <path fill="#8c98cf" d="M-8 0v-31H8V0"/><path fill="#39487e" d="M-8 0v-31H1V0"/>
          <path fill="#2b3c72" stroke="#fac684" strokeWidth=".7" d="M-11-30L0-57 11-30Z"/>
          <path stroke="#ffe7a7" strokeWidth="2.4" d="M-4-24v6m8-6v6"/><path stroke="#ffe7a7" d="M0-57v-7l7 2-7 2"/>
        </g>
        <g id="islet">
          <path fill="url(#basalt)" d="M-48 0L-18 49 -8 38 0 66 14 25 25 38 48 0Z"/>
          <path fill="#131f44" d="M-48 0L-18 49 -8 38 0 66 2 3Z"/>
          <path fill="#6885be" stroke="#d9ddff" strokeWidth="1.5" d="M-48 0L-20-7H21L48 0 19 6H-23Z"/>
        </g>
        <path id="fir" fill="#142950" d="M0-40L-6-19H-3L-10-9H-6L-13 1H13L6-9H10L4-19H6Z"/>
        <path id="spark" d="M0-6L1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" fill="#ffeaaf"/>
      </defs>
      <ellipse cx="288" cy="144" rx="225" ry="155" fill="url(#dawn)"/>
      <g opacity=".38" stroke="#ffdc95" fill="none" strokeWidth=".8">
        <circle cx="284" cy="113" r="86"/><circle cx="284" cy="113" r="91" strokeDasharray="1 6"/>
        <path d="M45 204Q164-52 414 97M77 95L159 138 130 175 77 95M383 50l37 51-26 33"/>
      </g>
      {[[77,95],[159,138],[130,175],[383,50],[420,101],[394,134],[226,61],[102,211],[321,214],[250,16],[368,174]].map(([x,y],i)=><use key={i} href="#spark" x={x} y={y} opacity={i%3===0?1:.6}/>)}
      <path className="shooting-star" d="M76 66l90-41" stroke="url(#steps)" strokeWidth="1.2"/>
      <circle cx="284" cy="113" r="59" fill={pieces.length===6?'#fff5ba':'#ffdeae'}/>
      <g className="floating-island">
        <use href="#islet" transform="translate(91 163) scale(.64)"/><use href="#fir" transform="translate(85 162) scale(.74)"/><use href="#fir" transform="translate(98 162) scale(.48)"/>
        <use href="#islet" transform="translate(391 189) scale(.81)"/><use href="#spire" transform="translate(393 187) scale(.8)"/>
      </g>
      <use href="#islet" transform="translate(284 137) scale(1.53 1.08)"/>
      <path fill="#3b477f" d="M238 136V99L284 86 331 102V136Z"/>
      {[-46,-23,0,23,46].map((x,i)=><use key={x} href="#spire" transform={'translate('+(284+x)+' 135) scale('+[.78,1.13,1.64,1.15,.81][i]+')'}/>)}
      <path fill="#172344" stroke="#ffdb8f" strokeWidth="1.8" d="M273 138V119Q284 95 295 119V138Z"/>
      <text x="284" y="131" fill="#ffd586" textAnchor="middle" fontFamily="Georgia" fontSize="15">Ω</text>
      {Array.from({length:22},(_,i)=>{
        const x=281-i*5.6+Math.sin(i*.30)*27,y=140+i*5.55,w=12+i*.9;
        return <g key={i}><path d={`M${x-w} ${y}h${2*w}v6h-${2*w}Z`} fill="#374f8b"/><path d={`M${x-w} ${y}l6 -3h${2*w}l-6 3Z`} fill="url(#steps)"/></g>;
      })}
      <path fill="#14274b" d="M0 248L89 222 171 245 243 262 329 264 432 218 480 253V320H0Z"/>
      <path fill="#0c1934" d="M0 251L60 235 153 252 245 266 371 249 480 272V320H0Z"/>
      {[19,54,88,358,402,447].map((x,i)=><use key={x} href="#fir" transform={`translate(${x} ${252-i%2*12}) scale(${[2,1.6,1.1,1.2,2,1.7][i]})`}/>)}
      <ellipse cx="153" cy="264" rx="25" ry="3" fill="#927454" opacity=".45"/>
      <g transform="translate(153 250)">
        <path d="M-5 0v14m11-14v14" stroke="#ebc08b" strokeWidth="4"/>
        <path d="M-6-41Q-8-24-25-4Q-5 12 20-2L8-41Z" fill="#554aa4" stroke="#ffe6a8" strokeWidth="1.5"/>
        <path d="M7-35Q-2-19-19-7L-5-36Z" fill="#847ada"/>
        <circle cy="-44" r="11" fill="#1d2450"/>
        <path d="M-21-45Q-10-53-2-80L7-62 20-48Q-5-40-21-45Z" fill="#4751a2" stroke="#ffe6a8" strokeWidth="1.5"/>
        <path d="M-11-52L11-55M6-33l22 10" stroke="#fdd584" strokeWidth="3"/>
        <g className="lantern"><path d="M28-24v12" stroke="#ffd46c"/><circle cx="28" cy="-10" r="31" fill="url(#lamp)"/><rect x="24" y="-15" width="8" height="11" rx="2" fill="#fff8b3" stroke="#f2b949"/></g>
        <text y="-9" textAnchor="middle" fill="#ffeeb3" fontSize="15">α</text>
      </g>
      <g transform="translate(240 292)" stroke="#907a5b">
        <path d="M-111 0H111"/>
        {Array.from({length:6},(_,i)=><path key={i} transform={'translate('+((i-2.5)*25)+' 0)'} d="M0-6L6 0 0 6-6 0Z" fill={pieces.includes(i+1)?'#ffdb80':'#172847'} stroke="#ffde9c"/>)}
      </g>
    </svg>
  </div>;
}

export function Glyph({ name }) {
  const paths = {
    sound:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
    mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
    settings:'M10 2H14L15 5L18 6L21 6L23 10L20 12L22 16L19 19L16 18L14 22H10L8 18L5 19L2 16L4 12L1 10L3 6L6 6L9 5ZM16 12A4 4 0 1 1 8 12 4 4 0 1 1 16 12Z',
    book:'M12 7Q7 4 2 5V19Q7 18 12 21Q17 18 22 19V5Q17 4 12 7V21',
    compass:'M22 12A10 10 0 1 1 2 12 10 10 0 1 1 22 12ZM17 7L14 14 7 17 10 10Z'
  };
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round"><path d={paths[name]}/></svg>;
}
