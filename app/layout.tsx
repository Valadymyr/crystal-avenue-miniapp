import type {Metadata,Viewport} from 'next';
import './styles.css';
export const metadata:Metadata={title:'NovaBudova Smart · Crystal Avenue',description:'Демонстраційна цифрова екосистема Crystal Avenue',manifest:'/manifest.webmanifest',appleWebApp:{capable:true,title:'NovaBudova Smart'},icons:{apple:'/icon-192.png'}};
export const viewport:Viewport={themeColor:'#18191D',viewportFit:'cover'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="uk"><body>{children}</body></html>}
