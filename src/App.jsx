import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import Experience from './components/Experience'
import bgMusic from './assets/gulbai-tekra.m4a'

const TARGET_VOL = 0.85

// No titles, captions, counts or controls on screen: the sentences are the only text.
// (Press R to replay the growth. Audio stays on and loops behind the scene.)
export default function App() {
  const [data, setData] = useState(null)
  const [playId, setPlayId] = useState(0)
  const audioRef = useRef(null)
  const fadeRef = useRef(null)

  const fadeIn = useCallback((el) => {
    cancelAnimationFrame(fadeRef.current)
    const start = performance.now()
    const dur = 800
    el.volume = 0
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur)
      el.volume = t * TARGET_VOL
      if (t < 1 && !el.paused) fadeRef.current = requestAnimationFrame(step)
    }
    fadeRef.current = requestAnimationFrame(step)
  }, [])

  const tryPlay = useCallback(async (restart = false) => {
    const el = audioRef.current
    if (!el) return
    if (restart) el.currentTime = 0
    try {
      el.muted = false
      await el.play()
      fadeIn(el)
    } catch {
      // Autoplay blocked by browser; next user gesture will unlock it silently.
    }
  }, [fadeIn])

  useEffect(() => {
    loadFonts().then((stacks) => {
      const atlas = buildAtlas(languages, stacks)
      const small = Math.min(window.innerWidth, window.innerHeight) < 700
      const t0 = performance.now()
      const flower = buildFlower(atlas.entries, { density: small ? 0.6 : 1 })
      console.info(`[flower] ${flower.count} sentences · ${flower.languages} languages · ${(performance.now() - t0) | 0} ms`)
      setData({ atlas, flower })
    })
    const onKey = (e) => {
      if (e.key === 'r' || e.key === 'R') {
        setPlayId((n) => n + 1)
        tryPlay(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tryPlay])

  useEffect(() => {
    if (!data) return
    tryPlay(false)
    const unlock = () => {
      if (audioRef.current?.paused) tryPlay(false)
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    return () => {
      cancelAnimationFrame(fadeRef.current)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [data, tryPlay])

  return (
    <>
      <audio ref={audioRef} src={bgMusic} autoPlay loop preload="auto" playsInline />
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}
      >
        {data && <Experience key={playId} atlas={data.atlas} flower={data.flower} playId={playId} />}
      </Canvas>
    </>
  )
}

