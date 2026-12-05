import type { SceneDocument, SceneEntity } from '../protocol/types.ts'

export class SceneState {
  private readonly entities: ReadonlyMap<string, SceneEntity>

  private constructor(entities: ReadonlyMap<string, SceneEntity>) {
    this.entities = entities
  }

  static fromDocument(doc: SceneDocument): SceneState {
    return new SceneState(new Map(doc.entities.map((e) => [e.id, e])))
  }

  getEntity(id: string): SceneEntity | undefined {
    return this.entities.get(id)
  }

  entityIds(): readonly string[] {
    return [...this.entities.keys()]
  }
}