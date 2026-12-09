import {ProfileCorner} from './profile-corner';

export type SiteArea = 'test'|'room'|'pilot'|'reyting';

export function SiteHeader({active}: {active?:SiteArea}) {
 return <header className="site-header">
  <a className="night-skip" href="#typecar-main">Asosiy qismga o‘tish</a>
  <a href="/" className="wordmark" aria-label="TypeCar bosh sahifasi">
   <svg width="34" height="25" viewBox="0 0 34 25" aria-hidden="true"><path d="M9 3h21l-3 5H6zm-4 8h21l-3 5H2zm10 8h9l-2 4H13z" fill="currentColor"/></svg>
   <span>TYPE<span>CAR</span></span>
  </a>
  <nav aria-label="Asosiy sahifalar">
   {([['test','Test'],['room','Xona'],['reyting','Reyting']] as const).map(([key,label])=><a key={key} href={'/'+key} aria-current={active===key?"page":undefined}>{label}</a>)}
  </nav>
  <ProfileCorner active={active==='pilot'}/>
 </header>
}

export function SiteFooter(){
 return <footer className="site-footer"><span>TYPECAR UZ</span><span>Tezlik klaviaturadan boshlanadi.</span></footer>
}

