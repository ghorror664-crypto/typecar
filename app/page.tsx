import { ChevronRight, Flag, Gauge, Keyboard, UsersRound } from 'lucide-react';
import { SiteHeader, SiteFooter } from './shell';
import { StartingGrid } from './starting-grid';

export default function Home() {
  return <>
    <SiteHeader />
    <main id="typecar-main" className="race-home">
      <section className="race-cover" aria-labelledby="winter-title">
        <div className="poster-art" aria-hidden="true"><i /></div>
        <div className="race-intro">
          <h1 id="winter-title">Tungi<br />Toshkent.</h1>
          <p>Har bir to‘g‘ri harf mashinangizni oldinga siljitadi.</p>
          <div className="race-choices">
            <a href="/test"><Keyboard aria-hidden="true" />Yakka test</a>
            <a href="/room"><UsersRound aria-hidden="true" />Do‘stlar bilan poyga</a>
          </div>
        </div>
        <StartingGrid />
      </section>
      <nav className="race-links" aria-label="Profil va reyting">
        <a href="/reyting"><Gauge aria-hidden="true" /><span>WPM reytingi<small>Pilotlarning eng yaxshi natijalari</small></span><ChevronRight aria-hidden="true" /></a>
        <a href="/pilot#rank-guide"><Flag aria-hidden="true" /><span>Profil ramkalari<small>Tezlik bilan ochiladigan ramkalar</small></span><ChevronRight aria-hidden="true" /></a>
      </nav>
      <section className="seo-guide" aria-labelledby="seo-guide-title">
        <div>
          <h2 id="seo-guide-title">O‘zbekcha tez yozish testi</h2>
          <p>Klaviaturada matn tering va tezligingizni WPM, aniqligingizni foizda ko‘ring. Yakka testda 15, 30 yoki 60 soniyalik mashqni tanlang. Har bir to‘g‘ri harf poygadagi mashinangizni oldinga olib boradi.</p>
        </div>
        <div>
          <h2>Do‘stlar bilan birga mashq qiling</h2>
          <p>Olti belgili xona kodini ulashing va bir xil matnda poygalashing. Natijadan keyin <a href="/reyting">WPM reytingini</a> ko‘ring yoki <a href="/test">yana yakka testni</a> boshlang.</p>
        </div>
      </section>
    </main>
    <SiteFooter />
  </>;
}
