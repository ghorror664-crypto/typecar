import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Avatar } from './Avatar'
import carLime from '../assets/cars/car-1.png'
import carSilver from '../assets/cars/car-2.png'
import carRed from '../assets/cars/car-3.png'
import carBlue from '../assets/cars/car-4.png'
import carOrange from '../assets/cars/car-5.png'
import carPurple from '../assets/cars/car-6.png'
import type { RacePlayer } from '../types/game'

const CAR_IMAGES = [carLime, carSilver, carRed, carBlue, carOrange, carPurple]

export function RaceTrack({ players }: { players: RacePlayer[] }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const playerCount = players.length

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch (error) {
      console.error('TypeRace could not initialize the 3D race track.', error)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.domElement.className = 'race-canvas'
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#101511')
    scene.add(new THREE.HemisphereLight(0xe4f1d8, 0x252a29, 2))
    const keyLight = new THREE.DirectionalLight(0xffffff, 2)
    keyLight.position.set(-5, 12, 8)
    scene.add(keyLight)

    const laneSpacing = 2.5
    const center = ((playerCount - 1) * laneSpacing) / 2
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.12, playerCount * laneSpacing + 1.5),
      new THREE.MeshStandardMaterial({ color: '#22272b', roughness: 0.92 }),
    )
    road.position.set(0, -0.08, center)
    scene.add(road)

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(100, 0.1, playerCount * laneSpacing + 18),
      new THREE.MeshStandardMaterial({ color: '#17261a', roughness: 1 }),
    )
    ground.position.set(0, -0.2, center)
    scene.add(ground)

    const laneMaterial = new THREE.MeshBasicMaterial({ color: '#59605e' })
    for (let lane = 0; lane < playerCount - 1; lane += 1) {
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(34, 0.015, 0.025),
        laneMaterial,
      )
      line.position.set(-0.2, 0.005, lane * laneSpacing + laneSpacing / 2)
      scene.add(line)
    }

    const finish = new THREE.Group()
    for (let row = 0; row < playerCount * 2; row += 1) {
      for (let column = 0; column < 2; column += 1) {
        const square = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.035, laneSpacing / 2),
          new THREE.MeshBasicMaterial({
            color: (row + column) % 2 === 0 ? '#f2f3ef' : '#111315',
          }),
        )
        square.position.set(12.4, 0.04, row * (laneSpacing / 2) + column * 0.02)
        finish.add(square)
      }
    }
    finish.position.z = -laneSpacing / 2
    scene.add(finish)

    const camera = new THREE.OrthographicCamera(-16, 16, 9, -9, 0.1, 100)
    camera.position.set(0, 23, center + 5)
    camera.lookAt(0, 0, center)

    const resize = () => {
      const width = Math.max(1, mount.clientWidth)
      const height = Math.max(1, mount.clientHeight)
      const halfWidth = width < 500 ? 18 : width < 900 ? 22 : 27
      renderer.setSize(width, height, false)
      camera.left = -halfWidth
      camera.right = halfWidth
      camera.top = (halfWidth * height) / width
      camera.bottom = -(halfWidth * height) / width
      camera.updateProjectionMatrix()
      camera.lookAt(0, 0, center)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    resize()

    let animation = 0
    const render = () => {
      animation = window.requestAnimationFrame(render)
      renderer.render(scene, camera)
    }
    render()

    return () => {
      window.cancelAnimationFrame(animation)
      observer.disconnect()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [playerCount])

  return (
    <div className="track-viewport">
      <div className="track-finish-label">FINISH</div>
      <div className="track-overlay" ref={mountRef} aria-label="Live 3D race track" />
      <div className="track-lines" aria-hidden="true">
        {players.map((player, index) => (
          <span
            className={`track-player-lane ${player.me ? 'track-player-lane-me' : ''}`}
            key={player.id}
            style={{ top: `${((index + 0.5) / players.length) * 100}%` }}
          >
            <span className="track-player-name">
              <Avatar
                name={player.me ? 'You' : player.n}
                frame={player.me ? player.frame : 0}
                me={player.me}
                image={player.avatarUrl ?? undefined}
                size={56}
              />
              <span>{player.me ? 'You' : player.n}</span>
            </span>
            <span
              className="track-car"
              style={{ left: `${19 + Math.min(Math.max(player.progress, 0), 1) * 54}%` }}
            >
              <img src={CAR_IMAGES[index % CAR_IMAGES.length]} alt="" draggable={false} />
              <span className="track-player-progress">{Math.round(player.progress * 100)}%</span>
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}
