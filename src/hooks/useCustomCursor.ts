import { useEffect } from "react"

export function useCustomCursor() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(pointer: coarse)").matches) {
      const c = document.getElementById("customCursor")
      if (c) c.style.display = "none"
      return
    }
    const cursor = document.getElementById("customCursor")
    const dot = cursor?.querySelector(".cursor-dot")
    const ring = cursor?.querySelector(".cursor-ring")
    if (!cursor || !dot || !ring) return
    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let inside = false
    let rafId: number
    const stage = document.getElementById("stage") || document.body
    const getPrimary = () => getComputedStyle(document.documentElement).getPropertyValue("--primary") || "#CC0000"
    const updateColors = () => {
      const c = getPrimary()
      dot.style.background = c
      dot.style.boxShadow = `0 0 12px ${c}, 0 0 24px ${c}`
      ring.style.borderColor = c
      ring.style.boxShadow = `inset 0 0 8px ${c}4D, 0 0 16px ${c}33`
    }
    const obs = new MutationObserver(updateColors)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] })
    updateColors()
    function onMove(e: MouseEvent) {
      if (!inside) {
        inside = true
        cursor.classList.add("active")
        currentX = e.clientX
        currentY = e.clientY
      }
      targetX = e.clientX
      targetY = e.clientY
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
        dot.style.transform = `translate(${targetX - 5}px, ${targetY - 5}px)`
        currentX += (targetX - currentX) * 0.14
        currentY += (targetY - currentY) * 0.14
        ring.style.transform = `translate(${currentX - 19}px, ${currentY - 19}px)`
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
}
