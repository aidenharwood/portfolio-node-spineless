import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { adultStage, SPECIES_ORDER } from '../src/game/species.ts'
import { makeCreature } from '../src/view/creatures/index.ts'
import { Limbs } from '../src/view/limbs.ts'
import { bare, idealTank } from './helpers.ts'

// Exercise the same model and limb paths as a catalogue portrait without WebGL.
for (const id of SPECIES_ORDER) test(`${id} has finite geometry and articulated limbs`, () => {
  const game = bare()
  const tank = idealTank(game, id)
  const a = game.make(id, { id: 3, stage: adultStage(id), genes: [[0, 0], [0, 0]], sex: 'f' })
  const animal = makeCreature(a)
  const scene = new THREE.Group()
  const smooth = new Limbs(900, 'smooth'), hairy = new Limbs(130, 'hairy')
  scene.add(animal.object, smooth.mesh, hairy.mesh)
  for (const near of [false, true]) {
    smooth.start()
    hairy.start()
    animal.update(a, { dt: 0.05, time: 1, pace: 1, smooth, hairy, tank, gaze: null, near })
    smooth.finish()
    hairy.finish()
    scene.updateMatrixWorld()
    scene.traverseVisible((part) => {
      assert.ok(part.matrixWorld.elements.every(Number.isFinite))
      if (!(part instanceof THREE.Mesh)) return
      const geometry: THREE.BufferGeometry = part.geometry
      for (const key of Object.keys(geometry.attributes)) {
        assert.ok(geometry.getAttribute(key).array.every(Number.isFinite), key)
      }
    })
  }
  assert.ok(smooth.mesh.visible || hairy.mesh.visible)
  animal.dispose()
  smooth.dispose()
  hairy.dispose()
})
