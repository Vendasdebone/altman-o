import { ReactNode, useEffect } from "react"
import { useAppStore } from "@/lib/store"
export function Providers({ children }: { children: ReactNode }) { useAppStore(); useEffect(() => { const h = () => window.dispatchEvent(new Event("altman-store:update")); window.addEventListener("altman-store:update", h); return () => window.removeEventListener("altman-store:update", h); }, []); return <>{children}</>; }
