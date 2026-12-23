import type {MetadataRoute} from 'next';

const origin='https://typecar-racing.typecar-uz.workers.dev';

export default function sitemap():MetadataRoute.Sitemap{
 return [
  {url:origin+'/',changeFrequency:'weekly',priority:1},
  {url:origin+'/test',changeFrequency:'monthly',priority:.9},
  {url:origin+'/room',changeFrequency:'monthly',priority:.8},
  {url:origin+'/reyting',changeFrequency:'daily',priority:.7},
 ];
}
