import type {Metadata} from 'next';

export const metadata:Metadata={
 title:'O‘zbekcha tez yozish WPM reytingi',
 description:'TypeCar pilotlarining eng yuqori tasdiqlangan WPM natijalarini ko‘ring. Yakka testda yoki do‘stlar bilan poygada yozish tezligingizni oshiring.',
 alternates:{canonical:'/reyting'},
 openGraph:{url:'/reyting',title:'WPM reytingi | TypeCar'},
};

export default function ReytingLayout({children}:{children:React.ReactNode}){return children}
