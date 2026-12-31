import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh } from 'three'
import { DECOR_ORDER, soilAt, topAt, toWorld } from '../src/game/decor.ts'
import { drying, issues } from '../src/game/care.ts'
import { decorModel } from '../src/view/props.ts'
import { bare, idealTank } from './helpers.ts'

test('sphagnum retains moisture and satisfies the snail moss requirement', () => {
  const game = bare(), tank = idealTank(game, 'dune'), snail = game.make('dune')
  tank.decor = []
  const dry = drying(tank)
  assert.ok(issues(snail, tank).some(i => i.id === 'moss'))
  game.addDecor(tank, 'sphagnum', 0, 0)
  assert.ok(drying(tank).rate < dry.rate)
  assert.ok(!issues(snail, tank).some(i => i.id === 'moss'))
})

test('slate steps follow the position and rotation of the model', () => {
  const game = bare(), tank = idealTank(game, 'clown')
  tank.decor = []
  const piece = game.addDecor(tank, 'slate', 0.2, 0.1)
  assert.ok(typeof piece !== 'string')
  for (const yaw of [0, 1.5, 3.2]) {
    game.moveDecor(tank, piece, 0.2, 0.1, yaw)
    const base = soilAt(tank, piece.x, piece.z)
    for (const [x, h] of [[-0.11, 0.24], [0.12, 0.16], [0.27, 0.08]] as const) {
      assert.equal(topAt(tank, ...toWorld(piece, x, 0)), base + h)
    }
  }
})

test('new decorations have reusable indexed meshes and refund half their price', () => {
  const game = bare(), tank = idealTank(game, 'canopy')
  tank.decor = []
  // Only bark and branches need browser-generated canvas textures.
  for (const kind of DECOR_ORDER) {
    if (kind === 'cork' || kind === 'branch') continue
    const before = game.s.money
    const piece = game.addDecor(tank, kind, 0, 0)
    assert.ok(typeof piece !== 'string')
    const cost = before - game.s.money
    const mesh = decorModel(piece, tank).children[0]
    assert.ok(mesh instanceof Mesh)
    const other = decorModel(piece, tank).children[0]
    assert.ok(other instanceof Mesh)
    assert.equal(mesh.geometry, other.geometry)
    assert.ok(mesh.geometry.index)
    game.removeDecor(tank, piece)
    assert.equal(game.s.money, before - cost + Math.floor(cost / 2))
  }
})
