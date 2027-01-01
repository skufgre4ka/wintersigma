// The GLB combines both tires, rims and hubs of each axle into four meshes.
// Reuse the vertex buffers and give each wheel its own set of triangles.
function wheelHalf(T, source, side) {
  const { attributes, index } = source.geometry
  const indices = []
  for (let i = 0; i < index.count; i += 3) {
    if (attributes.position.getX(index.getX(i)) * side > 0) {
      indices.push(index.getX(i), index.getX(i + 1), index.getX(i + 2))
    }
  }
  const geometry = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(attributes)) {
    geometry.setAttribute(name, attribute)
  }
  geometry.setIndex(indices)
  return new T.Mesh(geometry, source.material)
}

export function createSteering(T, model) {
  const wheels = []
  model.updateWorldMatrix(true, true)
  for (const first of [392, 400]) {
    const parts = [0, 2, 4, 6].map(offset => model.getObjectByName('Object_' + (first + offset)))
    const tire = parts[0]
    tire.geometry.computeBoundingBox()
    const { min, max } = tire.geometry.boundingBox
    const radius = (max.y - min.y) * model.scale.y / 2
    let innerEdge = max.x
    const positions = tire.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      innerEdge = Math.min(innerEdge, Math.abs(positions.getX(i)))
    }
    const halfTrack = (max.x + innerEdge) / 2

    for (const side of [-1, 1]) {
      const pivot = new T.Group()
      const spin = new T.Group()
      pivot.name = first === 392 ? 'front-knuckle' : 'rear-knuckle'
      spin.name = 'rolling-wheel'
      pivot.position.set(side * halfTrack, 0, 0)
      tire.localToWorld(pivot.position)
      model.worldToLocal(pivot.position)
      model.add(pivot)
      pivot.add(spin)
      for (const source of parts) {
        const part = wheelHalf(T, source, side)
        source.add(part)
        spin.attach(part)
        source.visible = false
      }
      wheels.push({ pivot, spin, front: first === 392, radius })
    }
  }

  return (s, dt) => {
    const direction = s.direction || 1
    // The physics reverses rack input in reverse gear. The real wheels still
    // turn toward the driver's input, with the GLB facing its local +Z axis.
    const rack = s.rack == null ? s.steer ?? 0 : s.rack * direction
    const delta = s.surface
      ? rack * .47 / (1 + .004 * s.v * s.v)
      : rack * .43 / (1 + .012 * s.v * s.v)
    const lock = s.handPressure ?? Number(!!s.hand)
    for (const { pivot, spin, front, radius } of wheels) {
      if (front) pivot.rotation.y = -delta
      const rolling = front ? 1 : 1 - lock
      spin.rotation.x = (spin.rotation.x + direction * (s.v + (front ? 0 : (s.snowSpin || 0) + (s.freeSpin || 0))) * dt * rolling / radius) % (2 * Math.PI)
    }
    return delta * 1.25
  }
}
