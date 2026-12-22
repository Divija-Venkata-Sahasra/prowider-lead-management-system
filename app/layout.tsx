import './globals.css';
export const metadata={title:'Prowider | Lead Distribution',description:'Lead generation and automatic provider distribution platform'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><header className="nav"><a className="brand" href="/">prowider<span style={{color:'#8290db'}}>.</span></a><nav className="navlinks"><a href="/request-service">Request a service</a><a href="/dashboard">Provider dashboard</a><a href="/test-tools">Test tools</a></nav></header>{children}</body></html>}
