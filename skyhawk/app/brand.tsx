export function LoginBrand({src}:{src:string}) {
  const supplied = src === "/branding/skyhawk.jpeg";
  return <section className={supplied ? "hero-brand supplied-brand" : "hero-brand"}>
    <div className={supplied ? "supplied-artwork" : "eagle-wrap"}>
      <img className={supplied ? "supplied-logo" : "eagle custom-eagle"} src={src} alt="SKYHAWK — Visão que decide"/>
    </div>
    {!supplied && <><h1>SKYH<span>A</span>WK</h1><p className="tagline">VISÃO QUE DECIDE</p></>}
  </section>;
}
export function Eagle({className=""}:{className?:string}) {
return <svg className={className} viewBox="0 0 520 300" fill="none" aria-label="Águia Skyhawk" role="img"><defs><linearGradient id="eagle-g" x1="120" y1="5" x2="395" y2="285" gradientUnits="userSpaceOnUse"><stop stopColor="#c2f7ff"/><stop offset=".38" stopColor="#22c9ff"/><stop offset="1" stopColor="#0075bd"/></linearGradient></defs><path d="M28 27 273 75Q391 96 438 165L464 214Q483 244 456 278Q451 239 416 229Q362 207 291 264L170 163 243 183 134 111 233 137Z" fill="url(#eagle-g)"/><path d="M49 35 293 94Q376 113 422 159L278 137Z" fill="#79e6ff" opacity=".55"/><path d="m177 117 94 30 143 27-29 28-44 16-63-18Z" fill="#03141f"/><path d="M282 150Q277 201 330 203Q367 201 379 175l-24-7q-5 24-29 22-26-2-26-35Z" fill="#27c7ff"/><path d="M311 157q-4 23 17 27 19 1 22-18Z" fill="#0065a0"/><path d="M310 158q-2 9 7 10 8 0 9-7Z" fill="#f3feff"/><path d="m208 177 86 73q64-51 119-29l-36-18-38 19-56-5Z" fill="#10a7dc"/><path d="m420 178 23 35q-17-10-42-8Z" fill="#8be8ff"/><path d="M291 264q80-57 125-35 34 9 40 49-22-28-45-28-46-1-79 26Z" fill="#017aaa"/></svg>;
}
export function Skyx({src=""}:{src?:string}) {return src?<img className="skyx-upload" src={src} alt="Logo institucional"/>:<div className="skyx"><b>SKY<span>X</span></b><small>TECNOLOGIA</small></div>;}
export function Emblem({src="",small=false}:{src?:string;small?:boolean}) {return src?<img className={small?"emblem small":"emblem"} src={src} alt="Logo da instituição"/>:<div className={small?"emblem-placeholder small":"emblem-placeholder"}><svg viewBox="0 0 100 110" aria-label="Brasão provisório" role="img"><path d="M50 3 90 18v37q0 31-40 51Q10 86 10 55V18Z" fill="#163b50" stroke="#c4ac62" strokeWidth="4"/><path d="m50 16 28 11v28q0 23-28 38Q22 78 22 55V27Z" fill="#226d91" stroke="#b8d5e3"/><path d="M34 65h32v14H34zm4-24h24v24H38zm-4-7h6v10h-6zm13-3h6v13h-6zm13 3h6v10h-6z" fill="#d2bf7a"/><path d="M47 56h6v23h-6" fill="#173e5b"/><path d="m50 20 2 5 6 .2-5 3 2 6-5-4-5 4 2-6-5-3 6-.2Z" fill="#eee4ba"/></svg></div>;}
