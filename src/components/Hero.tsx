import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Truck, Shield, Lock, Leaf, ShoppingBag, Heart, User, Search, X, CheckCircle } from "lucide-react"
import { useAppStore, useProducts, useCurrentProductIndex, useSetCurrentProduct, useStoreConfig, useHeroConfig, useSellingPoints, useTrustBadges } from "@/lib/store"

const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return { r, g, b }
}

function formatPrice(p: number) {
  return `R$ ${p.toFixed(2).replace(".", ",")}`
}

function getIconSVG(name: string) {
  const icons: Record<string, string> = {
    price: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    quality: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    delivery: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>'
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">${icons[name] || icons.price}</svg>`
}

export default function Hero() {
  const products = useProducts()
  const currentIndex = useCurrentProductIndex()
  const setCurrentIndex = useSetCurrentProduct()
  const storeConfig = useStoreConfig()
  const heroConfig = useHeroConfig()
  const sellingPoints = useSellingPoints()
  const trustBadges = useTrustBadges()
  const [mounted, setMounted] = useState(false)
  const [floatStarted, setFloatStarted] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const currentProduct = products[currentIndex] || products[0]

  useEffect(() => {
    if (!currentProduct) return
    const root = document.documentElement
    const p = hexToRgb(storeConfig.primaryColor)
    const s = hexToRgb(storeConfig.secondaryColor)
    const bg = hexToRgb(storeConfig.backgroundColor)
    const pc = hexToRgb(currentProduct.colorHex)
    const lighten = (c: number, a: number) => Math.min(255, Math.round(c + (255 - c) * a))
    const darken = (c: number, a: number) => Math.max(0, Math.round(c * (1 - a)))
    const mix = (c1: number, c2: number, t: number) => Math.round(c1 * (1 - t) + c2 * t)
    const theme = {
      bgA: `rgb(${mix(pc.r, bg.r, 0.3)},${mix(pc.g, bg.g, 0.3)},${mix(pc.b, bg.b, 0.3)})`,
      bgB: `rgb(${lighten(bg.r, 0.02)},${lighten(bg.g, 0.02)},${lighten(bg.b, 0.02)})`,
      bgDeep: `rgb(${darken(pc.r, 0.3)},${darken(pc.g, 0.3)},${darken(pc.b, 0.3)})`,
      glow: `rgb(${lighten(pc.r, 0.4)},${lighten(pc.g, 0.4)},${lighten(pc.b, 0.4)})`,
      ink: `rgb(${s.r},${s.g},${s.b})`,
      sub: `rgb(${mix(s.r, 100, 0.4)},${mix(s.g, 100, 0.4)},${mix(s.b, 100, 0.4)})`,
      esp: `rgb(${mix(p.r, s.r, 0.7)},${mix(p.g, s.g, 0.7)},${mix(p.b, s.b, 0.7)})`,
      gold: `rgb(${lighten(p.r, 0.3)},${lighten(p.g, 0.3)},${lighten(p.b, 0.3)})`,
      burnt: `rgb(${p.r},${p.g},${p.b})`,
      tip: `rgb(${lighten(p.r, 0.2)},${lighten(p.g, 0.2)},${lighten(p.b, 0.2)})`,
      pale: `rgb(${lighten(bg.r, 0.02)},${lighten(bg.g, 0.02)},${lighten(bg.b, 0.02)})`,
      sh: `rgb(${darken(s.r, 0.5)},${darken(s.g, 0.5)},${darken(s.b, 0.5)})`,
      disc: `rgb(${lighten(bg.r, 0.05)},${lighten(bg.g, 0.05)},${lighten(bg.b, 0.05)})`,
      keyInk: `rgb(${s.r},${s.g},${s.b})`,
      hexS: `rgb(${darken(p.r, 0.4)},${darken(p.g, 0.4)},${darken(p.b, 0.4)})`
    }
    Object.entries(theme).forEach(([k, v]) => root.style.setProperty(`--${k}`, v))
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = theme.bgA
  }, [currentProduct, storeConfig])

  useEffect(() => {
    setMounted(true)
    const stage = stageRef.current
    if (!stage) return
    if (prefersReducedMotion) {
      stage.classList.remove("pre")
      setFloatStarted(true)
      return
    }
    setTimeout(() => {
      stage.classList.remove("pre")
      setFloatStarted(true)
    }, 2000)
  }, [mounted, currentIndex])

  useEffect(() => {
    if (!floatStarted || prefersReducedMotion) return
    let px = 0
    let py = 0
    let tx = 0
    let ty = 0
    let inside = false
    let ft = 0
    let rafId: number
    const stage = stageRef.current
    if (!stage) return
    function onMove(e: MouseEvent) {
      if (window.matchMedia("(pointer: coarse)").matches) return
      inside = true
      const rect = stage.getBoundingClientRect()
      tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    }
    function onLeave() {
      inside = false
      tx = 0
      ty = 0
    }
    function animate() {
      px += (tx - px) * 0.07
      py += (ty - py) * 0.07
      const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--u")) || 1
      stage.querySelectorAll(".px").forEach((el: Element) => {
        const d = parseFloat((el as HTMLElement).dataset.d || "0")
        ;(el as HTMLElement).style.transform = `translate(${ -px * d * u }px, ${ -py * d * 0.6 * u }px)`
      })
      ft += 0.016
      const bob = Math.sin(ft * Math.PI * 2 / 4.2)
      const shoeFloat = stage.querySelector(".shoeFloat") as HTMLElement
      const shadow = stage.querySelector(".shadow") as HTMLElement
      if (shoeFloat) shoeFloat.style.transform = `translate3d(${px * 8 * u}px, ${bob * -7 * u}px, 0) rotateY(${px * 9}deg) rotateX(${-py * 5}deg)`
      if (shadow) shadow.style.transform = `scale(${1 + bob * 0.05}, 1)`
      rafId = requestAnimationFrame(animate)
    }
    stage.addEventListener("pointermove", onMove)
    stage.addEventListener("pointerleave", onLeave)
    animate()
    return () => {
      cancelAnimationFrame(rafId)
      stage.removeEventListener("pointermove", onMove)
      stage.removeEventListener("pointerleave", onLeave)
    }
  }, [floatStarted, prefersReducedMotion])

  useEffect(() => {
    let wh: number[] = []
    let lwt = 0
    let wdir = 0
    let armed = false
    let lst = 0
    function onWheel(e: WheelEvent) {
      if (stageRef.current?.classList.contains("pre")) return
      e.preventDefault()
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      const av = Math.max(Math.abs(delta), Math.abs(e.deltaX))
      const dir = delta >= 0 ? 1 : -1
      const now = performance.now()
      if (now - lwt > 180 || dir !== wdir) {
        wh = []
        armed = true
      }
      wh.push(av)
      if (wh.length > 8) wh.shift()
      const pv = wh.length > 1 ? wh[wh.length - 2] : av
      if (av < pv * 0.97) armed = true
      const avg = wh.reduce((a, b) => a + b, 0) / wh.length
      let imp = false
      let sus = false
      if (armed) {
        if (wh.length === 1 || av > avg * 1.35 + 2) imp = true
      }
      if (wh.length >= 2 && av >= avg * 0.98 && av >= 8 && now - lst > 1200) sus = true
      if (imp || sus) {
        const next = Math.max(0, Math.min(products.length - 1, currentIndex + dir))
        setCurrentIndex(next)
        armed = false
        lst = now
      }
      lwt = now
      wdir = dir
    }
    window.addEventListener("wheel", onWheel, { passive: false })
    return () => window.removeEventListener("wheel", onWheel)
  }, [products, currentIndex, setCurrentIndex])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") setCurrentIndex(Math.min(products.length - 1, currentIndex + 1))
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") setCurrentIndex(Math.max(0, currentIndex - 1))
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [products, currentIndex, setCurrentIndex])

  if (!mounted) return <div className="stage pre" id="stage" ref={stageRef} />

  return (
    <div className="stage pre" id="stage" ref={stageRef}>
      <CustomCursor />
      <div className="acct tl px" data-d="8">
        <div className="acct-hex">
          <svg className="hx" viewBox="0 0 100 112"><use href="#hex"/></svg>
          <div className="fit" style={{ width: "100%", height: "100%" }}>
            <Image src={currentProduct.images?.thumb || currentProduct.images?.main} alt={currentProduct.name} fill className="object-contain" style={{ width: "62%", marginLeft: "19%", marginTop: "2%" }} sizes="70px" />
          </div>
        </div>
        <div className="acct-info">
          <span className="acct-label">Pontos do Cliente</span>
          <span className="acct-points">2.230</span>
        </div>
        <div className="gold-pill">GOLD</div>
      </div>
      <div className="prod tr px" data-d="8">
        <div className="prod-sneakers">{storeConfig.logoText}</div>
        <div className="prod-list">
          <div className="prod-head">
            <div className="prod-head-text">
              <div className="prod-model-name-mask" style={{ overflow: "hidden", height: "calc(28 * var(--u))" }}>
                <span className="prod-model-name" style={{ display: "block", fontSize: "calc(25 * var(--u))", fontWeight: 700, letterSpacing: "-0.01em", color: "var(--ink)", lineHeight: 1.1 }}>{currentProduct.name}</span>
              </div>
              <div className="prod-colorway-mask" style={{ overflow: "hidden", height: "calc(14 * var(--u))" }}>
                <span className="prod-colorway" style={{ display: "block", fontSize: "calc(12 * var(--u))", fontWeight: 600, letterSpacing: "0.16em", color: "var(--sub)", textTransform: "uppercase" }}>{currentProduct.colorway}</span>
              </div>
            </div>
            <div className="prod-head-hex">
              <svg className="hx" viewBox="0 0 100 112"><use href="#hex"/></svg>
              <span className="prod-head-number" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", fontSize: "calc(19 * var(--u))", fontWeight: 800, color: "var(--keyInk)" }}>{currentProduct.num}</span>
            </div>
          </div>
          {sellingPoints.map((sp, i) => (
            <div key={sp.id} className="prod-feature">
              <div className="prod-feature-text">
                <span className="prod-feature-title">{sp.title}</span>
                <span className="prod-feature-sub">{sp.subtitle}</span>
              </div>
              <div className="prod-feature-hex">
                <svg className="hx" viewBox="0 0 100 112"><use href="#hex"/></svg>
                <span dangerouslySetInnerHTML={{ __html: getIconSVG(sp.icon) }} style={{ width: "42%", height: "42%", color: "var(--keyInk)" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <GiantName name={currentProduct.name} />
      <div className="shadow c" style={{ width: "calc(430 * var(--u))", height: "calc(34 * var(--u))", borderRadius: "50%", filter: "blur(calc(3 * var(--u)))", background: "radial-gradient(ellipse at 60% 50%, color-mix(in srgb, var(--sh) 34%, transparent) 0%, color-mix(in srgb, var(--sh) 12%, transparent) 60%, transparent 100%)" }} />
      <div className="shoeWrap c" style={{ width: "var(--sw)", height: "calc(var(--sw) / var(--boxAr))", perspective: "calc(1400 * var(--u))" }}>
        <div className="shoeFloat" style={{ width: "100%", height: "100%", position: "relative", transformStyle: "preserve-3d" }}>
          {products.map((product, i) => (
            <div key={product.id} className={`shoe ${i === currentIndex ? "active" : ""}`} style={{ position: "absolute", inset: 0, opacity: i === currentIndex ? 1 : 0, pointerEvents: i === currentIndex ? "auto" : "none" }}>
              <div className="fit main-shoe" style={{ width: "100%", height: "100%", overflow: "hidden" }}>
                <Image src={product.images?.main} alt={product.name} fill className="object-cover" priority={i === currentIndex} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <ThumbnailRail products={products} currentIndex={currentIndex} onSelect={setCurrentIndex} />
      <div className="desc bl px" data-d="6" style={{ fontSize: "calc(16.5 * var(--u))", lineHeight: 1.36, color: "var(--ink)", maxWidth: "calc(380 * var(--u))" }}>
        <p>{currentProduct.description}</p>
        <p>Feito para durar, estilo que não sai de moda.</p>
      </div>
      <div className="ship bc px" data-d="6" style={{ display: "flex", alignItems: "center", gap: "calc(14 * var(--u))" }}>
        <div className="ship-cube" style={{ width: "calc(46 * var(--u))", height: "calc(48 * var(--u))", flexShrink: 0, position: "relative" }}>
          <svg viewBox="0 0 46 48" fill="var(--esp)" stroke="var(--gold)" strokeWidth="1.5">
            <polygon points="12,4 23,10 34,4 34,20 23,26 12,20" />
            <polygon points="12,20 23,26 23,42 12,36" />
            <polygon points="23,26 34,20 34,36 23,42" />
          </svg>
          <svg viewBox="0 0 12 12" style={{ position: "absolute", right: "calc(-8 * var(--u))", top: "50%", transform: "translateY(-50%)", fill: "var(--gold)" }}>
            <path d="M0 5l6 2-6 2" />
          </svg>
        </div>
        <div className="ship-bar" style={{ width: "calc(228 * var(--u))", height: "calc(38 * var(--u))", borderRadius: "calc(19 * var(--u))", background: "white", padding: "calc(3 * var(--u))", overflow: "hidden", position: "relative" }}>
          <div className="ship-bar-fill" style={{ height: "100%", background: "var(--esp)", borderRadius: "calc(16 * var(--u))", width: "88%", position: "relative", transition: "width 1s cubic-bezier(.22,1,.36,1)" }}>
            <div className="ship-bar-tip" style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "calc(18 * var(--u))", background: "var(--tip)", borderRadius: "0 calc(16 * var(--u)) calc(16 * var(--u)) 0" }} />
          </div>
        </div>
        <div className="ship-price" style={{ fontSize: "calc(17 * var(--u))", fontWeight: 800, color: "white", marginRight: "calc(44 * var(--u))" }}>
          {formatPrice(currentProduct.price)} / <span className="tip-val" style={{ color: "var(--tip)" }}>{formatPrice(storeConfig.freeShippingThreshold)}</span>
        </div>
        <Truck className="ship-truck" style={{ width: "calc(28 * var(--u))", height: "calc(28 * var(--u))", color: "white" }} />
        <span className="ship-text" style={{ fontSize: "calc(16 * var(--u))", fontWeight: 600, color: "white" }}>frete grátis</span>
      </div>
      <button className="action action-x bl px" data-d="6" style={{ display: "flex", alignItems: "center", gap: "calc(10 * var(--u))", cursor: "pointer", border: "none", background: "none", color: "white", fontSize: "calc(17 * var(--u))", fontWeight: 600 }}>
        <span className="action-key" style={{ width: "calc(36 * var(--u))", height: "calc(36 * var(--u))", borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "calc(18 * var(--u))", fontWeight: 800, color: "var(--keyInk)", boxShadow: "0 calc(3 * var(--u)) calc(10 * var(--u)) color-mix(in srgb, var(--sh) 14%, transparent)" }}>X</span>
        <span>Guia de Tamanho</span>
      </button>
      <button className="action action-y bc px" data-d="6" style={{ display: "flex", alignItems: "center", gap: "calc(10 * var(--u))", cursor: "pointer", border: "none", background: "none", color: "white", fontSize: "calc(17 * var(--u))", fontWeight: 600, left: "calc(50% + (1022 - 720) * var(--u))", transform: "translateX(-50%)" }}>
        <span className="action-key" style={{ width: "calc(36 * var(--u))", height: "calc(36 * var(--u))", borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "calc(18 * var(--u))", fontWeight: 800, color: "var(--keyInk)", boxShadow: "0 calc(3 * var(--u)) calc(10 * var(--u)) color-mix(in srgb, var(--sh) 14%, transparent)" }}>Y</span>
        <span>Lista de Desejos</span>
      </button>
      <button className="action action-b br px" data-d="6" style={{ display: "flex", alignItems: "center", gap: "calc(10 * var(--u))", cursor: "pointer", border: "none", background: "none", color: "white", fontSize: "calc(17 * var(--u))", fontWeight: 600 }}>
        <span className="action-key" style={{ width: "calc(36 * var(--u))", height: "calc(36 * var(--u))", borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "calc(18 * var(--u))", fontWeight: 800, color: "var(--keyInk)", boxShadow: "0 calc(3 * var(--u)) calc(10 * var(--u)) color-mix(in srgb, var(--sh) 14%, transparent)", position: "relative" }}>
          B
          <span className="badge" style={{ position: "absolute", top: "calc(-8 * var(--u))", right: "calc(-8 * var(--u))", width: "calc(18 * var(--u))", height: "calc(18 * var(--u))", borderRadius: "calc(9 * var(--u))", background: "var(--burnt)", color: "white", fontSize: "calc(11 * var(--u))", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", transform: "scale(0)", transition: "transform 0.3s" }}>0</span>
        </span>
        <span>Adicionar à sacola {formatPrice(currentProduct.price)}</span>
      </button>
    </div>
  )
}

function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLSpanElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (prefersReducedMotion || window.matchMedia("(pointer: coarse)").matches) {
      if (cursorRef.current) cursorRef.current.style.display = "none"
      return
    }
    const cursor = cursorRef.current
    const dot = dotRef.current
    const ring = ringRef.current
    if (!cursor || !dot || !ring) return
    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    let inside = false
    let rafId: number
    const stage = document.getElementById("stage") || document.body
    const getPrimary = () => getComputedStyle(document.documentElement).getPropertyValue("--primary") || "#CC0000"
    const upd = () => {
      const c = getPrimary()
      dot.style.background = c
      dot.style.boxShadow = `0 0 12px ${c}, 0 0 24px ${c}`
      ring.style.borderColor = c
      ring.style.boxShadow = `inset 0 0 8px ${c}4D, 0 0 16px ${c}33`
    }
    const obs = new MutationObserver(upd)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] })
    upd()
    function onMove(e: MouseEvent) {
      if (!inside) {
        inside = true
        cursor.classList.add("active")
        cx = e.clientX
        cy = e.clientY
      }
      tx = e.clientX
      ty = e.clientY
    }
    function onEnter() {
      inside = true
      cursor.classList.add("active")
    }
    function onLeave() {
      inside = false
      cursor.classList.remove("active")
    }
    function animate() {
      if (inside) {
        dot.style.transform = `translate(${tx - 5}px, ${ty - 5}px)`
        cx += (tx - cx) * 0.14
        cy += (ty - cy) * 0.14
        ring.style.transform = `translate(${cx - 19}px, ${cy - 19}px)`
      }
      rafId = requestAnimationFrame(animate)
    }
    stage.addEventListener("mousemove", onMove)
    stage.addEventListener("mouseenter", onEnter)
    stage.addEventListener("mouseleave", onLeave)
    animate()
    return () => {
      cancelAnimationFrame(rafId)
      obs.disconnect()
      stage.removeEventListener("mousemove", onMove)
      stage.removeEventListener("mouseenter", onEnter)
      stage.removeEventListener("mouseleave", onLeave)
    }
  }, [])
  return (
    <div ref={cursorRef} className="custom-cursor" id="customCursor" aria-hidden="true">
      <span ref={dotRef} className="cursor-dot"></span>
      <span ref={ringRef} className="cursor-ring"></span>
    </div>
  )
}

function GiantName({ name }: { name: string }) {
  const [words, setWords] = useState(name.split(" "))
  const tok = useRef(0)
  useEffect(() => {
    const t = ++tok.current
    setTimeout(() => {
      if (t === tok.current) setWords(name.split(" "))
    }, 320)
  }, [name])
  return (
    <div className="giant c px" data-d="14" style={{ pointerEvents: "none", zIndex: 1 }}>
      {words.map((w, wi) => (
        <div key={wi} className="giant-word" style={{ display: "flex", gap: "1.1em" }}>
          <div className="w" style={{ overflow: "hidden", padding: "0 .02em .06em", marginBottom: "-.06em", display: "inline-flex" }}>
            {w.split("").map((ch, ci) => (
              <span key={ci} className="ch" style={{ display: "inline-block", transform: "translateY(0)" }}>{ch}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function ThumbnailRail({ products, currentIndex, onSelect }: any) {
  const trackRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const track = trackRef.current
    const pill = pillRef.current
    const thumbs = track?.querySelectorAll(".thumb")
    const sel = thumbs?.[currentIndex]
    if (!track || !pill || !sel) return
    const railRect = track.parentElement?.getBoundingClientRect()
    const thumbRect = sel.getBoundingClientRect()
    const tc = thumbRect.left + thumbRect.width / 2 - (railRect?.left || 0) + track.scrollLeft
    const vw = railRect?.width || 0
    const tw = track.scrollWidth
    const to = Math.max(0, Math.min(tc - vw / 2, tw - vw))
    track.style.transform = `translateX(-${to}px)`
    const ptx = tc - track.scrollLeft - to - pill.offsetWidth / 2
    if (pill.animate) pill.animate([{ transform: "translateX(0)" }, { transform: `translateX(${ptx}px)` }], { duration: 750, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" })
    else pill.style.transform = `translateX(${ptx}px)`
  }, [currentIndex])
  return (
    <div className="sel c px" data-d="5">
      <button className="sel-arrow" onClick={() => onSelect(Math.max(0, currentIndex - 1))}><ChevronLeft className="w-6 h-6" strokeWidth={3.4} /></button>
      <div className="sel-rail" style={{ position: "relative", overflow: "hidden" }}>
        <div ref={trackRef} className="sel-track" style={{ display: "flex", gap: "calc(22 * var(--u))", transition: "transform 0.9s cubic-bezier(.22,1,.36,1)" }}>
          <div ref={pillRef} className="sel-pill" style={{ position: "absolute", top: "calc(52 * var(--u))", left: 0, pointerEvents: "none", zIndex: 0 }}>
            <div className="sel-pill-glyph" style={{ width: "calc(30 * var(--u))", height: "calc(30 * var(--u))", borderRadius: "50%", background: "var(--esp)", display: "flex", alignItems: "center", justifyContent: "center", marginTop: "calc(16 * var(--u))" }}>
              <div className="ring" style={{ width: "calc(12 * var(--u))", height: "calc(12 * var(--u))", borderRadius: "50%", border: "calc(3.4 * var(--u)) solid var(--gold)" }} />
            </div>
            <span className="sel-pill-label" style={{ fontSize: "calc(18 * var(--u))", fontWeight: 700, color: "var(--ink)", marginTop: "calc(7 * var(--u))" }}>Selecionar</span>
          </div>
          {products.map((p, i) => (
            <button key={p.id} className={`thumb ${i === currentIndex ? "selected" : ""}`} onClick={() => onSelect(i)} style={{ width: "calc(82 * var(--u))", height: "calc(82 * var(--u))", flexShrink: 0 }}>
              <div className="thumb-disc" style={{ width: "100%", height: "100%", borderRadius: "50%", background: "var(--disc)", border: "calc(5 * var(--u)) solid white", boxShadow: "0 calc(6 * var(--u)) calc(16 * var(--u)) color-mix(in srgb, var(--sh) 16%, transparent)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                <div className="fit" style={{ width: "84%", height: "84%", borderRadius: "50%", overflow: "hidden" }}>
                  <Image src={p.images?.thumb || p.images?.main} alt={p.name} fill className="object-cover" sizes="82px" />
                </div>
              </div>
              {p.isNew && <div className="thumb-new" style={{ width: "calc(9 * var(--u))", height: "calc(9 * var(--u))", borderRadius: "50%", background: "var(--burnt)", position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", border: "calc(3 * var(--u)) solid white" }} />}
            </button>
          ))}
        </div>
      </div>
      <button className="sel-arrow" onClick={() => onSelect(Math.min(products.length - 1, currentIndex + 1))}><ChevronRight className="w-6 h-6" strokeWidth={3.4} /></button>
    </div>
  )
}
