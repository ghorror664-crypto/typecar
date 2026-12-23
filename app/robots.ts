import type {MetadataRoute} from 'next';

export default function robots():MetadataRoute.Robots{
 return {
  rules:{userAgent:'*',allow:'/',disallow:['/api/']},
  sitemap:'https://typecar-racing.typecar-uz.workers.dev/sitemap.xml',
 };
}
