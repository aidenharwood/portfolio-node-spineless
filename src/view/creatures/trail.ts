import * as THREE from 'three'

/** Remembers where a head has been, so a long body can follow it round corners and up walls */
export class Trail {
  private readonly at: THREE.Vector3[] = []
  private readonly up: THREE.Vector3[] = []
  private readonly gap: number
  private readonly most: number

  constructor(length: number, gap = 0.03) {
    this.gap = gap
    this.most = Math.ceil(length / gap) + 4
  }

  /** Lays the body out behind the head in a loose curl, the first time it's seen */
  fill(head: THREE.Vector3, back: THREE.Vector3, up: THREE.Vector3, inside: (p: THREE.Vector3) => void) {
    const p = head.clone(), dir = back.clone()
    for (let i = 0; i < this.most; i++) {
      this.at.push(p.clone())
      this.up.push(up.clone())
      dir.applyAxisAngle(up, 0.055)
      p.addScaledVector(dir, this.gap)
      inside(p)
    }
  }
  get empty() { return !this.at.length }
  clear() { this.at.length = this.up.length = 0 }

  push(head: THREE.Vector3, up: THREE.Vector3) {
    const last = this.at[0]
    if (!last) { this.at.unshift(head.clone()); this.up.unshift(up.clone()); return }
    const far = last.distanceTo(head)
    const steps = Math.min(40, Math.floor(far / this.gap))
    for (let i = 1; i <= steps; i++) {
      this.at.unshift(new THREE.Vector3().lerpVectors(last, head, (i * this.gap) / far))
      this.up.unshift(up.clone())
    }
    if (this.at.length > this.most) { this.at.length = this.most; this.up.length = this.most }
  }

  /** The point this far behind the head */
  sample(back: number, head: THREE.Vector3, out: THREE.Vector3, up?: THREE.Vector3) {
    const lead = this.at[0]!.distanceTo(head)
    if (back <= lead) { out.lerpVectors(head, this.at[0]!, lead ? back / lead : 0); up?.copy(this.up[0]!); return }
    const k = (back - lead) / this.gap
    const i = Math.min(this.at.length - 1, Math.floor(k)), j = Math.min(this.at.length - 1, i + 1)
    out.lerpVectors(this.at[i]!, this.at[j]!, k - i)
    up?.lerpVectors(this.up[i]!, this.up[j]!, k - i).normalize()
  }
}
