import Shell from '@/components/Shell';
import WebVitals from '@/components/WebVitals';
export default function AppLayout({ children }: { children: React.ReactNode }) { return <Shell><WebVitals />{children}</Shell>; }
